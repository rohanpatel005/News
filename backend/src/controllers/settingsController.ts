import type { Request, Response } from 'express';
import { z } from 'zod';
import { env, getIntegrationStatus } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../lib/liveStore.js';
import { NEWS_CATEGORIES } from '../services/ai/NewsAnalysisService.js';
import { AI_ONLY_CATEGORIES } from '../services/rss/NewsFilteringService.js';

export const updateSettingsSchema = z.object({
  recipientEmail: z.string().email(),
  timezone: z.string().min(2).max(64).default('Asia/Kolkata'),
  dailyDigestEnabled: z.boolean(),
  dailyDigestTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM'),
  dailyDigestMaxStories: z.coerce.number().int().min(5).max(10).default(8),
  weeklyPostEnabled: z.boolean(),
  preferredCategories: z.array(z.enum(NEWS_CATEGORIES)).min(1),
  minimumImportanceScore: z.coerce.number().int().min(1).max(10),
});

async function getOrCreateSettings() {
  const existing = await prisma.userSettings.findFirst({
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (existing) return existing;

  const user = await prisma.user.upsert({
    where: { email: env.DEFAULT_RECIPIENT_EMAIL },
    update: {},
    create: { name: 'Backend Engineer', email: env.DEFAULT_RECIPIENT_EMAIL },
  });

  return prisma.userSettings.create({
    data: {
      userId: user.id,
      recipientEmail: env.DEFAULT_RECIPIENT_EMAIL,
      timezone: env.DEFAULT_TIMEZONE,
      dailyDigestEnabled: true,
      dailyDigestTime: '08:00',
      dailyDigestMaxStories: 8,
      weeklyPostEnabled: true,
      preferredCategories: [...AI_ONLY_CATEGORIES],
      minimumImportanceScore: 6,
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

export async function getSettings(_req: Request, res: Response) {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      success: true,
      data: {
        settings,
        integrations: getIntegrationStatus(),
        availableCategories: [...AI_ONLY_CATEGORIES],
      },
    });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    res.json({
      success: true,
      data: {
        settings: liveStore.settings,
        integrations: getIntegrationStatus(),
        availableCategories: [...AI_ONLY_CATEGORIES],
      },
    });
  }
}

export async function updateSettings(req: Request, res: Response) {
  const body = updateSettingsSchema.parse(req.body);
  try {
    const current = await getOrCreateSettings();

    const updated = await prisma.userSettings.update({
      where: { id: current.id },
      data: {
        recipientEmail: body.recipientEmail,
        timezone: body.timezone,
        dailyDigestEnabled: body.dailyDigestEnabled,
        dailyDigestTime: body.dailyDigestTime,
        dailyDigestMaxStories: body.dailyDigestMaxStories,
        weeklyPostEnabled: body.weeklyPostEnabled,
        preferredCategories: body.preferredCategories,
        minimumImportanceScore: body.minimumImportanceScore,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    Object.assign(liveStore.settings, body, { updatedAt: new Date() });
    res.json({ success: true, data: liveStore.settings });
  }
}
