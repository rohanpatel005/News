import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireCronOrAuth } from '../middleware/auth.js';
import { ensureInitialSeedData } from '../lib/bootstrap.js';
import { NewsCollectionOrchestrator } from '../services/rss/NewsCollectionOrchestrator.js';
import { EmailService } from '../services/email/EmailService.js';
import { WeeklyPostGeneratorService } from '../services/ai/WeeklyPostGeneratorService.js';
import { getDashboardData } from '../controllers/dashboardController.js';
import {
  listNews,
  getTopNews,
  getNewsById,
  triggerNewsCollection,
  analyzeArticle,
  analyzePendingNews,
} from '../controllers/newsController.js';
import {
  listSources,
  createSource,
  updateSource,
  deleteSource,
  testSourceFeed,
} from '../controllers/sourcesController.js';
import {
  listPosts,
  getPostById,
  generatePost,
  updatePost,
  approvePost,
  publishPost,
  rejectPost,
  regeneratePost,
} from '../controllers/postsController.js';
import {
  getAutomationStatus,
  listExecutions,
  triggerAutomation,
  sendTestEmail,
  toggleWorkflow,
} from '../controllers/automationController.js';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { listLearningRecommendations } from '../controllers/learningController.js';
import { prisma } from '../lib/prisma.js';
import { getIntegrationStatus } from '../config/env.js';

const router = Router();

const heavyMutationLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many heavy automation requests. Please wait a few minutes.',
    },
  },
});

// Public health endpoint (no secrets exposed)
router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    let dbConnected = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      data: {
        status: dbConnected ? 'healthy' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        integrations: getIntegrationStatus(),
        timestamp: new Date().toISOString(),
      },
    });
  })
);

// Vercel Cron endpoints (protected by CRON_SECRET or API auth)
router.get(
  '/cron/daily',
  requireCronOrAuth,
  asyncHandler(async (_req, res) => {
    await ensureInitialSeedData();
    const orchestrator = new NewsCollectionOrchestrator();
    const emailService = new EmailService();

    const collection = await orchestrator.runCollection('CRON');
    let digest: unknown = { skipped: true };
    try {
      digest = await emailService.sendDailyDigest('CRON');
    } catch (err) {
      digest = {
        skipped: false,
        error: err instanceof Error ? err.message : 'Digest failed',
      };
    }

    res.json({ success: true, data: { collection, digest } });
  })
);

router.get(
  '/cron/weekly',
  requireCronOrAuth,
  asyncHandler(async (_req, res) => {
    await ensureInitialSeedData();
    const postGenerator = new WeeklyPostGeneratorService();
    const result = await postGenerator.generateWeeklyPost({ triggerType: 'CRON' });
    res.json({ success: true, data: result });
  })
);

// Protected routes
router.use(requireAuth);
router.use(
  asyncHandler(async (_req, _res, next) => {
    await ensureInitialSeedData();
    next();
  })
);

// Dashboard
router.get('/dashboard', asyncHandler(getDashboardData));

// News
router.get('/news', asyncHandler(listNews));
router.get('/news/top', asyncHandler(getTopNews));
router.get('/news/:id', asyncHandler(getNewsById));
router.post('/news/collect', heavyMutationLimiter, asyncHandler(triggerNewsCollection));
router.post('/news/analyze-pending', heavyMutationLimiter, asyncHandler(analyzePendingNews));
router.post('/news/:id/analyze', heavyMutationLimiter, asyncHandler(analyzeArticle));

// Sources
router.get('/sources', asyncHandler(listSources));
router.post('/sources', asyncHandler(createSource));
router.put('/sources/:id', asyncHandler(updateSource));
router.delete('/sources/:id', asyncHandler(deleteSource));
router.post('/sources/:id/test', asyncHandler(testSourceFeed));

// Learning Recommendations
router.get('/learning', asyncHandler(listLearningRecommendations));

// Posts (Weekly Learn & Grow)
router.get('/posts', asyncHandler(listPosts));
router.get('/posts/:id', asyncHandler(getPostById));
router.post('/posts/generate', heavyMutationLimiter, asyncHandler(generatePost));
router.put('/posts/:id', asyncHandler(updatePost));
router.post('/posts/:id/approve', asyncHandler(approvePost));
router.post('/posts/:id/publish', asyncHandler(publishPost));
router.post('/posts/:id/reject', asyncHandler(rejectPost));
router.post('/posts/:id/regenerate', heavyMutationLimiter, asyncHandler(regeneratePost));

// Automation
router.get('/automation/status', asyncHandler(getAutomationStatus));
router.get('/automation/executions', asyncHandler(listExecutions));
router.post('/automation/trigger', heavyMutationLimiter, asyncHandler(triggerAutomation));
router.post('/automation/test-email', heavyMutationLimiter, asyncHandler(sendTestEmail));
router.patch('/automation/workflows/:name', asyncHandler(toggleWorkflow));

// Settings
router.get('/settings', asyncHandler(getSettings));
router.put('/settings', asyncHandler(updateSettings));

export default router;
