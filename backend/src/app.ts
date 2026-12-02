import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  );

  for (const vercelHost of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (vercelHost) {
      allowedOrigins.add(`https://${vercelHost}`);
    }
  }

  app.use(
    cors((req, callback) => {
      const origin = req.header('origin');
      if (!origin || allowedOrigins.has('*') || allowedOrigins.has(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      // Allow same-host browser requests (essential for Vercel preview/custom domains)
      const requestHost = req.header('x-forwarded-host') || req.header('host');
      try {
        const originHost = new URL(origin).host;
        if (requestHost && originHost === requestHost) {
          callback(null, { origin: true, credentials: true });
          return;
        }
      } catch {
        // Malformed Origin header falls through to rejection
      }

      callback(new Error(`Origin ${origin} not allowed by CORS`));
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 180,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please slow down.',
        },
      },
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/health') return;
      logger.info('HTTP request', {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
