import './src/loadEnv.ts';
import express from 'express';
import compression from 'compression';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { getPocketBaseUrl } from './src/db/pocketbase.ts';
import { startProctoringCleanupScheduler } from './src/services/b2Storage.ts';
import {
  dbMarkProctoringVideosExpired,
  ensureSeeded,
} from './src/db/schoolStore.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_PARENT_PASSWORD,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
} from './src/db/seedCredentials.ts';
import {
  createRateLimiter,
  getMindAiRemainingForUser,
  isOriginAllowed,
  isProd,
  parseAllowedOrigins,
  PORT,
  type ServerRateLimiters,
} from './server/helpers.ts';
import { createProctoringHub, registerProctoringRoutes } from './server/proctoring.ts';
import { registerPublicAndAuthRoutes } from './server/routes/publicAndAuth.ts';
import { registerAcademicRoutes } from './server/routes/academics.ts';
import { registerAdminRoutes } from './server/routes/admin.ts';
import { registerQuizRoutes } from './server/routes/quizzes.ts';
import { registerOperationsAndFileRoutes } from './server/routes/operationsAndFiles.ts';
import { registerCommunityRoutes } from './server/routes/community.ts';
import { registerMindAiRoutes } from './server/routes/mindAi.ts';
import { attachWebSocketServer } from './server/ws.ts';

export { getMindAiRemainingForUser };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createConfiguredApp() {
  await ensureSeeded();
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Production HTTPS redirect (preserves /api/health probe)
  app.use((req, res, next) => {
    if (
      isProd &&
      req.path !== '/api/health' &&
      req.headers['x-forwarded-proto'] === 'http' &&
      req.headers.host
    ) {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }
    next();
  });

  // Security headers (NO X-Frame-Options to preserve AI Studio iframe embedding)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), display-capture=(self), geolocation=()'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    const scriptEval = !isProd ? " 'unsafe-eval'" : '';
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'self' 'unsafe-inline'${scriptEval}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' blob: https:; connect-src 'self' https: wss: ws:; worker-src 'self'; manifest-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://huggingface.co https://*.hf.space;`
    );
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Strict CORS origin validation (never wildcard * on authenticated routes)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (
        !isOriginAllowed(
          origin,
          req.headers.host,
          allowedOrigins,
          req.headers['x-forwarded-host']
        )
      ) {
        if (req.path.startsWith('/api')) {
          console.warn(
            `[CORS BLOCKED] method=${req.method} path=${req.path} origin=${origin} host=${req.headers.host || ''} forwardedHost=${String(req.headers['x-forwarded-host'] || '')}`
          );
          res.status(403).json({
            error: 'Sorğu mənbəyi (Origin) təhlükəsizlik siyasəti tərəfindən qəbul edilmədi.',
            code: 'ORIGIN_NOT_ALLOWED',
          });
          return;
        }
      } else {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type,Authorization,X-File-Name,X-File-Mime,X-File-Scope'
        );
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Proxy PocketBase Admin UI (/_/) and API (/api/pb/) before JSON body parsing
  const pocketBaseTarget = getPocketBaseUrl();
  const handlePbProxyError = (
    _err: Error,
    _req: http.IncomingMessage,
    res: http.ServerResponse | import('net').Socket
  ) => {
    if ('writeHead' in res && !res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: 'PocketBase serveri (127.0.0.1:8090) hazırda əlçatan deyil.',
        })
      );
    }
  };

  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: [
        '/_',
        '/api/collections/_superusers',
        '/api/collections',
        '/api/admins',
        '/api/settings',
        '/api/logs',
        '/api/backups',
        '/api/realtime',
      ],
      on: { error: handlePbProxyError },
    })
  );

  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: '/api/pb',
      pathRewrite: { '^/api/pb': '/api' },
      on: { error: handlePbProxyError },
    })
  );

  app.use(
    compression({
      level: 3,
      threshold: 1024,
      filter: (req, res) => {
        if (
          req.headers.range ||
          req.path.startsWith('/api/school/files/') ||
          req.path.startsWith('/api/public/files/')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
  app.use(express.json({ limit: '10mb' }));

  const loginRateLimiter = createRateLimiter(20, 5 * 60 * 1000);
  const demoRateLimiter = createRateLimiter(30, 5 * 60 * 1000);
  const pinRateLimiter = createRateLimiter(25, 5 * 60 * 1000);
  const aiRateLimiter = createRateLimiter(35, 5 * 60 * 1000);
  const feedbackRateLimiter = createRateLimiter(10, 10 * 60 * 1000);

  const limiters: ServerRateLimiters = {
    loginRateLimiter,
    demoRateLimiter,
    pinRateLimiter,
    aiRateLimiter,
    feedbackRateLimiter,
  };

  registerPublicAndAuthRoutes(app, limiters);
  registerAcademicRoutes(app);
  registerAdminRoutes(app);
  registerQuizRoutes(app, limiters);
  registerOperationsAndFileRoutes(app);
  registerCommunityRoutes(app, limiters);
  registerMindAiRoutes(app, limiters);

  const proctoringHub = createProctoringHub();
  registerProctoringRoutes(app, proctoringHub);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = fs.existsSync(path.join(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(process.cwd(), 'dist');
    const manifestPath = path.join(distDir, 'manifest.json');
    const swPath = path.join(distDir, 'sw.js');

    app.get('/manifest.json', (_req, res) => {
      if (!fs.existsSync(manifestPath)) {
        res.status(404).json({ error: 'manifest.json not found' });
        return;
      }
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(manifestPath);
    });

    app.get('/sw.js', (_req, res) => {
      if (!fs.existsSync(swPath)) {
        res.status(404).type('application/javascript').send('// sw.js not found');
        return;
      }
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(swPath);
    });

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        etag: true,
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        etag: true,
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachWebSocketServer(server, allowedOrigins, proctoringHub);

  return { app, server };
}

async function startServer() {
  const { server } = await createConfiguredApp();
  startProctoringCleanupScheduler(async (deletedKeys, deletedAtIso) => {
    const count = await dbMarkProctoringVideosExpired(deletedKeys, deletedAtIso);
    console.info(`[B2 CLEANUP] PocketBase qeydlərində ${count} imtahan videosu müddəti bitmiş kimi işarələndi.`);
  });
  server.listen(PORT, '0.0.0.0', () => {
    console.info(`147 THFL Server running on http://0.0.0.0:${PORT}`);
    const defaultHints: string[] = [];
    if (!process.env['SEED_ADMIN_PASSWORD']?.trim()) {
      defaultHints.push(`  - Direktor: ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
    }
    if (!process.env['SEED_TEACHER_PASSWORD']?.trim()) {
      defaultHints.push(`  - Müəllim: teacher@147thfl.edu.az / ${DEFAULT_TEACHER_PASSWORD}`);
    }
    if (!process.env['SEED_STUDENT_PASSWORD']?.trim()) {
      defaultHints.push(`  - Şagird: student@147thfl.edu.az / ${DEFAULT_STUDENT_PASSWORD}`);
    }
    if (!process.env['SEED_PARENT_PASSWORD']?.trim()) {
      defaultHints.push(`  - Valideyn: parent@147thfl.edu.az / ${DEFAULT_PARENT_PASSWORD}`);
    }
    if (defaultHints.length > 0) {
      console.info(
        `[SEED INFO] Mühit dəyişəni təyin olunmamış defolt test hesabları (deploydan əvvəl SEED_*_PASSWORD təyin edin):\n${defaultHints.join('\n')}`
      );
    }
  });
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainEntry) {
  startServer();
}
