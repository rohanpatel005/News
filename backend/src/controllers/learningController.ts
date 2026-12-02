import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../lib/liveStore.js';
import { AI_ONLY_CATEGORIES } from '../services/rss/NewsFilteringService.js';

export async function listLearningRecommendations(req: Request, res: Response) {
  const difficulty =
    typeof req.query.difficulty === 'string' && req.query.difficulty !== 'ALL'
      ? req.query.difficulty.toUpperCase()
      : undefined;
  const category =
    typeof req.query.category === 'string' && req.query.category !== 'ALL'
      ? req.query.category
      : undefined;

  try {
    const articles = await prisma.article.findMany({
      where: {
        analyzedAt: { not: null },
        learningRecommendation: { not: null },
        category: category ?? { in: [...AI_ONLY_CATEGORIES] },
        ...(difficulty ? { learningDifficulty: difficulty } : {}),
      },
      orderBy: [{ importanceScore: 'desc' }, { publishedAt: 'desc' }],
      take: 40,
      select: {
        id: true,
        title: true,
        publisher: true,
        category: true,
        publishedAt: true,
        canonicalUrl: true,
        importanceScore: true,
        whyItMatters: true,
        learningTopic: true,
        learningDifficulty: true,
        learningPrerequisites: true,
        learningExercise: true,
        learningRecommendation: true,
        learningDocsUrl: true,
      },
    });

    const recommendations = articles.map((a) => ({
      id: a.id,
      topic: a.learningTopic || a.title,
      whyItMatters: a.whyItMatters || a.learningRecommendation || '',
      difficultyLevel: a.learningDifficulty || 'INTERMEDIATE',
      prerequisites:
        a.learningPrerequisites || 'Familiarity with APIs, backend services, and LLM concepts',
      practicalExercise: a.learningExercise || a.learningRecommendation || '',
      officialDocsUrl: a.learningDocsUrl || a.canonicalUrl,
      sourceArticleTitle: a.title,
      publisher: a.publisher,
      category: a.category,
      importanceScore: a.importanceScore,
      publishedAt: a.publishedAt,
    }));

    res.json({ success: true, data: recommendations });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const recommendations = liveStore.articles
      .filter(
        (a) =>
          a.analyzedAt !== null &&
          a.learningRecommendation &&
          (!difficulty || a.learningDifficulty === difficulty) &&
          (!category || a.category === category)
      )
      .map((a) => ({
        id: a.id,
        topic: a.learningTopic || a.title,
        whyItMatters: a.whyItMatters || a.learningRecommendation || '',
        difficultyLevel: a.learningDifficulty || 'INTERMEDIATE',
        prerequisites:
          a.learningPrerequisites || 'Familiarity with APIs, backend services, and LLM concepts',
        practicalExercise: a.learningExercise || a.learningRecommendation || '',
        officialDocsUrl: a.learningDocsUrl || a.canonicalUrl,
        sourceArticleTitle: a.title,
        publisher: a.publisher,
        category: a.category,
        importanceScore: a.importanceScore,
        publishedAt: a.publishedAt,
      }));
    res.json({ success: true, data: recommendations });
  }
}
