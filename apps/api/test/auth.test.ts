import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import admin from 'firebase-admin';
import { createApp } from '../src/app.js';
import { setupInMemoryPrisma, inMemoryDb } from './testDb.js';
import { requestIdMiddleware } from '../src/middleware/requestId.js';
import { authMiddleware } from '../src/middleware/auth.js';
import { createUserRateLimiter } from '../src/middleware/rateLimiter.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { config } from '../src/config/index.js';
import { MAX_SESSION_AGE_SECONDS } from '../src/services/firebaseAuth.js';

describe('Authentication & Identity Middleware (BE-1.1, BE-1.2)', () => {
  const app = createApp();

  beforeEach(() => {
    setupInMemoryPrisma();
  });

  it('rejects requests without Authorization header with 401 and requestId', async () => {
    const res = await request(app).get('/api/v1/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body.error.requestId).toBeDefined();
  });

  it('rejects requests with malformed Authorization header with 401', async () => {
    const res = await request(app)
      .get('/api/v1/me')
      .set('Authorization', 'Basic invalid-token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('auto-provisions user row on first valid request with Asia/Kolkata timezone (BE-1.2)', async () => {
    expect(inMemoryDb.users.length).toBe(0);

    const res = await request(app)
      .get('/api/v1/me')
      .set('Authorization', 'Bearer test-token-user-100');

    expect(res.status).toBe(200);
    expect(res.body.firebaseUid).toBe('user-100');
    expect(res.body.timezone).toBe('Asia/Kolkata');
    expect(inMemoryDb.users.length).toBe(1);
    expect(inMemoryDb.users[0].firebaseUid).toBe('user-100');
  });

  describe('POST /auth/register signup rate limiting', () => {
    const originalTurnstileSecret = process.env.TURNSTILE_SECRET_KEY;

    beforeEach(() => {
      delete process.env.TURNSTILE_SECRET_KEY;
    });

    afterEach(() => {
      if (originalTurnstileSecret !== undefined) {
        process.env.TURNSTILE_SECRET_KEY = originalTurnstileSecret;
      } else {
        delete process.env.TURNSTILE_SECRET_KEY;
      }
    });

    it('permits initial valid registration requests with 200', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({ email: 'newuser@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('rejects invalid email formats with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({ email: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rate-limits rapid repeated signups from the same IP with 429 RATE_LIMIT_EXCEEDED', async () => {
      const testIp = '198.51.100.42';

      // Fire 5 allowed requests
      for (let i = 0; i < 5; i++) {
        const res = await request(app)
          .post('/auth/register')
          .set('X-Forwarded-For', testIp)
          .send({ email: `user${i}@example.com` });
        expect(res.status).toBe(200);
      }

      // 6th request from same IP exceeds rate limit
      const blockedRes = await request(app)
        .post('/auth/register')
        .set('X-Forwarded-For', testIp)
        .send({ email: 'user6@example.com' });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(blockedRes.body.error.message).toMatch(/too many registration attempts/i);
    });
  });

  describe('BE-7 Authenticated user-level token bucket rate limiting', () => {
    it('rate-limits by authenticated user ID across differing IPs and leaves other users unaffected on the same IP', async () => {
      const testApp = express();
      testApp.use(requestIdMiddleware);
      testApp.use(authMiddleware());
      testApp.use(createUserRateLimiter({ max: 3, windowMs: 60 * 1000 }));
      testApp.get('/test-rate-limit', (req, res) => res.json({ ok: true, user: req.user?.id }));
      testApp.use(errorHandler);

      const sharedIp = '203.0.113.195';
      const userAToken = 'Bearer test-token-user-A';
      const userBToken = 'Bearer test-token-user-B';

      // 1. User A makes 3 requests from sharedIp -> all succeed (status 200)
      for (let i = 0; i < 3; i++) {
        const res = await request(testApp)
          .get('/test-rate-limit')
          .set('Authorization', userAToken)
          .set('X-Forwarded-For', sharedIp);
        expect(res.status).toBe(200);
      }

      // 2. User A makes 4th request from a DIFFERENT IP -> blocked with 429 RATE_LIMIT_EXCEEDED
      const blockedUserA = await request(testApp)
        .get('/test-rate-limit')
        .set('Authorization', userAToken)
        .set('X-Forwarded-For', '198.51.100.77');
      expect(blockedUserA.status).toBe(429);
      expect(blockedUserA.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

      // 3. User B makes a request from sharedIp (same IP that User A exhausted) -> succeeds with 200!
      const allowedUserB = await request(testApp)
        .get('/test-rate-limit')
        .set('Authorization', userBToken)
        .set('X-Forwarded-For', sharedIp);
      expect(allowedUserB.status).toBe(200);
      expect(allowedUserB.body.ok).toBe(true);
    });
  });

  describe('Red-Team Hardening Guards', () => {
    it('rejects test-token-* auth bypass when NODE_ENV is production', async () => {
      const originalEnv = config.nodeEnv;
      config.nodeEnv = 'production';
      try {
        const res = await request(app)
          .get('/api/v1/me')
          .set('Authorization', 'Bearer test-token-attacker');
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      } finally {
        config.nodeEnv = originalEnv;
      }
    });

    it('does not allow wildcard Vercel preview subdomains in CORS while allowing scoped project deployments', async () => {
      const originalEnv = config.nodeEnv;
      config.nodeEnv = 'production';
      try {
        const evilRes = await request(app)
          .get('/healthz')
          .set('Origin', 'https://digital-spending-tracker-evil.vercel.app');
        expect(evilRes.headers['access-control-allow-origin']).toBeUndefined();

        const scopedRes = await request(app)
          .get('/healthz')
          .set('Origin', 'https://digital-spending-tracker-git-master-b-dhruvs-projects.vercel.app');
        expect(scopedRes.headers['access-control-allow-origin']).toBe(
          'https://digital-spending-tracker-git-master-b-dhruvs-projects.vercel.app',
        );
      } finally {
        config.nodeEnv = originalEnv;
      }
    });

    it('rejects malformed JSON body, invalid UUID params, and invalid sync cursor with 400', async () => {
      const badJsonRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', 'Bearer test-token-sec-user')
        .set('Content-Type', 'application/json')
        .send('{"type":');
      expect(badJsonRes.status).toBe(400);

      const badIdRes = await request(app)
        .patch('/api/v1/transactions/not-a-uuid')
        .set('Authorization', 'Bearer test-token-sec-user')
        .send({ amountPaise: 500 });
      expect(badIdRes.status).toBe(400);

      const badCursorRes = await request(app)
        .get('/api/v1/sync/changes?cursor=not-a-date')
        .set('Authorization', 'Bearer test-token-sec-user');
      expect(badCursorRes.status).toBe(400);
    });

    it('rejects Firebase tokens whose auth_time exceeds 15 days with 401 SESSION_EXPIRED', async () => {
      const verifyMock = vi.fn().mockResolvedValue({
        uid: 'expired-uid-1',
        email: 'expired@example.com',
        auth_time: Math.floor(Date.now() / 1000) - MAX_SESSION_AGE_SECONDS - 60,
        firebase: { sign_in_provider: 'password' },
      });
      const authSpy = vi.spyOn(admin, 'auth').mockReturnValue({
        verifyIdToken: verifyMock,
      } as unknown as admin.auth.Auth);

      try {
        const res = await request(app)
          .get('/api/v1/me')
          .set('Authorization', 'Bearer real-looking-expired-jwt');
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('SESSION_EXPIRED');
        expect(res.body.error.message).toMatch(/15 days/i);
      } finally {
        authSpy.mockRestore();
      }
    });
  });
});
