import type { Request, Response } from 'express';
import { z } from 'zod';
import { getIntegrationStatus } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { NewsCollectionOrchestrator } from '../services/rss/NewsCollectionOrchestrator.js';
import { NewsAnalysisService } from '../services/ai/NewsAnalysisService.js';
import { EmailService } from '../services/email/EmailService.js';
import { WeeklyPostGeneratorService } from '../services/ai/WeeklyPostGeneratorService.js';
import { SchedulerService } from '../services/automation/SchedulerService.js';

const collectionOrchestrator = new NewsCollectionOrchestrator();
const analysisService = new NewsAnalysisService();
const emailService = new EmailService();
const postGenerator = new WeeklyPostGeneratorService();
const scheduler = new SchedulerService();

export const triggerWorkflowSchema = z.object({
  workflow: z
    .enum(['daily-news-collection', 'daily-email-digest', 'weekly-learn-grow-posts', 'ai-analysis'])
    .default('daily-news-collection'),
  triggerType: z.enum(['MANUAL', 'N8N']).optional().default('MANUAL'),
});

export const testEmailSchema = z.object({
  recipientEmail: z.string().email().optional(),
});

export const toggleWorkflowSchema = z.object({
  isEnabled: z.boolean(),
});

export async function getAutomationStatus(_req: Request, res: Response) {
  const [configs, recentByWorkflow] = await Promise.all([
    prisma.workflowConfig.findMany({ orderBy: { workflowName: 'asc' } }),
    prisma.automationExecution.findMany({
      orderBy: { startedAt: 'desc' },
      take: 30,
    }),
  ]);

  const workflows = configs.map((cfg) => {
    const lastExecution = recentByWorkflow.find((ex) => ex.workflowName === cfg.workflowName) ?? null;
    return {
      ...cfg,
      nextExecution: scheduler.getNextExecutionForWorkflow(cfg.workflowName),
      lastExecution,
    };
  });

  res.json({
    success: true,
    data: {
      integrations: getIntegrationStatus(),
      workflows,
    },
  });
}

export async function listExecutions(req: Request, res: Response) {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 40) || 40));
  const workflowName =
    typeof req.query.workflowName === 'string' && req.query.workflowName !== 'ALL'
      ? req.query.workflowName
      : undefined;

  const executions = await prisma.automationExecution.findMany({
    where: workflowName ? { workflowName } : {},
    orderBy: { startedAt: 'desc' },
    take: limit,
  });

  res.json({ success: true, data: executions });
}

export async function triggerAutomation(req: Request, res: Response) {
  const body = triggerWorkflowSchema.parse(req.body ?? {});

  if (body.workflow === 'daily-news-collection') {
    const result = await collectionOrchestrator.runCollection(body.triggerType);
    res.json({ success: true, data: result });
    return;
  }

  if (body.workflow === 'daily-email-digest') {
    const result = await emailService.sendDailyDigest(body.triggerType);
    res.json({ success: true, data: result });
    return;
  }

  if (body.workflow === 'weekly-learn-grow-posts') {
    const result = await postGenerator.generateWeeklyPost({ triggerType: body.triggerType });
    res.json({ success: true, data: result });
    return;
  }

  if (body.workflow === 'ai-analysis') {
    const result = await analysisService.analyzePendingArticles(20);
    res.json({ success: true, data: result });
    return;
  }

  throw new AppError(400, 'Unsupported workflow name', 'INVALID_WORKFLOW');
}

export async function sendTestEmail(req: Request, res: Response) {
  const body = testEmailSchema.parse(req.body ?? {});
  const result = await emailService.sendTestEmail(body.recipientEmail);
  res.json({ success: true, data: result });
}

export async function toggleWorkflow(req: Request, res: Response) {
  const name = String(req.params.name);
  const body = toggleWorkflowSchema.parse(req.body);
  const updated = await prisma.workflowConfig.update({
    where: { workflowName: name },
    data: { isEnabled: body.isEnabled },
  });
  res.json({ success: true, data: updated });
}
