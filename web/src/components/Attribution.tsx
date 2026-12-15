// Wording follows CoinGecko's attribution guide: https://brand.coingecko.com/resources/attribution-guide
export type AttributionSource = 'market' | 'onchain';

export function Attribution({ retrievedAt, source = 'market' }: { retrievedAt?: string; source?: AttributionSource }) {
  return (
    <p className="text-xs text-muted">
      {source === 'market' ? (
        <>Data provided by <ExternalLink href="https://www.coingecko.com/?utm_source=chainlens&utm_medium=referral">CoinGecko</ExternalLink></>
      ) : (
        <>On-chain data provided by <ExternalLink href="https://www.geckoterminal.com/?utm_source=chainlens&utm_medium=referral">GeckoTerminal</ExternalLink></>
      )}
      {retrievedAt ? <> · retrieved {new Date(retrievedAt).toLocaleString()}</> : null}
    </p>
  );
}

/** One-line credit for pages that show both kinds of data. */
export function AttributionLine() {
  return (
    <p className="text-xs text-muted">
      Data provided by <ExternalLink href="https://www.coingecko.com/?utm_source=chainlens&utm_medium=referral">CoinGecko</ExternalLink>. On-chain data provided by{' '}
      <ExternalLink href="https://www.geckoterminal.com/?utm_source=chainlens&utm_medium=referral">GeckoTerminal</ExternalLink>.
    </p>
  );
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="underline" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
