import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import type { HonoEnv } from '../types/api.ts';
import { jsonSuccess } from '../utils/response.ts';
import { openApiHook } from '../openapi/hook.ts';
import {
  perfMonitor,
  type PerfEvent,
  type PerfSummary,
  type PerfEventCategory,
} from '../services/perf-monitor.ts';
import { Providers } from '@manverse/core';

const perf = new OpenAPIHono<HonoEnv>({ defaultHook: openApiHook });

const categorySchema = z.enum(['http', 'queue', 'scraper'] as [PerfEventCategory, ...PerfEventCategory[]]);
const operationSchema = z.enum(['search', 'details', 'chapters', 'chapter', 'image']);

const perfEventSchema: z.ZodType<PerfEvent> = z.object({
  id: z.string(),
  timestamp: z.number(),
  category: categorySchema,
  name: z.string(),
  method: z.string().optional(),
  path: z.string().optional(),
  requestId: z.string().optional(),
  provider: z.nativeEnum(Providers).optional(),
  operation: operationSchema.optional(),
  ok: z.boolean(),
  statusCode: z.number().optional(),
  durationMs: z.number(),
  errorCode: z.string().optional(),
  message: z.string().optional(),
});

const perfSummarySchema: z.ZodType<PerfSummary> = z.object({
  updatedAt: z.string(),
  windowMs: z.number(),
  total: z.number(),
  buckets: z.array(
    z.object({
      key: z.string(),
      category: categorySchema,
      count: z.number(),
      errors: z.number(),
      avgMs: z.number(),
      p50Ms: z.number(),
      p95Ms: z.number(),
      p99Ms: z.number(),
      maxMs: z.number(),
      lastAt: z.string(),
    }),
  ),
});

const summaryRoute = createRoute({
  method: 'get',
  path: '/summary',
  tags: ['perf'],
  request: {
    query: z.object({
      windowMs: z.coerce.number().int().min(1000).max(24 * 60 * 60 * 1000).optional(),
    }),
  },
  responses: {
    200: {
      description: 'Performance summary',
      content: {
        'application/json': {
          schema: perfSummarySchema,
        },
      },
    },
  },
});

perf.openapi(summaryRoute, (c) => {
  const { windowMs } = c.req.valid('query');
  return jsonSuccess(c, perfMonitor.summary(windowMs));
});

const eventsRoute = createRoute({
  method: 'get',
  path: '/events',
  tags: ['perf'],
  request: {
    query: z.object({
      limit: z.coerce.number().int().min(1).max(1000).optional(),
      category: categorySchema.optional(),
      provider: z.nativeEnum(Providers).optional(),
      operation: operationSchema.optional(),
      windowMs: z.coerce.number().int().min(1000).max(24 * 60 * 60 * 1000).optional(),
    }),
  },
  responses: {
    200: {
      description: 'Recent performance events',
      content: {
        'application/json': {
          schema: z.array(perfEventSchema),
        },
      },
    },
  },
});

perf.openapi(eventsRoute, (c) => {
  const { limit, category, provider, operation, windowMs } = c.req.valid('query');
  return jsonSuccess(
    c,
    perfMonitor.list({
      limit,
      category,
      provider,
      operation,
      windowMs,
    }),
  );
});

const clearRoute = createRoute({
  method: 'post',
  path: '/clear',
  tags: ['perf'],
  responses: {
    200: {
      description: 'Cleared performance buffer',
      content: {
        'application/json': {
          schema: z.object({
            cleared: z.number(),
          }),
        },
      },
    },
  },
});

perf.openapi(clearRoute, (c) => jsonSuccess(c, { cleared: perfMonitor.clear() }));

export default perf;
