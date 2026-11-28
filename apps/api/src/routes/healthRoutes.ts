import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { metricsStore } from '../middleware/metrics.js';
import { logger } from '../utils/logger.js';

export const healthRouter = Router();

healthRouter.get('/healthz', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    metrics: metricsStore.getSummary(),
  });
});

healthRouter.get('/readyz', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ready',
      database: 'connected',
      metrics: metricsStore.getSummary(),
    });
  } catch (err: unknown) {
    logger.error({ err }, 'Readiness check database query failed');
    res.status(503).json({
      status: 'not_ready',
      database: 'disconnected',
      error: 'Database unreachable',
      metrics: metricsStore.getSummary(),
    });
  }
});
