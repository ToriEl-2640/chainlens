/**
 * Networks supported by the data integration. The selector shows only these.
 * The live /onchain/networks check is added with the CoinGecko integration.
 */
export interface NetworkInfo {
  id: string;
  name: string;
  coingeckoCoinId: string;
  geckoTerminalId: string;
}

export const SUPPORTED_NETWORKS: NetworkInfo[] = [
  { id: 'solana', name: 'Solana', coingeckoCoinId: 'solana', geckoTerminalId: 'solana' },
];
