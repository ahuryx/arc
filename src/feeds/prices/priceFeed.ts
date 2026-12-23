import type { LiveFeed } from '@/core/liveFeed';
import type { PriceRow } from '@/core/types';

import { createPollingFeed } from '@/core/liveFeed';

import type { CashMarket, Quote, Quotes } from './sources';

import { findAsset, GOLD_COIN, GOLD_GRAM, rowKey, TOMAN } from './assets';
import {
  fetchCashMarket,
  fetchCoins,
  fetchCurrencies,
  fetchMetals,
  fetchTether,
} from './sources';

export interface PriceItem {
  key: string;
  code: string;
  label: string;
  name: string;
  kind: 'coin' | 'currency' | 'metal';
  quote: string;
  price: number | null;
  change: number | null;
}

export interface Market {
  coins: Quotes;
  currencies: Quotes;
  metals: Quotes;
  tether: Quote | null;
  cash: CashMarket | null;
}

const OUNCE_GRAMS = 31.1034768;

/** Percent change of a price whose two sides both moved. */
function combineChange(up: number | null, down: number | null): number | null {
  if (up == null || down == null) return null;
  return ((1 + up / 100) / (1 + down / 100) - 1) * 100;
}

/** Toman for one dollar in cash, or for one USDT when that is unknown. */
function cashDollar({ cash, tether }: Market): number | null {
  return cash?.dollar ?? tether?.price ?? null;
}

/** Iranian gold in USD: the cash price, or a gram worked out from the ounce. */
function iranianGold(code: string, market: Market): Quote | null {
  const { cash, metals } = market;
  const toman = code === GOLD_GRAM ? cash?.goldGram : cash?.goldCoin;
  const dollar = cashDollar(market);

  if (toman != null && dollar != null) {
    return { price: toman / dollar, change: null };
  }

  const ounce = metals.XAU?.price;
  if (code !== GOLD_GRAM || ounce == null) return null;
  return { price: (ounce / OUNCE_GRAMS) * 0.75, change: null };
}

/** Live metal price; the change is against the daily file of the day before. */
function metal(code: string, { metals, currencies }: Market): Quote | null {
  const live = metals[code];
  const daily = currencies[code];
  if (!live) return daily ?? null;
  if (daily?.change == null) return live;
  const before = daily.price / (1 + daily.change / 100);
  return { price: live.price, change: (live.price / before - 1) * 100 };
}

function assetInDollars(code: string, market: Market): Quote | null {
  if (code === 'USD') return { price: 1, change: 0 };
  if (code === GOLD_GRAM || code === GOLD_COIN)
    return iranianGold(code, market);
  const kind = findAsset(code)?.kind;
  if (kind === 'metal') return metal(code, market);
  return market[kind === 'coin' ? 'coins' : 'currencies'][code] ?? null;
}

/** Price of one row from the raw market data. Pure, so it can be tested. */
export function priceOf(row: PriceRow, market: Market): Quote | null {
  const { currencies, tether } = market;

  /** USD value of the currency the price is shown in. */
  function quoteInDollars(): Quote | null {
    if (row.quote === 'USD') return { price: 1, change: 0 };
    if (row.quote !== TOMAN) return currencies[row.quote] ?? null;
    // Coins trade against Tether, everything else against the cash dollar.
    if (findAsset(row.asset)?.kind === 'coin' && tether) {
      const change =
        tether.change == null ? null : combineChange(0, tether.change);
      return { price: 1 / tether.price, change };
    }

    const dollar = cashDollar(market);
    return dollar == null ? null : { price: 1 / dollar, change: null };
  }

  if (row.asset === 'USDT' && row.quote === TOMAN) return tether;
  const asset = assetInDollars(row.asset, market);
  const quote = quoteInDollars();
  if (!asset || !quote) return null;
  return {
    price: asset.price / quote.price,
    change: combineChange(asset.change, quote.change),
  };
}

interface Answer<T> {
  /** The last good one; null = none yet. */
  value: T | null;
  /** Set while the source is failing. */
  error: unknown;
}

/** Keep a source's last answer and ask again only after `ttl`. */
function cached<T, A extends unknown[]>(
  ttl: number,
  fetcher: (...args: A) => Promise<T>,
): (key: string, ...args: A) => Promise<Answer<T>> {
  let answer: Answer<T> = { value: null, error: null };
  let lastKey = '';
  let next = 0;

  return async (key, ...args) => {
    if (key === lastKey && Date.now() < next) return answer;
    lastKey = key;

    try {
      answer = { value: await fetcher(...args), error: null };
      next = Date.now() + ttl;
    } catch (error) {
      answer = { ...answer, error };
      next = Date.now() + Math.min(ttl, 60_000);
    }

    return answer;
  };
}

const NOT_NEEDED: Answer<never> = { value: null, error: null };

const POLL_MS = 15_000;
const MINUTE = 60_000;
const coinsSource = cached(POLL_MS - 1000, fetchCoins);
const currencySource = cached(180 * MINUTE, fetchCurrencies);
const metalSource = cached(MINUTE, fetchMetals);
const tetherSource = cached(30_000, fetchTether);
const cashSource = cached(15 * MINUTE, fetchCashMarket);

export interface PriceBoard {
  items: PriceItem[];
  /** False when some source failed and its last price is shown. */
  complete: boolean;
}

/** Which sources the rows need. */
function neededSources(rows: PriceRow[]) {
  const kinds = rows.map((row) => findAsset(row.asset)?.kind);
  const metals = kinds.includes('metal');
  return {
    metals,
    toman: metals || rows.some((row) => row.quote === TOMAN),
    currencies:
      metals ||
      kinds.includes('currency') ||
      rows.some((row) => row.quote !== TOMAN && row.quote !== 'USD'),
  };
}

async function fetchBoard(rows: PriceRow[]): Promise<PriceBoard> {
  const needed = neededSources(rows);
  const coins = rows
    .flatMap((row) => findAsset(row.asset) ?? [])
    .filter((asset) => asset.kind === 'coin');

  const answers = await Promise.all([
    coins.length > 0
      ? coinsSource(coins.map((coin) => coin.code).join(), coins)
      : NOT_NEEDED,
    needed.currencies ? currencySource('') : NOT_NEEDED,
    needed.metals ? metalSource('') : NOT_NEEDED,
    needed.toman ? tetherSource('') : NOT_NEEDED,
    needed.toman ? cashSource('') : NOT_NEEDED,
  ]);
  const [coinQuotes, currencies, metals, tether, cash] = answers;
  const failure = answers.find(({ error }) => error != null)?.error;
  const market: Market = {
    coins: coinQuotes.value ?? {},
    currencies: currencies.value ?? {},
    metals: metals.value ?? {},
    tether: tether.value,
    cash: cash.value,
  };

  const items = rows.map((row): PriceItem => {
    const asset = findAsset(row.asset);
    const result = priceOf(row, market);
    return {
      key: rowKey(row),
      code: row.asset,
      label: asset?.label ?? row.asset,
      name: asset?.name ?? '',
      kind: asset?.kind ?? 'coin',
      quote: row.quote,
      price: result?.price ?? null,
      change: result?.change ?? null,
    };
  });

  if (failure != null && items.every((item) => item.price == null)) {
    throw failure;
  }

  return { items, complete: failure == null };
}

export function createPriceFeed(rows: PriceRow[]): LiveFeed<PriceBoard | null> {
  return createPollingFeed<PriceBoard | null>({
    intervalMs: POLL_MS,
    initial: null,
    fetch: () => fetchBoard(rows),
  });
}

/** Digits that keep small prices readable: 87,100 / 3.673 / 0.00000382. */
export function formatPrice(price: number): string {
  let digits: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
  if (price < 1) digits = { maximumSignificantDigits: 3 };
  else if (price < 10)
    digits = { minimumFractionDigits: 2, maximumFractionDigits: 3 };
  else if (price < 10_000)
    digits = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return price.toLocaleString('en-US', digits);
}
