import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.config.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { apiRoutes } from './routes/index.routes.js';

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY) app.set('trust proxy', true);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // Branding-Assets dürfen auch extern referenziert werden (absolute URLs in branding.json).
          'img-src': ["'self'", 'data:', 'https:'],
          'style-src': ["'self'", "'unsafe-inline'", 'https:'],
          'font-src': ["'self'", 'data:', 'https:'],
          'upgrade-insecure-requests': null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiRoutes);
  app.use('/api', notFoundHandler);

  // Branding-Assets (Logos, Favicon). SVGs werden in einer Sandbox ausgeliefert.
  app.use(
    '/branding-assets',
    express.static(env.BRANDING_ASSETS_DIR, {
      fallthrough: false,
      maxAge: '5m',
      setHeaders: (res) => {
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // Gebautes Frontend ausliefern (Single-Page-App mit Client-Routing).
  const indexHtml = path.join(env.FRONTEND_DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(env.FRONTEND_DIST_DIR, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  } else if (env.isProduction) {
    console.warn(`⚠️  Kein Frontend-Build gefunden unter ${env.FRONTEND_DIST_DIR}`);
  }

  app.use(errorHandler);
  return app;
}
