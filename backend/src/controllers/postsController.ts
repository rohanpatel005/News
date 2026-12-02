import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { isDatabaseUnavailableError } from '../lib/liveStore.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  WeeklyPostGeneratorService,
  countWords,
} from '../services/ai/WeeklyPostGeneratorService.js';

const postGenerator = new WeeklyPostGeneratorService();

export const generatePostSchema = z.object({
  articleId: z.string().min(1).optional(),
  sendEmail: z.boolean().optional().default(true),
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(5).max(200).optional(),
  content: z.string().trim().min(50).max(15000).optional(),
});

export async function listPosts(req: Request, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
  const where =
    status && ['DRAFT', 'APPROVED', 'PUBLISHED', 'REJECTED'].includes(status)
      ? { status: status as 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'REJECTED' }
      : {};

  try {
    const posts = await prisma.post.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        article: {
          select: {
            id: true,
            title: true,
            publisher: true,
            canonicalUrl: true,
            category: true,
            importanceScore: true,
          },
        },
      },
    });

    res.json({ success: true, data: posts });
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    res.json({ success: true, data: [] });
  }
}

export async function getPostById(req: Request, res: Response) {
  const id = String(req.params.id);
  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      article: true,
    },
  });
  if (!post) {
    throw new AppError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  res.json({ success: true, data: post });
}

export async function generatePost(req: Request, res: Response) {
  const body = generatePostSchema.parse(req.body ?? {});
  const result = await postGenerator.generateWeeklyPost({
    articleId: body.articleId,
    triggerType: 'MANUAL',
    sendEmail: body.sendEmail,
  });
  res.status(201).json({ success: true, data: result });
}

export async function updatePost(req: Request, res: Response) {
  const id = String(req.params.id);
  const body = updatePostSchema.parse(req.body);
  const wordCount = body.content ? countWords(body.content) : undefined;

  const updated = await prisma.post.update({
    where: { id },
    data: {
      ...(body.title ? { title: body.title } : {}),
      ...(body.content ? { content: body.content, wordCount } : {}),
    },
    include: {
      article: {
        select: {
          id: true,
          title: true,
          publisher: true,
          canonicalUrl: true,
          category: true,
          importanceScore: true,
        },
      },
    },
  });
  res.json({ success: true, data: updated });
}

export async function approvePost(req: Request, res: Response) {
  const id = String(req.params.id);
  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Post not found', 'POST_NOT_FOUND');

  const updated = await prisma.post.update({
    where: { id },
    data: {
      status: 'APPROVED',
      approvedAt: new Date(),
      rejectedAt: null,
    },
  });
  res.json({ success: true, data: updated });
}

export async function publishPost(req: Request, res: Response) {
  const id = String(req.params.id);
  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Post not found', 'POST_NOT_FOUND');
  if (existing.status === 'REJECTED') {
    throw new AppError(400, 'Cannot mark a rejected post as published.', 'INVALID_POST_STATE');
  }

  // Human-in-the-loop only: records manual publication in the company Learn & Grow group.
  const updated = await prisma.post.update({
    where: { id },
    data: {
      status: 'PUBLISHED',
      approvedAt: existing.approvedAt ?? new Date(),
      publishedAt: new Date(),
    },
  });
  res.json({ success: true, data: updated });
}

export async function rejectPost(req: Request, res: Response) {
  const id = String(req.params.id);
  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Post not found', 'POST_NOT_FOUND');

  const updated = await prisma.post.update({
    where: { id },
    data: {
      status: 'REJECTED',
      rejectedAt: new Date(),
    },
  });
  res.json({ success: true, data: updated });
}

export async function regeneratePost(req: Request, res: Response) {
  const id = String(req.params.id);
  const updated = await postGenerator.regeneratePost(id);
  res.json({ success: true, data: updated });
}
