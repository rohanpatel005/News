import { prisma } from '../../lib/prisma.js';
import { logger } from '../../config/logger.js';
import { NewsFetcherService } from './NewsFetcherService.js';
import { RSSParserService } from './RSSParserService.js';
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
    analyzeLimit = 15
  ): Promise<CollectionRunSummary> {
    const execution = await prisma.automationExecution.create({
      data: {
        workflowName: 'daily-news-collection',
        status: 'RUNNING',
        triggerType,
      },
    });

    const sourceErrors: Array<{ sourceName: string; error: string }> = [];
    const sourceUpdates: SourceUpdateInput[] = [];
    const normalizedAll: NormalizedArticleInput[] = [];
    let articlesFetched = 0;

    try {
      const sources = await prisma.newsSource.findMany({
        where: { isEnabled: true },
        orderBy: { name: 'asc' },
      });

      // Process sources with bounded concurrency of 3
      const concurrency = 3;
      for (let i = 0; i < sources.length; i += concurrency) {
        const chunk = sources.slice(i, i + concurrency);
        await Promise.all(
          chunk.map(async (source) => {
            try {
              const { xml } = await this.fetcher.fetchFeedXml(source.feedUrl);
              const parsed = await this.parser.parseXml(xml);
              const items = parsed.items.slice(0, 25); // cap per feed per run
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

      const dedupResult = await this.deduper.deduplicate(normalizedAll);
      const filterResult = this.filter.filter(dedupResult.uniqueArticles);
      const saveResult = await this.storage.saveArticlesAndUpdateSources(
        filterResult.accepted,
        sourceUpdates
      );

      let articlesAnalyzed = 0;
      let analysisFailed = 0;

      if (this.analyzer.isConfigured()) {
        const analysisRes = await this.analyzer.analyzePendingArticles(analyzeLimit);
        articlesAnalyzed = analysisRes.analyzed;
        analysisFailed = analysisRes.failed;
      }

      const sourcesSucceeded = sourceUpdates.filter((s) => s.status === 'OK').length;
      const sourcesFailed = sourceErrors.length;
      const status =
        sources.length > 0 && sourcesSucceeded === 0
          ? 'FAILED'
          : sourcesFailed > 0 || analysisFailed > 0
            ? 'PARTIAL'
            : 'SUCCESS';

      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status,
          completedAt: new Date(),
          articlesFetched,
          articlesProcessed: saveResult.insertedCount,
          duplicatesFiltered: dedupResult.totalDuplicatesFiltered,
          articlesAnalyzed,
          errorMessage:
            sourceErrors.length > 0
              ? sourceErrors.map((e) => `${e.sourceName}: ${e.error}`).join(' | ')
              : null,
          details: {
            sourcesProcessed: sources.length,
            sourcesSucceeded,
            sourcesFailed,
            inBatchDuplicates: dedupResult.inBatchDuplicates,
            crossDayDuplicates: dedupResult.crossDayDuplicates,
            irrelevantFiltered: filterResult.rejectedCount,
            analysisFailed,
          },
        },
      });

      return {
        executionId: execution.id,
        status,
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
      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          articlesFetched,
          errorMessage: message,
        },
      });
      throw err;
    }
  }
}
