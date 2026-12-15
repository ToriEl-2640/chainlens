import { z } from 'zod';

// Tolerant schemas: only fields we use, most nullable. Shapes checked against live responses.
const numLike = z.union([z.number(), z.string()]).nullable().optional();

export const marketsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    symbol: z.string(),
    current_price: z.number().nullable(),
    market_cap: z.number().nullable(),
    total_volume: z.number().nullable(),
    price_change_percentage_24h: z.number().nullable().optional(),
    last_updated: z.string().nullable().optional(),
  }),
);

const series = z.array(z.tuple([z.number(), z.number().nullable()]));
export const marketChartSchema = z.object({
  prices: series,
  market_caps: series,
  total_volumes: series,
});

const h24 = z.object({ h24: numLike }).partial().nullable().optional();
const tx24 = z
  .object({ h24: z.object({ buys: z.number().nullable().optional(), sells: z.number().nullable().optional(), unique_traders: z.number().nullable().optional() }).partial().nullable().optional() })
  .partial()
  .nullable()
  .optional();

export const poolsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z.object({
        address: z.string(),
        name: z.string(),
        pool_created_at: z.string().nullable().optional(),
        reserve_in_usd: numLike,
        fdv_usd: numLike,
        volume_usd: h24,
        transactions: tx24,
        price_change_percentage: h24,
      }),
      relationships: z
        .object({ dex: z.object({ data: z.object({ id: z.string() }).nullable() }).partial().optional() })
        .partial()
        .optional(),
    }),
  ),
});

export const ohlcvSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])),
    }),
  }),
});

export const tokenSchema = z.object({
  data: z.object({
    attributes: z.object({
      address: z.string(),
      name: z.string(),
      symbol: z.string(),
      price_usd: numLike,
      fdv_usd: numLike,
      market_cap_usd: numLike,
      total_reserve_in_usd: numLike,
      volume_usd: h24,
    }),
  }),
});
