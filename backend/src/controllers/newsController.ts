import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { NewsCollectionOrchestrator } from '../services/rss/NewsCollectionOrchestrator.js';
import { NewsAnalysisService } from '../services/ai/NewsAnalysisService.js';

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

export async function listNews(req: Request, res: Response) {
  const q = newsQuerySchema.parse(req.query);
  const skip = (q.page - 1) * q.limit;

  const where: Record<string, unknown> = {};
  if (q.search) {
    where.OR = [
      { title: { contains: q.search, mode: 'insensitive' } },
      { summary: { contains: q.search, mode: 'insensitive' } },
      { publisher: { contains: q.search, mode: 'insensitive' } },
      { description: { contains: q.search, mode: 'insensitive' } },
    ];
  }
  if (q.category && q.category !== 'ALL') {
    where.category = q.category;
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
      orderBy: [{ publishedAt: 'desc' }, { importanceScore: 'desc' }],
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
      items,
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit)),
      },
    },
  });
}

export async function getTopNews(_req: Request, res: Response) {
  const items = await prisma.article.findMany({
    where: { analyzedAt: { not: null } },
    orderBy: [
      { importanceScore: 'desc' },
      { relevanceScore: 'desc' },
      { publishedAt: 'desc' },
    ],
    take: 5,
    include: {
      source: { select: { id: true, name: true } },
    },
  });

  res.json({ success: true, data: items });
}

export async function getNewsById(req: Request, res: Response) {
  const id = String(req.params.id);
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
}

export async function triggerNewsCollection(_req: Request, res: Response) {
  const summary = await orchestrator.runCollection('MANUAL');
  res.json({ success: true, data: summary });
}

export async function analyzeArticle(req: Request, res: Response) {
  const id = String(req.params.id);
  const updated = await analysisService.analyzeArticleById(id);
  res.json({ success: true, data: updated });
}

export async function analyzePendingNews(_req: Request, res: Response) {
  const result = await analysisService.analyzePendingArticles(20);
  res.json({ success: true, data: result });
}
