import { prisma } from '../../lib/prisma.js';
import { liveStore } from '../../lib/liveStore.js';
import {
  normalizeTitleFingerprint,
  type NormalizedArticleInput,
} from './ArticleNormalizerService.js';

export interface DeduplicationResult {
  uniqueArticles: NormalizedArticleInput[];
  inBatchDuplicates: number;
  crossDayDuplicates: number;
  totalDuplicatesFiltered: number;
}

export class DuplicateDetectionService {
  async deduplicate(
    articles: NormalizedArticleInput[],
    options: { useLiveMemory?: boolean } = {}
  ): Promise<DeduplicationResult> {
    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const batchUnique: NormalizedArticleInput[] = [];
    let inBatchDuplicates = 0;

    for (const article of articles) {
      const titleKey = normalizeTitleFingerprint(article.title);
      if (seenUrls.has(article.canonicalUrl) || (titleKey.length > 16 && seenTitles.has(titleKey))) {
        inBatchDuplicates++;
        continue;
      }
      seenUrls.add(article.canonicalUrl);
      if (titleKey.length > 16) {
        seenTitles.add(titleKey);
      }
      batchUnique.push(article);
    }

    if (batchUnique.length === 0) {
      return {
        uniqueArticles: [],
        inBatchDuplicates,
        crossDayDuplicates: 0,
        totalDuplicatesFiltered: inBatchDuplicates,
      };
    }

    let existingUrlSet: Set<string>;
    if (options.useLiveMemory) {
      existingUrlSet = new Set(liveStore.articles.map((a) => a.canonicalUrl));
    } else {
      // Check PostgreSQL for already-stored canonical URLs
      const existingRows = await prisma.article.findMany({
        where: {
          canonicalUrl: { in: batchUnique.map((a) => a.canonicalUrl) },
        },
        select: { canonicalUrl: true },
      });
      existingUrlSet = new Set(existingRows.map((r) => r.canonicalUrl));
    }

    const finalUnique: NormalizedArticleInput[] = [];
    let crossDayDuplicates = 0;

    for (const article of batchUnique) {
      if (existingUrlSet.has(article.canonicalUrl)) {
        crossDayDuplicates++;
      } else {
        finalUnique.push(article);
      }
    }

    return {
      uniqueArticles: finalUnique,
      inBatchDuplicates,
      crossDayDuplicates,
      totalDuplicatesFiltered: inBatchDuplicates + crossDayDuplicates,
    };
  }
}
