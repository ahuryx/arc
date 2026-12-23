import type { PriceRow } from '@/core/types';

import { isRecord } from '@/lib/utils';

export type AssetKind = 'coin' | 'currency' | 'metal';

export interface Asset {
  code: string;
  /** Short name; the code itself for currencies and coins. */
  label: string;
  name: string;
  kind: AssetKind;
  /** CoinGecko id, for when Binance is blocked or down. */
  gecko?: string;
}

const COINS: [code: string, name: string, gecko: string][] = [
  ['BTC', 'Bitcoin', 'bitcoin'],
  ['ETH', 'Ethereum', 'ethereum'],
  ['USDT', 'Tether', 'tether'],
  ['BNB', 'BNB', 'binancecoin'],
  ['SOL', 'Solana', 'solana'],
  ['XRP', 'XRP', 'ripple'],
  ['USDC', 'USD Coin', 'usd-coin'],
  ['ADA', 'Cardano', 'cardano'],
  ['DOGE', 'Dogecoin', 'dogecoin'],
  ['TRX', 'TRON', 'tron'],
  ['GRAM', 'Gram (Toncoin)', 'the-open-network'],
  ['HYPE', 'Hyperliquid', 'hyperliquid'],
  ['DOT', 'Polkadot', 'polkadot'],
  ['LINK', 'Chainlink', 'chainlink'],
  ['AVAX', 'Avalanche', 'avalanche-2'],
  ['POL', 'Polygon', 'polygon-ecosystem-token'],
  ['SHIB', 'Shiba Inu', 'shiba-inu'],
  ['LTC', 'Litecoin', 'litecoin'],
  ['BCH', 'Bitcoin Cash', 'bitcoin-cash'],
  ['ATOM', 'Cosmos', 'cosmos'],
  ['UNI', 'Uniswap', 'uniswap'],
  ['NEAR', 'NEAR Protocol', 'near'],
  ['APT', 'Aptos', 'aptos'],
  ['ARB', 'Arbitrum', 'arbitrum'],
  ['OP', 'Optimism', 'optimism'],
  ['SUI', 'Sui', 'sui'],
  ['PEPE', 'Pepe', 'pepe'],
  ['FIL', 'Filecoin', 'filecoin'],
  ['ICP', 'Internet Computer', 'internet-computer'],
  ['AAVE', 'Aave', 'aave'],
  ['SKY', 'Sky (Maker)', 'sky'],
  ['ETC', 'Ethereum Classic', 'ethereum-classic'],
  ['XLM', 'Stellar', 'stellar'],
  ['ALGO', 'Algorand', 'algorand'],
  ['VET', 'VeChain', 'vechain'],
  ['HBAR', 'Hedera', 'hedera-hashgraph'],
  ['INJ', 'Injective', 'injective-protocol'],
  ['RENDER', 'Render', 'render-token'],
  ['FET', 'Artificial Superintelligence', 'fetch-ai'],
  ['IMX', 'Immutable', 'immutable-x'],
  ['GRT', 'The Graph', 'the-graph'],
  ['SAND', 'The Sandbox', 'the-sandbox'],
  ['MANA', 'Decentraland', 'decentraland'],
  ['AXS', 'Axie Infinity', 'axie-infinity'],
  ['S', 'Sonic (Fantom)', 'sonic-3'],
  ['EGLD', 'MultiversX', 'elrond-erd-2'],
  ['XTZ', 'Tezos', 'tezos'],
  ['THETA', 'Theta Network', 'theta-token'],
  ['FLOW', 'Flow', 'flow'],
  ['A', 'Vaulta (EOS)', 'vaulta'],
  ['XMR', 'Monero', 'monero'],
  ['ZEC', 'Zcash', 'zcash'],
  ['DASH', 'Dash', 'dash'],
  ['CAKE', 'PancakeSwap', 'pancakeswap-token'],
  ['CRV', 'Curve DAO', 'curve-dao-token'],
  ['LDO', 'Lido DAO', 'lido-dao'],
  ['RUNE', 'THORChain', 'thorchain'],
  ['WLD', 'Worldcoin', 'worldcoin-wld'],
  ['SEI', 'Sei', 'sei-network'],
  ['TIA', 'Celestia', 'celestia'],
  ['WIF', 'dogwifhat', 'dogwifcoin'],
  ['BONK', 'Bonk', 'bonk'],
];

/** Renamed coins in lists saved by older versions. */
const RENAMED: Partial<Record<string, string>> = {
  TON: 'GRAM',
  MATIC: 'POL',
  FTM: 'S',
  EOS: 'A',
  MKR: 'SKY',
};

export const TOMAN = 'TOMAN';
export const GOLD_GRAM = 'GOLD18';
export const GOLD_COIN = 'EMAMI';

const METALS: [code: string, label: string, name: string][] = [
  ['XAU', 'Gold', 'Ounce'],
  ['XAG', 'Silver', 'Ounce'],
  [GOLD_GRAM, 'Gold 18k', 'Gram'],
  [GOLD_COIN, 'Emami coin', 'Iranian gold coin'],
];

const CURRENCY_CODES =
  'USD EUR GBP AED TRY SAR QAR KWD BHD OMR IQD AFN PKR INR RUB AZN AMD GEL KZT UZS TJS TMT CNY JPY KRW HKD SGD MYR THB IDR VND PHP BDT LKR CHF SEK NOK DKK PLN CZK HUF RON BGN UAH ILS JOD LBP SYP EGP MAD DZD TND NGN KES ZAR CAD AUD NZD MXN BRL ARS CLP COP PEN'.split(
    ' ',
  );

const currencyNames = new Intl.DisplayNames('en', { type: 'currency' });

function currencyName(code: string): string {
  // The official name does not fit into a widget.
  return code === 'AED' ? 'UAE Dirham' : (currencyNames.of(code) ?? code);
}

export const ASSETS: Asset[] = [
  ...CURRENCY_CODES.map((code) => ({
    code,
    label: code,
    name: currencyName(code),
    kind: 'currency' as const,
  })),
  ...METALS.map(([code, label, name]) => ({
    code,
    label,
    name,
    kind: 'metal' as const,
  })),
  ...COINS.map(([code, name, gecko]) => ({
    code,
    label: code,
    name,
    kind: 'coin' as const,
    gecko,
  })),
];

const ASSET_BY_CODE = new Map(ASSETS.map((asset) => [asset.code, asset]));

export function findAsset(code: string): Asset | undefined {
  return ASSET_BY_CODE.get(code);
}

/** What a price can be shown in. */
export const QUOTES: { code: string; name: string }[] = [
  { code: 'USD', name: 'US Dollar' },
  { code: TOMAN, name: 'Iranian Toman' },
  ...CURRENCY_CODES.filter((code) => code !== 'USD').map((code) => ({
    code,
    name: currencyName(code),
  })),
];

const QUOTE_CODES = new Set(QUOTES.map((quote) => quote.code));

export const DEFAULT_PRICE_ROWS: PriceRow[] = [
  { asset: 'USD', quote: TOMAN },
  { asset: 'AED', quote: TOMAN },
  { asset: GOLD_GRAM, quote: TOMAN },
  { asset: 'EUR', quote: 'USD' },
  { asset: 'XAU', quote: 'USD' },
  { asset: 'USDT', quote: TOMAN },
  { asset: 'BTC', quote: 'USD' },
  { asset: 'ETH', quote: 'USD' },
];

/** The untouched list of versions before Prices replaced Crypto. */
const OLD_DEFAULT = 'USDT BTC ETH BNB SOL XRP USDC DOGE ADA TRX TON';

export function rowKey(row: PriceRow): string {
  return `${row.asset}/${row.quote}`;
}

function toRows(raw: unknown): PriceRow[] | null {
  if (!Array.isArray(raw)) return null;
  const rows = raw.filter(isRecord).flatMap((item): PriceRow[] => {
    const code = String(item.asset ?? item.symbol).toUpperCase();
    const asset = RENAMED[code] ?? code;
    const quote = String(item.quote).toUpperCase();
    return ASSET_BY_CODE.has(asset) && QUOTE_CODES.has(quote) && asset !== quote
      ? [{ asset, quote }]
      : [];
  });
  return [...new Map(rows.map((row) => [rowKey(row), row])).values()];
}

/** `crypto` is the list of the old Crypto widget, used when there is no new one. */
export function normalizePriceRows(rows: unknown, crypto: unknown): PriceRow[] {
  const saved = toRows(rows);
  if (saved) return saved;

  const old = Array.isArray(crypto) ? crypto.filter(isRecord) : [];
  const untouched = old.map((row) => row.symbol).join(' ') === OLD_DEFAULT;
  return untouched || old.length === 0
    ? DEFAULT_PRICE_ROWS
    : (toRows(crypto) ?? DEFAULT_PRICE_ROWS);
}
