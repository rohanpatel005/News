import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../lib/liveStore.js';
import { SchedulerService } from '../services/automation/SchedulerService.js';
import {
  AI_ONLY_CATEGORIES,
  isAiRelatedArticle,
} from '../services/rss/NewsFilteringService.js';

const AI_CATEGORIES = new Set<string>(AI_ONLY_CATEGORIES);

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

function buildLiveDashboardPayload() {
  const todayStart = getStartOfDayUtc(0);
  const sevenDaysAgo = getStartOfDayUtc(6);

  const aiArticles = liveStore.articles.filter((a) =>
    isAiRelatedArticle({
      title: a.title,
      description: a.description,
      category: a.category,
      sourceName: a.source?.name ?? a.publisher,
    })
  );

  const dayBuckets = new Map<
    string,
    { date: string; total: number; aiCount: number; highPriority: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const key = getStartOfDayUtc(i).toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, total: 0, aiCount: 0, highPriority: 0 });
  }

  const catCounts = new Map<string, number>();
  for (const art of aiArticles) {
    if (art.createdAt >= sevenDaysAgo) {
      const key = art.createdAt.toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.total += 1;
        bucket.aiCount += 1;
        if ((art.importanceScore ?? 0) >= 8) bucket.highPriority += 1;
      }
    }
    const cat = art.category || 'Generative AI';
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
  }

  const execBuckets = new Map<
    string,
    { date: string; success: number; partial: number; failed: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const key = getStartOfDayUtc(i).toISOString().slice(0, 10);
    execBuckets.set(key, { date: key, success: 0, partial: 0, failed: 0 });
  }
  for (const ex of liveStore.executions) {
    if (ex.startedAt >= sevenDaysAgo) {
      const key = ex.startedAt.toISOString().slice(0, 10);
      const bucket = execBuckets.get(key);
      if (bucket) {
        if (ex.status === 'SUCCESS') bucket.success += 1;
        else if (ex.status === 'PARTIAL') bucket.partial += 1;
        else if (ex.status === 'FAILED') bucket.failed += 1;
      }
    }
  }

  const lastSuccess = liveStore.executions.find((e) => e.status === 'SUCCESS' || e.status === 'PARTIAL');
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

  const topStories = [...aiArticles]
    .sort((a, b) => {
      const analyzedDiff = Number(Boolean(b.analyzedAt)) - Number(Boolean(a.analyzedAt));
      if (analyzedDiff !== 0) return analyzedDiff;
      const scoreDiff = (b.importanceScore ?? 0) - (a.importanceScore ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return b.publishedAt.getTime() - a.publishedAt.getTime();
    })
    .slice(0, 6);

  return {
    storageMode: 'live-memory' as const,
    aiOnlyMode: true,
    metrics: {
      totalArticles: aiArticles.length,
      articlesToday: aiArticles.filter((a) => a.createdAt >= todayStart).length,
      aiRelatedArticles: aiArticles.length,
      highPriorityStories: aiArticles.filter((a) => (a.importanceScore ?? 0) >= 8).length,
      articlesAnalyzed: aiArticles.filter((a) => a.analyzedAt !== null).length,
      duplicatesFiltered: liveStore.executions.reduce((s, e) => s + e.duplicatesFiltered, 0),
      postsGeneratedThisWeek: 0,
      postsPublishedThisWeek: 0,
      lastSuccessfulExecution: lastSuccess
        ? {
            workflowName: lastSuccess.workflowName,
            completedAt: lastSuccess.completedAt ?? lastSuccess.startedAt,
          }
        : null,
      nextScheduledExecution: nextScheduledCandidates[0],
    },
    charts: {
      newsLast7Days: Array.from(dayBuckets.values()),
      categoryDistribution: Array.from(catCounts.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      dailyAutomationStatus: Array.from(execBuckets.values()),
      aiNewsTrends: Array.from(dayBuckets.values()),
    },
    topStories,
  };
}

export async function getDashboardData(_req: Request, res: Response) {
  try {
    const todayStart = getStartOfDayUtc(0);
    const sevenDaysAgo = getStartOfDayUtc(6);
    const weekStart = getStartOfWeekUtc();

    const aiCategoryFilter = { category: { in: Array.from(AI_CATEGORIES) } };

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
      analyzedTopStories,
      latestAiStories,
    ] = await Promise.all([
      prisma.article.count({ where: aiCategoryFilter }),
      prisma.article.count({ where: { ...aiCategoryFilter, createdAt: { gte: todayStart } } }),
      prisma.article.count({ where: { ...aiCategoryFilter, analyzedAt: { not: null } } }),
      prisma.article.count({ where: { ...aiCategoryFilter, importanceScore: { gte: 8 } } }),
      prisma.article.count({ where: aiCategoryFilter }),
      prisma.post.count({ where: { createdAt: { gte: weekStart } } }),
      prisma.post.count({ where: { status: 'PUBLISHED', publishedAt: { gte: weekStart } } }),
      prisma.automationExecution.aggregate({
        _sum: { duplicatesFiltered: true },
      }),
      prisma.automationExecution.findFirst({
        where: { status: { in: ['SUCCESS', 'PARTIAL'] } },
        orderBy: { completedAt: 'desc' },
      }),
      prisma.article.findMany({
        where: { ...aiCategoryFilter, createdAt: { gte: sevenDaysAgo } },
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
        where: { ...aiCategoryFilter, analyzedAt: { not: null } },
        orderBy: [
          { importanceScore: 'desc' },
          { relevanceScore: 'desc' },
          { publishedAt: 'desc' },
        ],
        take: 6,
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
          description: true,
          verificationStatus: true,
          analyzedAt: true,
        },
      }),
      prisma.article.findMany({
        where: aiCategoryFilter,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: 6,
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
          description: true,
          verificationStatus: true,
          analyzedAt: true,
        },
      }),
    ]);

    // Merge analyzed top stories with latest unanalyzed AI stories so newly fetched news shows immediately
    const seenIds = new Set(analyzedTopStories.map((s) => s.id));
    const topStories = [...analyzedTopStories];
    for (const story of latestAiStories) {
      if (topStories.length >= 6) break;
      if (!seenIds.has(story.id)) {
        seenIds.add(story.id);
        topStories.push(story);
      }
    }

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

    const categoryGroups = await prisma.article.groupBy({
      by: ['category'],
      where: aiCategoryFilter,
      _count: { category: true },
      orderBy: { _count: { category: 'desc' } },
    });

    const categoryDistribution = categoryGroups
      .filter((g) => g.category)
      .map((g) => ({
        category: g.category as string,
        count: g._count.category,
      }));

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
        storageMode: 'database',
        aiOnlyMode: true,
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
                completedAt: lastSuccessExecution.completedAt ?? lastSuccessExecution.startedAt,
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
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      res.json({ success: true, data: buildLiveDashboardPayload() });
      return;
    }
    throw err;
  }
}
