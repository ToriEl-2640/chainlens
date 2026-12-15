export function Attribution({ retrievedAt }: { retrievedAt?: string }) {
  return (
    <p className="text-xs text-muted">
      <a className="underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
        Data provided by CoinGecko API
      </a>
      {retrievedAt ? <> · retrieved {new Date(retrievedAt).toLocaleString()}</> : null}
    </p>
  );
}
