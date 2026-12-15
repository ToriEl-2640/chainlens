export type UpstreamCode = 'rate_limited' | 'forbidden' | 'not_found' | 'unavailable' | 'invalid_response';

export class UpstreamError extends Error {
  constructor(
    public readonly code: UpstreamCode,
    public readonly retryAfterSec?: number,
  ) {
    super(code);
    this.name = 'UpstreamError';
  }
}

export const PUBLIC_MESSAGE: Record<UpstreamCode, string> = {
  rate_limited: 'CoinGecko is limiting requests right now. Please try again shortly.',
  forbidden: 'This data is not available with the current CoinGecko access level.',
  not_found: 'CoinGecko has no data for that request.',
  unavailable: 'CoinGecko could not be reached. Please try again later.',
  invalid_response: 'CoinGecko returned data in an unexpected format, so it was not used.',
};

export const HTTP_STATUS: Record<UpstreamCode, number> = {
  rate_limited: 429,
  forbidden: 403,
  not_found: 404,
  unavailable: 502,
  invalid_response: 502,
};
