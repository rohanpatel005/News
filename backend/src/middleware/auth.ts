import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { timingSafeCompare } from '../lib/crypto.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedRequest extends Request {
  authActor?: 'user' | 'n8n' | 'cron' | 'dev';
}

function extractBearerToken(headerValue: string | undefined): string | undefined {
  if (!headerValue) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match?.[1]?.trim();
}

/**
 * Protects REST API routes using either:
 * 1) `Authorization: Bearer <API_AUTH_TOKEN>` or `X-API-Key: <API_AUTH_TOKEN>`
 * 2) `X-N8N-Webhook-Secret: <N8N_WEBHOOK_SECRET>` for automation endpoints
 * When `ALLOW_DEV_OPEN_AUTH=true` in development, allows local requests seamlessly.
 */
export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const bearer = extractBearerToken(req.header('authorization'));
  const apiKey = req.header('x-api-key')?.trim();
  const webhookSecret = req.header('x-n8n-webhook-secret')?.trim();

  if (timingSafeCompare(bearer, env.API_AUTH_TOKEN) || timingSafeCompare(apiKey, env.API_AUTH_TOKEN)) {
    req.authActor = 'user';
    next();
    return;
  }

  if (timingSafeCompare(webhookSecret, env.N8N_WEBHOOK_SECRET)) {
    req.authActor = 'n8n';
    next();
    return;
  }

  if (env.NODE_ENV === 'development' && env.ALLOW_DEV_OPEN_AUTH) {
    req.authActor = 'dev';
    next();
    return;
  }

  next(
    new AppError(
      401,
      'Unauthorized. Provide a valid Bearer token, X-API-Key, or X-N8N-Webhook-Secret.',
      'UNAUTHORIZED'
    )
  );
}

/**
 * Protects Vercel Cron endpoints (`Authorization: Bearer <CRON_SECRET>`) as well as API/n8n callers.
 */
export function requireCronOrAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const bearer = extractBearerToken(req.header('authorization'));
  if (env.CRON_SECRET && timingSafeCompare(bearer, env.CRON_SECRET)) {
    req.authActor = 'cron';
    next();
    return;
  }
  return requireAuth(req, res, next);
}

/**
 * Strictly requires either the user API token or the n8n webhook secret on webhook triggers.
 */
export function requireWebhookOrApiAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  return requireAuth(req, res, next);
}
