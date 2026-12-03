import express from 'express';
import { createAdminAuthRouter } from './routes/adminAuthRouter';
import { createAiRouter } from './routes/aiRouter';
import { createAudienceAuthRouter } from './routes/audienceAuthRouter';
import { createGoogleProxyRouter } from './routes/googleProxyRouter';
import { createHealthAndSyncRouter } from './routes/healthAndSyncRouter';
import { createMediaRouter } from './routes/mediaRouter';
import { CaptchaStore, createRateLimiters, securityHeadersMiddleware } from './security';
import { createServerStores, type ServerStores } from './store';

export interface CreateAppOptions {
  isDev?: boolean;
  dataDir?: string;
  persistToDisk?: boolean;
}

export function createApp(options: CreateAppOptions = {}): {
  app: express.Express;
  stores: ServerStores;
  captchaStore: CaptchaStore;
} {
  const isDev = options.isDev ?? process.env.NODE_ENV !== 'production';
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const limiters = createRateLimiters(isDev);
  app.use(limiters.globalLimiter);
  app.use('/api/', limiters.apiLimiter);
  app.use(securityHeadersMiddleware);

  const stores = createServerStores({
    dataDir: options.dataDir,
    persistToDisk: options.persistToDisk,
  });
  const captchaStore = new CaptchaStore();

  app.use(createHealthAndSyncRouter(captchaStore));
  app.use(createAudienceAuthRouter(stores.audienceUsers, captchaStore, limiters.audienceLimiter));
  app.use(createAdminAuthRouter(stores.adminUsers, captchaStore, limiters.loginLimiter));
  app.use(createAiRouter(limiters.audienceChatLimiter));
  app.use(createGoogleProxyRouter());
  app.use(createMediaRouter(!isDev));

  return { app, stores, captchaStore };
}
