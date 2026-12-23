import { fetchJson, isRecord } from '@/lib/utils';

import type { Asset } from './assets';

/** `change` is the 24-hour change in percent, null when the source has none. */
export interface Quote {
  price: number;
  change: number | null;
}

export type Quotes = Partial<Record<string, Quote>>;

const HOUR = 3_600_000;

function toNumber(value: unknown): number | null {
  const number = Number(value);
  return value != null && Number.isFinite(number) && number > 0 ? number : null;
}

function percent(now: number, before: number | null): number | null {
  return before == null ? null : (now / before - 1) * 100;
}

interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  closeTime: number;
}

/** USD price of coins from Binance's public market-data host. */
async function fetchBinance(codes: string[]): Promise<Quotes> {
  const symbols = encodeURIComponent(
    JSON.stringify(codes.map((code) => `${code}USDT`)),
  );
  const tickers = await fetchJson<BinanceTicker[]>(
    `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbols}`,
  );
  const quotes: Quotes = {};

  for (const ticker of tickers) {
    const price = toNumber(ticker.lastPrice);
    // Delisted pairs still answer, with a frozen last price.
    if (price == null || Date.now() - ticker.closeTime > HOUR) continue;
    quotes[ticker.symbol.slice(0, -4)] = {
      price,
      change: Number(ticker.priceChangePercent),
    };
  }

  return quotes;
}

async function fetchCoinGecko(coins: Asset[]): Promise<Quotes> {
  const ids = coins.map((coin) => coin.gecko).join(',');
  const prices = await fetchJson<
    Partial<Record<string, { usd?: number; usd_24h_change?: number }>>
  >(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`,
  );
  const quotes: Quotes = {};

  for (const coin of coins) {
    const row = prices[coin.gecko ?? ''];
    const price = toNumber(row?.usd);

    if (price != null) {
      quotes[coin.code] = { price, change: row?.usd_24h_change ?? null };
    }
  }

  return quotes;
}

/** CoinGecko answers 429 after a few calls a minute, so ask it rarely. */
const GECKO_TTL = 120_000;
let gecko: { key: string; at: number; quotes: Quotes } | null = null;

export async function fetchCoins(coins: Asset[]): Promise<Quotes> {
  const quotes: Quotes = { USDT: { price: 1, change: null } };
  const wanted = coins.filter((coin) => coin.code !== 'USDT');
  if (wanted.length === 0) return quotes;

  let failure: unknown = null;
  const live = await fetchBinance(wanted.map((coin) => coin.code)).catch(
    (error: unknown) => {
      failure = error;
      return {};
    },
  );
  Object.assign(quotes, live);
  const missing = wanted.filter((coin) => !quotes[coin.code]);

  if (missing.length > 0) {
    const key = missing.map((coin) => coin.code).join();

    if (gecko?.key !== key || Date.now() - gecko.at > GECKO_TTL) {
      const fallback = await fetchCoinGecko(missing).catch(() => null);
      // Remember failures too: asking again at once only extends the block.
      gecko = {
        key,
        at: Date.now(),
        quotes: fallback ?? (gecko?.key === key ? gecko.quotes : {}),
      };
    }

    Object.assign(quotes, gecko.quotes);
  }

  if (failure != null && wanted.every((coin) => !quotes[coin.code])) {
    throw failure;
  }

  return quotes;
}

interface CurrencyFile {
  date: string;
  usd: Partial<Record<string, number>>;
}

async function fetchCurrencyFile(version: string): Promise<CurrencyFile> {
  try {
    return await fetchJson(
      `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${version}/v1/currencies/usd.min.json`,
    );
  } catch {
    return fetchJson(
      `https://${version}.currency-api.pages.dev/v1/currencies/usd.min.json`,
    );
  }
}

/** USD value of one unit of every currency, updated daily. */
export async function fetchCurrencies(): Promise<Quotes> {
  const today = await fetchCurrencyFile('latest');
  const dayBefore = new Date(Date.parse(today.date) - 24 * HOUR)
    .toISOString()
    .slice(0, 10);
  const yesterday = await fetchCurrencyFile(dayBefore).catch(() => null);
  const quotes: Quotes = {};

  for (const [code, perDollar] of Object.entries(today.usd)) {
    const rate = toNumber(perDollar);
    if (rate == null) continue;
    const before = toNumber(yesterday?.usd[code]);
    quotes[code.toUpperCase()] = {
      price: 1 / rate,
      change: percent(1 / rate, before == null ? null : 1 / before),
    };
  }

  return quotes;
}

/** Gold and silver ounce in USD, live. */
export async function fetchMetals(): Promise<Quotes> {
  const [gold, silver] = await Promise.all(
    ['XAU', 'XAG'].map((code) =>
      fetchJson<{ price: number }>(`https://api.gold-api.com/price/${code}`),
    ),
  );
  return {
    XAU: { price: gold.price, change: null },
    XAG: { price: silver.price, change: null },
  };
}

/** Toman for one USDT on Nobitex, live. */
export async function fetchTether(): Promise<Quote> {
  const { stats } = await fetchJson<{
    stats?: Partial<Record<string, { latest?: string; dayChange?: string }>>;
  }>('https://apiv2.nobitex.ir/market/stats?srcCurrency=usdt&dstCurrency=rls');
  const row = stats?.['usdt-rls'];
  const rial = toNumber(row?.latest);
  if (rial == null) throw new Error('Nobitex sent no Tether price');
  const change = Number(row?.dayChange);
  return {
    price: rial / 10,
    change: Number.isFinite(change) ? change : null,
  };
}

/** Tehran's cash market in Toman, a few times a day. */
export interface CashMarket {
  dollar: number | null;
  goldGram: number | null;
  goldCoin: number | null;
}

const CASH_MAX_AGE = 48 * HOUR;

export async function fetchCashMarket(): Promise<CashMarket> {
  const { data } = await fetchJson<{ data: unknown }>(
    'https://raw.githubusercontent.com/hidevs/tabloo/main/data/popular.json',
  );
  const items = Array.isArray(data) ? data.filter(isRecord) : [];

  function price(symbol: string): number | null {
    const item = items.find((entry) => entry.symbol === symbol);
    const age = Date.now() - Date.parse(String(item?.timestamp));
    return age < CASH_MAX_AGE ? toNumber(item?.price) : null;
  }

  return {
    dollar: price('USD_IRR_FREE'),
    goldGram: price('GOLD_18K_IRR'),
    goldCoin: price('COIN_EMAMI_IRR'),
  };
}
