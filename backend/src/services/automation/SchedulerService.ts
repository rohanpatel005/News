import cron from 'node-cron';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../lib/prisma.js';
import { NewsCollectionOrchestrator } from '../rss/NewsCollectionOrchestrator.js';
import { EmailService } from '../email/EmailService.js';
import {
  WeeklyPostGeneratorService,
  getNextLearnAndGrowSlot,
} from '../ai/WeeklyPostGeneratorService.js';

export function getNextDailyRun(hour: number, minute: number, from = new Date()): Date {
  // Compute next occurrence in IST (UTC+05:30)
  const istOffsetMs = 330 * 60 * 1000;
  const istNow = new Date(from.getTime() + istOffsetMs);
  const targetIst = new Date(istNow);
  targetIst.setUTCHours(hour, minute, 0, 0);
  if (targetIst.getTime() <= istNow.getTime()) {
    targetIst.setUTCDate(targetIst.getUTCDate() + 1);
  }
  return new Date(targetIst.getTime() - istOffsetMs);
}

export class SchedulerService {
  private tasks: cron.ScheduledTask[] = [];
  private readonly collectionOrchestrator = new NewsCollectionOrchestrator();
  private readonly emailService = new EmailService();
  private readonly postGenerator = new WeeklyPostGeneratorService();

  start() {
    if (!env.ENABLE_APP_SCHEDULER) {
      logger.info('Application-side cron scheduler disabled (ENABLE_APP_SCHEDULER=false).');
      return;
    }

    const tz = env.DEFAULT_TIMEZONE || 'Asia/Kolkata';

    // 1. Daily news collection at 08:00 AM IST
    const collectionTask = cron.schedule(
      '0 8 * * *',
      async () => {
        try {
          const cfg = await prisma.workflowConfig.findUnique({
            where: { workflowName: 'daily-news-collection' },
          });
          if (cfg && !cfg.isEnabled) return;
          logger.info('Cron triggered: daily-news-collection');
          await this.collectionOrchestrator.runCollection('CRON');
        } catch (err) {
          logger.error('Cron execution failed: daily-news-collection', { err });
        }
      },
      { timezone: tz }
    );

    // 2. Daily email digest at 08:10 AM IST (after collection + analysis)
    const digestTask = cron.schedule(
      '10 8 * * *',
      async () => {
        try {
          const cfg = await prisma.workflowConfig.findUnique({
            where: { workflowName: 'daily-email-digest' },
          });
          if (cfg && !cfg.isEnabled) return;
          logger.info('Cron triggered: daily-email-digest');
          await this.emailService.sendDailyDigest('CRON');
        } catch (err) {
          logger.error('Cron execution failed: daily-email-digest', { err });
        }
      },
      { timezone: tz }
    );

    // 3. Weekly Learn & Grow post generation Tue & Fri at 09:00 AM IST
    const weeklyPostTask = cron.schedule(
      '0 9 * * 2,5',
      async () => {
        try {
          const cfg = await prisma.workflowConfig.findUnique({
            where: { workflowName: 'weekly-learn-grow-posts' },
          });
          if (cfg && !cfg.isEnabled) return;
          const settings = await prisma.userSettings.findFirst();
          if (settings && !settings.weeklyPostEnabled) return;

          logger.info('Cron triggered: weekly-learn-grow-posts');
          await this.postGenerator.generateWeeklyPost({ triggerType: 'CRON' });
        } catch (err) {
          logger.error('Cron execution failed: weekly-learn-grow-posts', { err });
        }
      },
      { timezone: tz }
    );

    this.tasks = [collectionTask, digestTask, weeklyPostTask];
    logger.info('Application-side cron scheduler started', { timezone: tz, jobCount: 3 });
  }

  stop() {
    for (const task of this.tasks) {
      task.stop();
    }
    this.tasks = [];
  }

  getNextExecutionForWorkflow(workflowName: string): Date {
    if (workflowName === 'daily-news-collection') {
      return getNextDailyRun(8, 0);
    }
    if (workflowName === 'daily-email-digest') {
      return getNextDailyRun(8, 10);
    }
    return getNextLearnAndGrowSlot();
  }
}
