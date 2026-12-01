import { prisma } from '../../lib/prisma.js';
import type { NormalizedArticleInput } from './ArticleNormalizerService.js';

export interface SourceUpdateInput {
  sourceId: string;
  fetchedCount: number;
  status: 'OK' | 'ERROR';
  errorMessage?: string | null;
}

export class NewsStorageService {
  async saveArticlesAndUpdateSources(
    articles: NormalizedArticleInput[],
    sourceUpdates: SourceUpdateInput[]
  ): Promise<{ insertedIds: string[]; insertedCount: number }> {
    return prisma.$transaction(async (tx) => {
      const insertedIds: string[] = [];

      for (const article of articles) {
        try {
          const created = await tx.article.create({
            data: {
              sourceId: article.sourceId,
              title: article.title,
              canonicalUrl: article.canonicalUrl,
              publisher: article.publisher,
              publishedAt: article.publishedAt,
              description: article.description,
              content: article.content,
              category: article.sourceCategory,
            },
            select: { id: true },
          });
          insertedIds.push(created.id);
        } catch (err: unknown) {
          // Ignore unique constraint collision for idempotent re-runs
          if (
            typeof err === 'object' &&
            err !== null &&
            'code' in err &&
            (err as { code?: string }).code === 'P2002'
          ) {
            continue;
          }
          throw err;
        }
      }

      const now = new Date();
      for (const update of sourceUpdates) {
        await tx.newsSource.update({
          where: { id: update.sourceId },
          data: {
            lastFetchedAt: now,
            lastStatus: update.status,
            lastError: update.errorMessage ?? null,
            ...(update.status === 'OK'
              ? { articlesFetchedCount: { increment: update.fetchedCount } }
              : {}),
          },
        });
      }

      return {
        insertedIds,
        insertedCount: insertedIds.length,
      };
    });
  }
}
