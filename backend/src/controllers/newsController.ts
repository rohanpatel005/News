import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../lib/liveStore.js';
import { AppError } from '../middleware/errorHandler.js';
import { NewsCollectionOrchestrator } from '../services/rss/NewsCollectionOrchestrator.js';
import { NewsAnalysisService } from '../services/ai/NewsAnalysisService.js';
import {
  AI_ONLY_CATEGORIES,
  isAiRelatedArticle,
} from '../services/rss/NewsFilteringService.js';

const orchestrator = new NewsCollectionOrchestrator();
const analysisService = new NewsAnalysisService();

export const newsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  minScore: z.coerce.number().int().min(1).max(10).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  analyzedOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

function filterLiveArticles(q: z.infer<typeof newsQuerySchema>) {
  return liveStore.articles.filter((a) => {
    if (
      !isAiRelatedArticle({
        title: a.title,
        description: a.description,
        category: a.category,
        sourceName: a.source?.name ?? a.publisher,
      })
    ) {
      return false;
    }
    if (q.search) {
      const needle = q.search.toLowerCase();
      const hay = `${a.title} ${a.summary ?? ''} ${a.publisher} ${a.description}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    if (q.category && q.category !== 'ALL' && a.category !== q.category) {
      return false;
    }
    if (q.minScore !== undefined && (a.importanceScore ?? 0) < q.minScore) {
      return false;
    }
    if (q.analyzedOnly && !a.analyzedAt) {
      return false;
    }
    if (q.dateFrom) {
      const fromDate = new Date(q.dateFrom);
      if (!Number.isNaN(fromDate.getTime()) && a.publishedAt < fromDate) return false;
    }
    if (q.dateTo) {
      const toDate = new Date(q.dateTo);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setUTCHours(23, 59, 59, 999);
        if (a.publishedAt > toDate) return false;
      }
    }
    return true;
  });
}

export async function listNews(req: Request, res: Response) {
  const q = newsQuerySchema.parse(req.query);
  const skip = (q.page - 1) * q.limit;

  try {
    const where: Record<string, unknown> = {
      category:
        q.category && q.category !== 'ALL'
          ? q.category
          : { in: [...AI_ONLY_CATEGORIES] },
    };

    if (q.search) {
      where.OR = [
        { title: { contains: q.search, mode: 'insensitive' } },
        { summary: { contains: q.search, mode: 'insensitive' } },
        { publisher: { contains: q.search, mode: 'insensitive' } },
        { description: { contains: q.search, mode: 'insensitive' } },
      ];
    }
    if (q.minScore !== undefined) {
      where.importanceScore = { gte: q.minScore };
    }
    if (q.analyzedOnly) {
      where.analyzedAt = { not: null };
    }
    if (q.dateFrom || q.dateTo) {
      const publishedAtFilter: Record<string, Date> = {};
      if (q.dateFrom) {
        const fromDate = new Date(q.dateFrom);
        if (!Number.isNaN(fromDate.getTime())) publishedAtFilter.gte = fromDate;
      }
      if (q.dateTo) {
        const toDate = new Date(q.dateTo);
        if (!Number.isNaN(toDate.getTime())) {
          toDate.setUTCHours(23, 59, 59, 999);
          publishedAtFilter.lte = toDate;
        }
      }
      if (Object.keys(publishedAtFilter).length > 0) {
        where.publishedAt = publishedAtFilter;
      }
    }

    const [items, total] = await Promise.all([
      prisma.article.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { importanceScore: 'desc' }],
        skip,
        take: q.limit,
        include: {
          source: { select: { id: true, name: true } },
        },
      }),
      prisma.article.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        storageMode: 'database',
        items,
        pagination: {
          page: q.page,
          limit: q.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / q.limit)),
        },
      },
    });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) {
      throw err;
    }
    const filtered = filterLiveArticles(q);
    const items = filtered.slice(skip, skip + q.limit);
    res.json({
      success: true,
      data: {
        storageMode: 'live-memory',
        items,
        pagination: {
          page: q.page,
          limit: q.limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / q.limit)),
        },
      },
    });
  }
}

export async function getTopNews(_req: Request, res: Response) {
  try {
    const aiWhere = { category: { in: [...AI_ONLY_CATEGORIES] } };
    const analyzed = await prisma.article.findMany({
      where: { ...aiWhere, analyzedAt: { not: null } },
      orderBy: [
        { importanceScore: 'desc' },
        { relevanceScore: 'desc' },
        { publishedAt: 'desc' },
      ],
      take: 6,
      include: {
        source: { select: { id: true, name: true } },
      },
    });

    if (analyzed.length >= 6) {
      res.json({ success: true, data: analyzed });
      return;
    }

    const latest = await prisma.article.findMany({
      where: aiWhere,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: 6,
      include: {
        source: { select: { id: true, name: true } },
      },
    });

    const seen = new Set(analyzed.map((a) => a.id));
    const merged = [...analyzed];
    for (const item of latest) {
      if (merged.length >= 6) break;
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }

    res.json({ success: true, data: merged });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const top = [...liveStore.articles]
      .filter((a) =>
        isAiRelatedArticle({
          title: a.title,
          description: a.description,
          category: a.category,
          sourceName: a.source?.name ?? a.publisher,
        })
      )
      .slice(0, 6);
    res.json({ success: true, data: top });
  }
}

export async function getNewsById(req: Request, res: Response) {
  const id = String(req.params.id);
  try {
    const article = await prisma.article.findUnique({
      where: { id },
      include: {
        source: { select: { id: true, name: true, feedUrl: true } },
        posts: { select: { id: true, title: true, status: true, createdAt: true } },
      },
    });
    if (!article) {
      throw new AppError(404, 'Article not found', 'ARTICLE_NOT_FOUND');
    }
    res.json({ success: true, data: article });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const liveArticle = liveStore.articles.find((a) => a.id === id);
    if (!liveArticle) {
      throw new AppError(404, 'Article not found', 'ARTICLE_NOT_FOUND');
    }
    res.json({ success: true, data: liveArticle });
  }
}

export async function triggerNewsCollection(_req: Request, res: Response) {
  const summary = await orchestrator.runCollection('MANUAL');
  res.json({ success: true, data: summary });
}

export async function analyzeArticle(req: Request, res: Response) {
  const id = String(req.params.id);
  try {
    const updated = await analysisService.analyzeArticleById(id);
    res.json({ success: true, data: updated });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const liveArticle = liveStore.articles.find((a) => a.id === id);
    if (!liveArticle) {
      throw new AppError(404, 'Article not found', 'ARTICLE_NOT_FOUND');
    }
    const enriched = await analysisService.analyzeArticleData(liveArticle);
    Object.assign(liveArticle, enriched);
    res.json({ success: true, data: liveArticle });
  }
}

export async function analyzePendingNews(_req: Request, res: Response) {
  try {
    const result = await analysisService.analyzePendingArticles(12, {
      maxDurationMs: 25000,
      timeoutMs: 12000,
      maxAttempts: 1,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    if (!analysisService.isConfigured()) {
      res.json({ success: true, data: { analyzed: 0, failed: 0 } });
      return;
    }
    const pending = liveStore.articles.filter((a) => !a.analyzedAt).slice(0, 6);
    let analyzed = 0;
    let failed = 0;
    for (const art of pending) {
      try {
        const enriched = await analysisService.analyzeArticleData(art, {
          timeoutMs: 12000,
          maxAttempts: 1,
          maxValidationAttempts: 1,
        });
        Object.assign(art, enriched);
        analyzed++;
      } catch {
        failed++;
      }
    }
    res.json({ success: true, data: { analyzed, failed } });
  }
}
