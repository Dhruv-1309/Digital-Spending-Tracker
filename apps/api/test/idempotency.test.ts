import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setupInMemoryPrisma, inMemoryDb } from './testDb.js';

describe('Idempotency Key Handling (PRD §7)', () => {
  const app = createApp();
  const token = 'Bearer test-token-user-idem';

  beforeEach(() => {
    setupInMemoryPrisma();
  });

  it('repeated requests with same Idempotency-Key return cached response without duplicating write', async () => {
    const key = 'idem-unique-key-12345';

    // Request 1
    const res1 = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', token)
      .set('Idempotency-Key', key)
      .send({
        type: 'expense',
        amountPaise: 120000,
        category: 'Shopping',
        paymentMethod: 'upi',
        date: '2026-11-01',
      });

    expect(res1.status).toBe(201);
    const createdId = res1.body.id;
    expect(inMemoryDb.transactions.length).toBe(1);

    // Request 2 with same key
    const res2 = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', token)
      .set('Idempotency-Key', key)
      .send({
        type: 'expense',
        amountPaise: 120000,
        category: 'Shopping',
        paymentMethod: 'upi',
        date: '2026-11-01',
      });

    expect(res2.status).toBe(201);
    expect(res2.body.id).toBe(createdId);
    expect(res2.headers['x-cache']).toBe('Idempotent-Hit');
    // Ensure no duplicate inserted in DB!
    expect(inMemoryDb.transactions.length).toBe(1);
  });

  it('rejects reusing an Idempotency-Key with a different request payload (422)', async () => {
    const key = 'idem-payload-mismatch-key';

    const res1 = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', token)
      .set('Idempotency-Key', key)
      .send({
        type: 'expense',
        amountPaise: 120000,
        category: 'Shopping',
        paymentMethod: 'upi',
        date: '2026-11-01',
      });
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', token)
      .set('Idempotency-Key', key)
      .send({
        type: 'expense',
        amountPaise: 999999,
        category: 'Shopping',
        paymentMethod: 'upi',
        date: '2026-11-01',
      });
    expect(res2.status).toBe(422);
    expect(res2.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('prevents concurrent double-submit race conditions on the same Idempotency-Key', async () => {
    const key = 'idem-concurrent-key';
    const payload = {
      type: 'expense',
      amountPaise: 50000,
      category: 'Food & Dining',
      paymentMethod: 'upi',
      date: '2026-11-02',
    };

    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/transactions')
        .set('Authorization', token)
        .set('Idempotency-Key', key)
        .send(payload),
      request(app)
        .post('/api/v1/transactions')
        .set('Authorization', token)
        .set('Idempotency-Key', key)
        .send(payload),
    ]);

    expect([res1.status, res2.status]).toEqual([201, 201]);
    expect(res1.body.id).toBe(res2.body.id);
    expect([res1.headers['x-cache'], res2.headers['x-cache']]).toContain('Idempotent-Hit');
    expect(inMemoryDb.transactions.length).toBe(1);
  });
});
