import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { logger } from './config/logger';
import { apiLimiter } from './middleware/rateLimit';
import { sanitize } from './middleware/sanitize';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { localPublicDir } from './services/images';
import routes from './routes';

export function createApp() {
  const app = express();

  // Needed so rate limiting and audit logs see the real client IP behind a proxy.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');

  app.use(
    helmet({
      // Public previews are loaded cross-origin by the frontend.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin(origin, cb) {
        // Disallowed origins simply get no CORS headers (browser blocks them); not a server error.
        cb(null, !origin || env.corsOrigins.includes(origin.replace(/\/+$/, '').toLowerCase()));
      },
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(morgan(env.isProd ? 'combined' : 'dev', { stream: { write: (m) => logger.http?.(m.trim()) ?? logger.info(m.trim()) } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitize);

  // Only the PUBLIC (watermarked) previews are served. Private originals live outside this folder.
  app.use(
    '/uploads',
    express.static(localPublicDir, {
      index: false,
      dotfiles: 'deny',
      maxAge: '7d',
      setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=604800'),
    }),
  );

  app.use('/api', apiLimiter, routes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
