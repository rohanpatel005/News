import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError, liveStore } from '../lib/liveStore.js';
import { validateUrlSyntax } from '../lib/ssrf.js';
import { AppError } from '../middleware/errorHandler.js';
import { NewsFetcherService } from '../services/rss/NewsFetcherService.js';
import { RSSParserService } from '../services/rss/RSSParserService.js';

const fetcher = new NewsFetcherService();
const parser = new RSSParserService();

export const createSourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  feedUrl: z.string().trim().url().max(500),
  category: z.string().trim().min(2).max(80),
  isEnabled: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateSourceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  feedUrl: z.string().trim().url().max(500).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  isEnabled: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function listSources(_req: Request, res: Response) {
  try {
    const sources = await prisma.newsSource.findMany({
      orderBy: [{ isEnabled: 'desc' }, { name: 'asc' }],
      include: {
        _count: { select: { articles: true } },
      },
    });
    res.json({ success: true, data: sources });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const sources = [...liveStore.sources].sort(
      (a, b) => Number(b.isEnabled) - Number(a.isEnabled) || a.name.localeCompare(b.name)
    );
    res.json({ success: true, data: sources });
  }
}

export async function createSource(req: Request, res: Response) {
  const body = createSourceSchema.parse(req.body);
  try {
    validateUrlSyntax(body.feedUrl);
  } catch (err) {
    throw new AppError(
      400,
      err instanceof Error ? err.message : 'Invalid RSS feed URL',
      'INVALID_FEED_URL'
    );
  }

  try {
    const created = await prisma.newsSource.create({
      data: {
        name: body.name,
        feedUrl: body.feedUrl,
        category: body.category,
        isEnabled: body.isEnabled,
        notes: body.notes ?? null,
      },
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const now = new Date();
    const created = {
      id: `live-src-${crypto.randomUUID()}`,
      name: body.name,
      feedUrl: body.feedUrl,
      category: body.category,
      isEnabled: body.isEnabled,
      lastFetchedAt: null,
      articlesFetchedCount: 0,
      lastStatus: 'IDLE',
      lastError: null,
      notes: body.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    liveStore.sources.push(created);
    res.status(201).json({ success: true, data: created });
  }
}

export async function updateSource(req: Request, res: Response) {
  const id = String(req.params.id);
  const body = updateSourceSchema.parse(req.body);

  if (body.feedUrl) {
    try {
      validateUrlSyntax(body.feedUrl);
    } catch (err) {
      throw new AppError(
        400,
        err instanceof Error ? err.message : 'Invalid RSS feed URL',
        'INVALID_FEED_URL'
      );
    }
  }

  try {
    const updated = await prisma.newsSource.update({
      where: { id },
      data: body,
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const src = liveStore.sources.find((s) => s.id === id);
    if (!src) throw new AppError(404, 'News source not found', 'SOURCE_NOT_FOUND');
    Object.assign(src, body, { updatedAt: new Date() });
    res.json({ success: true, data: src });
  }
}

export async function deleteSource(req: Request, res: Response) {
  const id = String(req.params.id);
  try {
    await prisma.newsSource.delete({ where: { id } });
    res.json({ success: true, data: { deleted: true, id } });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const idx = liveStore.sources.findIndex((s) => s.id === id);
    if (idx === -1) throw new AppError(404, 'News source not found', 'SOURCE_NOT_FOUND');
    liveStore.sources.splice(idx, 1);
    res.json({ success: true, data: { deleted: true, id } });
  }
}

export async function testSourceFeed(req: Request, res: Response) {
  const id = String(req.params.id);
  let useLive = false;
  let source: { id: string; name: string; feedUrl: string } | null = null;

  try {
    source = await prisma.newsSource.findUnique({ where: { id } });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    useLive = true;
    source = liveStore.sources.find((s) => s.id === id) ?? null;
  }

  if (!source) {
    throw new AppError(404, 'News source not found', 'SOURCE_NOT_FOUND');
  }

  try {
    const { xml, finalUrl } = await fetcher.fetchFeedXml(source.feedUrl);
    const parsed = await parser.parseXml(xml);

    if (useLive) {
      const liveSrc = liveStore.sources.find((s) => s.id === id);
      if (liveSrc) {
        liveSrc.lastStatus = 'OK';
        liveSrc.lastError = null;
      }
    } else {
      await prisma.newsSource.update({
        where: { id: source.id },
        data: { lastStatus: 'OK', lastError: null },
      });
    }

    res.json({
      success: true,
      data: {
        reachable: true,
        feedTitle: parsed.title ?? source.name,
        finalUrl,
        itemCount: parsed.items.length,
        sampleItems: parsed.items.slice(0, 3).map((item) => ({
          title: item.title ?? 'Untitled',
          link: item.link ?? item.guid ?? '',
          publishedAt: item.isoDate ?? item.pubDate ?? null,
        })),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch or parse RSS feed';
    if (useLive) {
      const liveSrc = liveStore.sources.find((s) => s.id === id);
      if (liveSrc) {
        liveSrc.lastStatus = 'ERROR';
        liveSrc.lastError = message.slice(0, 500);
      }
    } else {
      await prisma.newsSource.update({
        where: { id: source.id },
        data: { lastStatus: 'ERROR', lastError: message.slice(0, 500) },
      }).catch(() => {});
    }
    throw new AppError(422, `RSS feed test failed: ${message}`, 'FEED_TEST_FAILED');
  }
}
