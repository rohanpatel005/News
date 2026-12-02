import { prisma } from '../../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../../lib/liveStore.js';
import { logger } from '../../config/logger.js';
import { NewsFetcherService } from './NewsFetcherService.js';
import { RSSParserService, type ParsedFeedItem } from './RSSParserService.js';
import {
  ArticleNormalizerService,
  type NormalizedArticleInput,
} from './ArticleNormalizerService.js';
import { DuplicateDetectionService } from './DuplicateDetectionService.js';
import { NewsFilteringService } from './NewsFilteringService.js';
import { NewsStorageService, type SourceUpdateInput } from './NewsStorageService.js';
import { NewsAnalysisService } from '../ai/NewsAnalysisService.js';

export interface CollectionRunSummary {
  executionId: string;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  storageMode: 'database' | 'live-memory';
  sourcesProcessed: number;
  sourcesSucceeded: number;
  sourcesFailed: number;
  articlesFetched: number;
  duplicatesFiltered: number;
  irrelevantFiltered: number;
  articlesSaved: number;
  articlesAnalyzed: number;
  analysisFailed: number;
  sourceErrors: Array<{ sourceName: string; error: string }>;
}

function getFeedItemTimestamp(item: ParsedFeedItem): number {
  const raw = item.isoDate || item.pubDate;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

export class NewsCollectionOrchestrator {
  private readonly fetcher = new NewsFetcherService();
  private readonly parser = new RSSParserService();
  private readonly normalizer = new ArticleNormalizerService();
  private readonly deduper = new DuplicateDetectionService();
  private readonly filter = new NewsFilteringService();
  private readonly storage = new NewsStorageService();
  private readonly analyzer = new NewsAnalysisService();

  async runCollection(
    triggerType: 'CRON' | 'N8N' | 'MANUAL' = 'MANUAL',
    analyzeLimit = 6
  ): Promise<CollectionRunSummary> {
    let useLiveMemory = false;
    let executionId: string | null = null;
    let sources: Array<{ id: string; name: string; feedUrl: string; category: string }> = [];

    try {
      const execution = await prisma.automationExecution.create({
        data: {
          workflowName: 'daily-news-collection',
          status: 'RUNNING',
          triggerType,
        },
      });
      executionId = execution.id;
      sources = await prisma.newsSource.findMany({
        where: { isEnabled: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, feedUrl: true, category: true },
      });
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
      useLiveMemory = true;
      logger.warn('PostgreSQL unavailable; running AI news collection in live-memory mode');
      sources = liveStore.getEnabledSources().map((s) => ({
        id: s.id,
        name: s.name,
        feedUrl: s.feedUrl,
        category: s.category,
      }));
    }

    const startedAt = new Date();
    const sourceErrors: Array<{ sourceName: string; error: string }> = [];
    const sourceUpdates: SourceUpdateInput[] = [];
    const normalizedAll: NormalizedArticleInput[] = [];
    let articlesFetched = 0;

    try {
      const concurrency = 4;
      for (let i = 0; i < sources.length; i += concurrency) {
        const chunk = sources.slice(i, i + concurrency);
        await Promise.all(
          chunk.map(async (source) => {
            try {
              const { xml } = await this.fetcher.fetchFeedXml(source.feedUrl, 9000);
              const parsed = await this.parser.parseXml(xml);
              // Always sort newest-first so we fetch the latest news
              const sortedItems = [...parsed.items].sort(
                (a, b) => getFeedItemTimestamp(b) - getFeedItemTimestamp(a)
              );
              const items = sortedItems.slice(0, 25);
              articlesFetched += items.length;

              let validInFeed = 0;
              for (const item of items) {
                const normalized = this.normalizer.normalize(item, {
                  id: source.id,
                  name: source.name,
                  category: source.category,
                });
                if (normalized) {
                  normalizedAll.push(normalized);
                  validInFeed++;
                }
              }

              sourceUpdates.push({
                sourceId: source.id,
                fetchedCount: validInFeed,
                status: 'OK',
                errorMessage: null,
              });
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Unknown feed fetch error';
              sourceErrors.push({ sourceName: source.name, error: msg });
              sourceUpdates.push({
                sourceId: source.id,
                fetchedCount: 0,
                status: 'ERROR',
                errorMessage: msg.slice(0, 500),
              });
              logger.warn('Source collection failed', { sourceName: source.name, error: msg });
            }
          })
        );
      }

      // Sort all normalized items newest-first before dedup and filtering
      normalizedAll.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

      const dedupResult = await this.deduper.deduplicate(normalizedAll, { useLiveMemory });
      const filterResult = this.filter.filter(dedupResult.uniqueArticles);

      const saveResult = useLiveMemory
        ? liveStore.saveArticlesAndUpdateSources(filterResult.accepted, sourceUpdates)
        : await this.storage.saveArticlesAndUpdateSources(filterResult.accepted, sourceUpdates);

      let articlesAnalyzed = 0;
      let analysisFailed = 0;

      // Fast, bounded Gemini enrichment so collection completes swiftly and never blocks display
      if (this.analyzer.isConfigured() && analyzeLimit > 0) {
        if (useLiveMemory) {
          const pendingLive = liveStore.articles
            .filter((a) => !a.analyzedAt)
            .slice(0, Math.min(3, analyzeLimit));
          await Promise.all(
            pendingLive.map(async (art) => {
              try {
                const enriched = await this.analyzer.analyzeArticleData(art, {
                  timeoutMs: 10000,
                  maxAttempts: 1,
                  maxValidationAttempts: 1,
                });
                Object.assign(art, enriched);
                articlesAnalyzed++;
              } catch {
                analysisFailed++;
              }
            })
          );
        } else {
          const analysisRes = await this.analyzer.analyzePendingArticles(analyzeLimit, {
            maxDurationMs: 16000,
            timeoutMs: 10000,
            maxAttempts: 1,
          });
          articlesAnalyzed = analysisRes.analyzed;
          analysisFailed = analysisRes.failed;
        }
      }

      const sourcesSucceeded = sourceUpdates.filter((s) => s.status === 'OK').length;
      const sourcesFailed = sourceErrors.length;
      const status: 'SUCCESS' | 'PARTIAL' | 'FAILED' =
        sources.length > 0 && sourcesSucceeded === 0
          ? 'FAILED'
          : sourcesFailed > 0 || analysisFailed > 0
            ? 'PARTIAL'
            : 'SUCCESS';

      const errorSummary =
        sourceErrors.length > 0
          ? sourceErrors.map((e) => `${e.sourceName}: ${e.error}`).join(' | ')
          : null;

      const details = {
        storageMode: useLiveMemory ? 'live-memory' : 'database',
        sourcesProcessed: sources.length,
        sourcesSucceeded,
        sourcesFailed,
        inBatchDuplicates: dedupResult.inBatchDuplicates,
        crossDayDuplicates: dedupResult.crossDayDuplicates,
        irrelevantFiltered: filterResult.rejectedCount,
        analysisFailed,
      };

      if (useLiveMemory || !executionId) {
        const recorded = liveStore.recordExecution({
          workflowName: 'daily-news-collection',
          status,
          triggerType,
          startedAt,
          completedAt: new Date(),
          articlesFetched,
          articlesProcessed: saveResult.insertedCount,
          duplicatesFiltered: dedupResult.totalDuplicatesFiltered,
          articlesAnalyzed,
          errorMessage: errorSummary,
          details,
        });
        executionId = recorded.id;
      } else {
        await prisma.automationExecution.update({
          where: { id: executionId },
          data: {
            status,
            completedAt: new Date(),
            articlesFetched,
            articlesProcessed: saveResult.insertedCount,
            duplicatesFiltered: dedupResult.totalDuplicatesFiltered,
            articlesAnalyzed,
            errorMessage: errorSummary,
            details,
          },
        });
      }

      return {
        executionId,
        status,
        storageMode: useLiveMemory ? 'live-memory' : 'database',
        sourcesProcessed: sources.length,
        sourcesSucceeded,
        sourcesFailed,
        articlesFetched,
        duplicatesFiltered: dedupResult.totalDuplicatesFiltered,
        irrelevantFiltered: filterResult.rejectedCount,
        articlesSaved: saveResult.insertedCount,
        articlesAnalyzed,
        analysisFailed,
        sourceErrors,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'News collection pipeline failed';
      if (useLiveMemory || !executionId) {
        liveStore.recordExecution({
          workflowName: 'daily-news-collection',
          status: 'FAILED',
          triggerType,
          startedAt,
          completedAt: new Date(),
          articlesFetched,
          articlesProcessed: 0,
          duplicatesFiltered: 0,
          articlesAnalyzed: 0,
          errorMessage: message,
          details: null,
        });
      } else {
        await prisma.automationExecution.update({
          where: { id: executionId },
          data: {
            status: 'FAILED',
            completedAt: new Date(),
            articlesFetched,
            errorMessage: message,
          },
        }).catch(() => {});
      }
      throw err;
    }
  }
}
