import { describe, expect, it, test } from 'vitest';

import type { Market } from './prices/priceFeed';

import {
  ASSETS,
  DEFAULT_PRICE_ROWS,
  normalizePriceRows,
} from './prices/assets';
import { formatPrice, priceOf } from './prices/priceFeed';
import { describeWeather, formatTemperature } from './weatherFeed';

const market: Market = {
  coins: {
    BTC: { price: 100_000, change: 10 },
    USDT: { price: 1, change: null },
  },
  currencies: {
    EUR: { price: 1.2, change: 1 },
    AED: { price: 0.25, change: 0 },
    XAU: { price: 3900, change: 4 },
  },
  metals: { XAU: { price: 4000, change: null } },
  tether: { price: 100_000, change: 2 },
  cash: { dollar: 98_000, goldGram: 9_800_000, goldCoin: null },
};

describe('prices', () => {
  it('crosses currencies through the dollar', () => {
    const row = priceOf({ asset: 'EUR', quote: 'AED' }, market);

    expect(row?.price).toBeCloseTo(4.8);
    expect(row?.change).toBeCloseTo(1);
  });

  it('uses Tether for coins and cash for currencies in Toman', () => {
    const coin = priceOf({ asset: 'BTC', quote: 'TOMAN' }, market);

    expect(coin?.price).toBeCloseTo(1e10);
    // Coin +10 % and Tether +2 %.
    expect(coin?.change).toBeCloseTo(12.2);
    expect(priceOf({ asset: 'USD', quote: 'TOMAN' }, market)).toEqual({
      price: 98_000,
      change: null,
    });
    expect(priceOf({ asset: 'USDT', quote: 'TOMAN' }, market)).toEqual(
      market.tether,
    );
  });

  it('prices Iranian gold, also without the cash market', () => {
    const row = { asset: 'GOLD18', quote: 'TOMAN' };

    expect(priceOf(row, market)?.price).toBeCloseTo(9_800_000);

    const offline = priceOf(row, { ...market, cash: null });

    expect(offline?.price).toBeCloseTo((4000 / 31.1034768) * 0.75 * 100_000);
    expect(
      priceOf({ asset: 'EMAMI', quote: 'TOMAN' }, { ...market, cash: null }),
    ).toBeNull();
  });

  it('compares live gold with the day before', () => {
    const gold = priceOf({ asset: 'XAU', quote: 'USD' }, market);

    expect(gold?.price).toBe(4000);
    expect(gold?.change).toBeCloseTo((4000 / 3750 - 1) * 100);
  });

  it('has no price without data', () => {
    expect(priceOf({ asset: 'ETH', quote: 'USD' }, market)).toBeNull();
  });

  it('never shows a small price as zero', () => {
    expect(formatPrice(0.00000382)).toBe('0.00000382');
    expect(formatPrice(3.6725)).toBe('3.673');
    expect(formatPrice(1234.5)).toBe('1,234.50');
    expect(formatPrice(87_123.4)).toBe('87,123');
  });

  it('replaces the untouched old list and keeps an edited one', () => {
    const old = 'USDT BTC ETH BNB SOL XRP USDC DOGE ADA TRX TON'
      .split(' ')
      .map((symbol) => ({ symbol, quote: 'usd' }));

    expect(normalizePriceRows(undefined, old)).toEqual(DEFAULT_PRICE_ROWS);
    expect(normalizePriceRows(undefined, old.slice(1, 3))).toEqual([
      { asset: 'BTC', quote: 'USD' },
      { asset: 'ETH', quote: 'USD' },
    ]);
    expect(normalizePriceRows([], old)).toEqual([]);
  });

  it('has no asset twice', () => {
    expect(new Set(ASSETS.map(({ code }) => code)).size).toBe(ASSETS.length);
  });
});

test('describes the weather', () => {
  expect(describeWeather(71)).toEqual({ sky: 'snow', condition: 'Light snow' });
  expect(describeWeather(1234).sky).toBe('overcast');
  expect(formatTemperature(-0.4, 'c')).toBe('0°');
  expect(formatTemperature(20, 'f')).toBe('68°');
});
