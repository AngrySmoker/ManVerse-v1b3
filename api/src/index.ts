import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { randomUUID } from 'node:crypto';
import type { HonoEnv } from './types/api.ts';
import { corsMiddleware } from './middleware/cors.ts';
import { handleError } from './middleware/error.ts';
import { jsonSuccess } from './utils/response.ts';
import { Scalar } from '@scalar/hono-api-reference';
import { openApiHook } from './openapi/hook.ts';
import { createApiSuccessSchema } from './openapi/schemas.ts';

import authRoutes from './routes/auth.ts';
import mangaRoutes from './routes/manga.ts';
import libraryRoutes from './routes/library.ts';
import chaptersRoutes from './routes/chapters.ts';
import downloadsRoutes from './routes/downloads.ts';
import syncRoutes from './routes/sync.ts';
import anilistRoutes from './routes/anilist.ts';
import notificationsRoutes from './routes/notifications.ts';
import scraperRoutes from './routes/scraper.ts';
import perfRoutes from './routes/perf.ts';
import { ScraperService } from './services/scraper-service.ts';
import { perfMonitor } from './services/perf-monitor.ts';

const app = new OpenAPIHono<HonoEnv>({ defaultHook: openApiHook });
const port = Number(Bun.env.PORT || 3001);
const rawHost = Bun.env.MANVERSE_API_HOST;
const hostname = rawHost && rawHost.trim().length > 0 ? rawHost.trim() : undefined;

app.use('*', async (c, next) => {
  c.set('requestId', randomUUID());
  await next();
});

app.use('*', corsMiddleware);

const isLikelyDynamicSegment = (segment: string) => {
  if (!segment) return false;
  if (/^\d+$/.test(segment)) return true;
  if (/^[0-9a-fA-F-]{16,}$/.test(segment)) return true;
  if (/^[A-Za-z0-9_-]{24,}$/.test(segment)) return true;
  return false;
};

const normalizePerfPath = (rawPath: string) =>
  rawPath
    .split('/')
    .map((segment) => (isLikelyDynamicSegment(segment) ? ':id' : segment))
    .join('/');

app.use('/api/*', async (c, next) => {
  const startedAt = Date.now();
  let thrownError: unknown;
  try {
    await next();
  } catch (error) {
    thrownError = error;
    throw error;
  } finally {
    const statusCode = c.res?.status ?? (thrownError ? 500 : 200);
    const ok = !thrownError && statusCode < 500;
    const message = thrownError instanceof Error ? thrownError.message : undefined;
    perfMonitor.record({
      category: 'http',
      name: 'http.request',
      method: c.req.method,
      path: normalizePerfPath(c.req.path),
      requestId: c.get('requestId'),
      statusCode,
      ok,
      durationMs: Date.now() - startedAt,
      message,
    });
  }
});

const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  tags: ['health'],
  responses: {
    200: {
      description: 'Service status',
      content: {
        'application/json': {
          schema: createApiSuccessSchema(
            z.object({
              status: z.string(),
            }),
          ),
        },
      },
    },
  },
});

app.openapi(healthRoute, (c) => jsonSuccess(c, { status: 'ok' }));

app.get(
  '/api/docs',
  Scalar({
    pageTitle: 'ManVerse API',
    theme: 'deepSpace',
    url: '/api/openapi.json',
  }),
);

app.doc(
  '/api/openapi.json',
  {
    openapi: '3.0.0',
    info: {
      title: 'ManVerse API',
      version: '2.0.3',
    },
    servers: [
      {
        url: `http://localhost:${port}`,
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  } as unknown as Parameters<typeof app.doc>[1],
);

app.route('/api/auth', authRoutes);
app.route('/api/manga', mangaRoutes);
app.route('/api/library', libraryRoutes);
app.route('/api/chapters', chaptersRoutes);
app.route('/api/downloads', downloadsRoutes);
app.route('/api/sync', syncRoutes);
app.route('/api/anilist', anilistRoutes);
app.route('/api/notifications', notificationsRoutes);
app.route('/api/scraper', scraperRoutes);
app.route('/api/perf', perfRoutes);

app.onError(handleError);

const server = {
  port,
  hostname,
  fetch: app.fetch,
};

const displayHost =
  hostname && hostname !== '0.0.0.0' && hostname !== '::' ? hostname : 'localhost';
console.log(`ManVerse API listening on http://${displayHost}:${port}`);

const shutdown = async (reason: string) => {
  try {
    await ScraperService.shutdown();
  } catch (error) {
    console.warn(`Failed to shutdown scraper service after ${reason}`, error);
  }
};

if (typeof process !== 'undefined') {
  process.on('SIGINT', async () => {
    await shutdown('SIGINT');
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await shutdown('SIGTERM');
    process.exit(0);
  });
  process.on('beforeExit', () => {
    void shutdown('beforeExit');
  });
}

export { app };
export default server;
