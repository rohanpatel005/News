import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    newsSource: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    article: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    $disconnect: vi.fn(),
  },
}));

describe('Backend API Auth & Health', () => {
  const app = createApp();

  it('exposes public /api/health without leaking secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(JSON.stringify(res.body)).not.toContain('API_AUTH_TOKEN');
  });

  it('rejects unauthenticated access to protected /api/sources endpoint', async () => {
    const res = await request(app).get('/api/sources');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('allows authenticated access with valid X-API-Key header', async () => {
    const token = process.env.API_AUTH_TOKEN || 'dev-local-api-token-change-in-production';
    const res = await request(app).get('/api/sources').set('x-api-key', token);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('rejects invalid RSS source payloads via Zod', async () => {
    const token = process.env.API_AUTH_TOKEN || 'dev-local-api-token-change-in-production';
    const res = await request(app)
      .post('/api/sources')
      .set('x-api-key', token)
      .send({ name: 'X', feedUrl: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows same-host Origin header for Vercel deployments and rejects untrusted origins', async () => {
    const allowedRes = await request(app)
      .get('/api/health')
      .set('host', 'pulseai.vercel.app')
      .set('origin', 'https://pulseai.vercel.app');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://pulseai.vercel.app');

    const blockedRes = await request(app)
      .get('/api/health')
      .set('host', 'pulseai.vercel.app')
      .set('origin', 'https://evil-site.example');
    expect(blockedRes.status).toBe(500);
  });
});
