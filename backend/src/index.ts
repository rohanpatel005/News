import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './lib/prisma.js';
import { createApp } from './app.js';
import { SchedulerService } from './services/automation/SchedulerService.js';

const app = createApp();
const scheduler = new SchedulerService();

const server = app.listen(env.PORT, () => {
  logger.info('AI Tech News Automation Platform API listening', {
    port: env.PORT,
    env: env.NODE_ENV,
    model: env.GEMINI_MODEL,
  });
  scheduler.start();
});

async function shutdown(signal: string) {
  logger.info('Shutting down gracefully', { signal });
  scheduler.stop();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
