import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { SchedulerService } from '../services/automation/SchedulerService.js';

const AI_CATEGORIES = new Set([
  'AI Model Releases',
  'LLM Research',
  'AI Agents',
  'Generative AI',
  'Open Source AI',
  'Machine Learning',
  'Deep Learning',
  'AI Developer Tools',
]);

const scheduler = new SchedulerService();

function getStartOfDayUtc(daysAgo = 0): Date {
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  now.setUTCDate(now.getUTCDate() - daysAgo);
  return now;
}

function getStartOfWeekUtc(): Date {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = (day + 6) % 7; // Monday as week start
  now.setUTCHours(0, 0, 0, 0);
  now.setUTCDate(now.getUTCDate() - diff);
  return now;
}

export async function getDashboardData(_req: Request, res: Response) {
  const todayStart = getStartOfDayUtc(0);
  const sevenDaysAgo = getStartOfDayUtc(6);
  const weekStart = getStartOfWeekUtc();

  const [
    totalArticles,
    articlesToday,
    analyzedArticles,
    highPriorityStories,
    aiRelatedArticles,
    postsGeneratedThisWeek,
    postsPublishedThisWeek,
    executionSums,
    lastSuccessExecution,
    recentArticlesForCharts,
    recentExecutions,
    topStories,
  ] = await Promise.all([
    prisma.article.count(),
    prisma.article.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.article.count({ where: { analyzedAt: { not: null } } }),
    prisma.article.count({ where: { importanceScore: { gte: 8 } } }),
    prisma.article.count({ where: { category: { in: Array.from(AI_CATEGORIES) } } }),
    prisma.post.count({ where: { createdAt: { gte: weekStart } } }),
    prisma.post.count({ where: { status: 'PUBLISHED', publishedAt: { gte: weekStart } } }),
    prisma.automationExecution.aggregate({
      _sum: { duplicatesFiltered: true },
    }),
    prisma.automationExecution.findFirst({
      where: { status: 'SUCCESS' },
      orderBy: { completedAt: 'desc' },
    }),
    prisma.article.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: {
        createdAt: true,
        category: true,
        importanceScore: true,
      },
    }),
    prisma.automationExecution.findMany({
      where: { startedAt: { gte: sevenDaysAgo } },
      orderBy: { startedAt: 'asc' },
      select: {
        startedAt: true,
        status: true,
        articlesFetched: true,
        articlesProcessed: true,
      },
    }),
    prisma.article.findMany({
      where: { analyzedAt: { not: null } },
      orderBy: [
        { importanceScore: 'desc' },
        { relevanceScore: 'desc' },
        { publishedAt: 'desc' },
      ],
      take: 5,
      select: {
        id: true,
        title: true,
        canonicalUrl: true,
        publisher: true,
        publishedAt: true,
        category: true,
        importanceScore: true,
        relevanceScore: true,
        summary: true,
        verificationStatus: true,
      },
    }),
  ]);

  // Build 7-day series for News collected & AI news trends
  const dayBuckets = new Map<
    string,
    { date: string; total: number; aiCount: number; highPriority: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const d = getStartOfDayUtc(i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, total: 0, aiCount: 0, highPriority: 0 });
  }

  for (const art of recentArticlesForCharts) {
    const key = art.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key);
    if (bucket) {
      bucket.total += 1;
      if (art.category && AI_CATEGORIES.has(art.category)) {
        bucket.aiCount += 1;
      }
      if ((art.importanceScore ?? 0) >= 8) {
        bucket.highPriority += 1;
      }
    }
  }

  // Category distribution across all articles
  const categoryGroups = await prisma.article.groupBy({
    by: ['category'],
    _count: { category: true },
    orderBy: { _count: { category: 'desc' } },
  });

  const categoryDistribution = categoryGroups
    .filter((g) => g.category)
    .map((g) => ({
      category: g.category as string,
      count: g._count.category,
    }));

  // Daily automation execution status (last 7 days)
  const execBuckets = new Map<
    string,
    { date: string; success: number; partial: number; failed: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const d = getStartOfDayUtc(i);
    const key = d.toISOString().slice(0, 10);
    execBuckets.set(key, { date: key, success: 0, partial: 0, failed: 0 });
  }
  for (const ex of recentExecutions) {
    const key = ex.startedAt.toISOString().slice(0, 10);
    const bucket = execBuckets.get(key);
    if (bucket) {
      if (ex.status === 'SUCCESS') bucket.success += 1;
      else if (ex.status === 'PARTIAL') bucket.partial += 1;
      else if (ex.status === 'FAILED') bucket.failed += 1;
    }
  }

  // Next scheduled execution across workflows
  const nextScheduledCandidates = [
    {
      workflowName: 'daily-news-collection',
      nextRun: scheduler.getNextExecutionForWorkflow('daily-news-collection'),
    },
    {
      workflowName: 'daily-email-digest',
      nextRun: scheduler.getNextExecutionForWorkflow('daily-email-digest'),
    },
    {
      workflowName: 'weekly-learn-grow-posts',
      nextRun: scheduler.getNextExecutionForWorkflow('weekly-learn-grow-posts'),
    },
  ].sort((a, b) => a.nextRun.getTime() - b.nextRun.getTime());

  res.json({
    success: true,
    data: {
      metrics: {
        totalArticles,
        articlesToday,
        aiRelatedArticles,
        highPriorityStories,
        articlesAnalyzed: analyzedArticles,
        duplicatesFiltered: executionSums._sum.duplicatesFiltered ?? 0,
        postsGeneratedThisWeek,
        postsPublishedThisWeek,
        lastSuccessfulExecution: lastSuccessExecution
          ? {
              workflowName: lastSuccessExecution.workflowName,
              completedAt: lastSuccessExecution.completedAt,
            }
          : null,
        nextScheduledExecution: nextScheduledCandidates[0],
      },
      charts: {
        newsLast7Days: Array.from(dayBuckets.values()),
        categoryDistribution,
        dailyAutomationStatus: Array.from(execBuckets.values()),
        aiNewsTrends: Array.from(dayBuckets.values()),
      },
      topStories,
    },
  });
}
