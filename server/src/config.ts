import { z } from 'zod';

const envSchema = z.object({
  COINGECKO_API_KEY: z.string().trim().optional(),
  COINGECKO_PLAN: z.enum(['demo', 'pro']).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export type Mode = 'keyless' | 'demo' | 'pro';

export interface AppConfig {
  apiKey: string | null;
  mode: Mode;
  port: number;
  /** CoinGecko market data base URL. */
  baseUrl: string;
  authHeader: 'x-cg-demo-api-key' | 'x-cg-pro-api-key' | null;
  /** Builds the on-chain URL for a path such as `networks/solana/pools`. */
  onchainUrl: (path: string) => string;
  /** Minimum gap between upstream calls to the same host. */
  minIntervalMs: number;
  /** Cache lifetime multiplier: keyless quotas are tiny, so cache longer. */
  ttlScale: number;
}

// Sources:
//  - Pro: https://docs.coingecko.com/reference/authentication.md
//  - Demo: https://docs.coingecko.com/demo/reference/authentication
//  - Keyless: https://docs.coingecko.com/docs/keyless-public-api (on-chain uses api.geckoterminal.com/api/v2)
const KEYLESS_ONCHAIN = 'https://api.geckoterminal.com/api/v2';

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = envSchema.parse(env);
  const apiKey = parsed.COINGECKO_API_KEY ? parsed.COINGECKO_API_KEY : null;
  const mode: Mode = apiKey ? (parsed.COINGECKO_PLAN ?? 'demo') : 'keyless';

  if (mode === 'keyless') {
    return {
      apiKey: null,
      mode,
      port: parsed.PORT,
      baseUrl: 'https://api.coingecko.com/api/v3',
      authHeader: null,
      onchainUrl: (p) => `${KEYLESS_ONCHAIN}/${p}`,
      minIntervalMs: 12_500,
      ttlScale: 5,
    };
  }
  const baseUrl = mode === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
  return {
    apiKey,
    mode,
    port: parsed.PORT,
    baseUrl,
    authHeader: mode === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key',
    onchainUrl: (p) => `${baseUrl}/onchain/${p}`,
    minIntervalMs: mode === 'pro' ? 150 : 700,
    ttlScale: 1,
  };
}
