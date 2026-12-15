import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { AppConfig } from './config';
import { CoinGeckoClient } from './coingecko/client';
import { createApiRouter } from './routes';

export type FetchLike = typeof fetch;

export interface StatusPayload {
  configured: boolean;
  mode: 'keyless' | 'demo' | 'pro';
  reachable: boolean | null;
}

export function createApp(config: AppConfig, fetchImpl: FetchLike = fetch, client = new CoinGeckoClient(config, { fetchImpl })) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

  app.get('/api/status', async (_req, res, next) => {
    try {
      const payload: StatusPayload = { configured: config.apiKey !== null, mode: config.mode, reachable: null };
      if (config.apiKey && config.authHeader) {
        try {
          const upstream = await fetchImpl(`${config.baseUrl}/ping`, {
            headers: { [config.authHeader]: config.apiKey },
            signal: AbortSignal.timeout(10_000),
          });
          payload.reachable = upstream.ok;
        } catch {
          payload.reachable = false;
        }
      }
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', createApiRouter(config, client));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Generic error mapper: never leak internals to the browser.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled error', err instanceof Error ? err.name : 'unknown');
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
