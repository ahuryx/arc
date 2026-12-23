import { useMemo, useState } from 'react';

import type { PriceItem } from '@/feeds/prices/priceFeed';

import { EmptyState } from '@/components/empty-state';
import { TOMAN } from '@/feeds/prices/assets';
import { coinIconUrl } from '@/feeds/prices/icons';
import { createPriceFeed, formatPrice } from '@/feeds/prices/priceFeed';
import { useLiveFeed, useSettings } from '@/hooks/use-stores';
import { formatTime } from '@/lib/dates';
import { cn } from '@/lib/utils';

/** Currency codes start with the code of their country, and EUR with EU. */
const FLAGS = import.meta.glob<string>(
  '/node_modules/circle-flags/flags/{ae,af,am,ar,au,az,bd,bg,bh,br,ca,ch,cl,cn,co,cz,dk,dz,eg,eu,gb,ge,hk,hu,id,il,in,iq,jo,jp,ke,kr,kw,kz,lb,lk,ma,mx,my,ng,no,nz,om,pe,ph,pk,pl,qa,ro,ru,sa,se,sg,sy,th,tj,tm,tn,tr,ua,us,uz,vn,za}.svg',
  { query: '?url', import: 'default', eager: true },
);

function iconUrl({ kind, code }: PriceItem): string | undefined {
  if (kind === 'coin') return coinIconUrl(code);
  return FLAGS[
    `/node_modules/circle-flags/flags/${code.slice(0, 2).toLowerCase()}.svg`
  ];
}

function AssetIcon({ item }: { item: PriceItem }) {
  const [failed, setFailed] = useState(false);
  const url = item.kind === 'metal' ? undefined : iconUrl(item);

  if (url && !failed) {
    return (
      <img
        src={url}
        alt=""
        className="size-7 shrink-0 rounded-full"
        onError={() => setFailed(true)}
      />
    );
  }

  const silver = item.code === 'XAG';
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold',
        item.kind === 'metal' && !silver && 'bg-sun/20 text-sun',
      )}
    >
      {item.kind === 'metal' ? (silver ? 'Ag' : 'Au') : item.code.slice(0, 1)}
    </span>
  );
}

function PriceLine({ item }: { item: PriceItem }) {
  const { price, change, quote } = item;
  const rising = change != null && change >= 0;

  return (
    <li className="flex h-12 items-center gap-3">
      <AssetIcon item={item} />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="truncate text-[13px] font-medium">{item.label}</p>
        <p className="truncate text-[12px] text-muted-foreground">
          {item.name}
        </p>
      </div>
      <div className="flex flex-col items-end gap-0.5 numerals">
        <p className="text-[14px] leading-tight font-semibold">
          {price == null ? 'No price' : formatPrice(price)}
          <span className="ps-1 text-[11px] font-normal text-muted-foreground">
            {quote === TOMAN ? 'Toman' : quote}
          </span>
        </p>
        {change == null ? null : (
          <p
            title="Change in 24 hours"
            className={cn(
              'rounded-full px-1.5 text-[11px]/4 font-medium',
              rising ? 'bg-up/15 text-up' : 'bg-down/15 text-down',
            )}
          >
            {rising ? '+' : '−'}
            {Math.abs(change).toFixed(2)}%
          </p>
        )}
      </div>
    </li>
  );
}

export function PricesWidget() {
  const { prices, clock } = useSettings().data;
  const { rows } = prices;
  // Settings are rebuilt on every change; the feed must only follow the rows.
  const key = JSON.stringify(rows);
  const feed = useMemo(
    () => createPriceFeed(JSON.parse(key) as typeof rows),
    [key],
  );
  const { data, status, error, ts } = useLiveFeed(feed);

  if (rows.length === 0) {
    return (
      <EmptyState settings="prices" action="Add prices">
        Follow currencies, gold and coins.
      </EmptyState>
    );
  }

  if (!data) {
    return (
      <p role="status" className="px-4 pt-2 text-[13px] text-muted-foreground">
        {error ? `No prices yet. ${error}. Trying again.` : 'Loading prices…'}
      </p>
    );
  }

  const time = formatTime(new Date(ts), clock.timeFormat);
  let statusText = `Updated ${time}`;

  if (status === 'error') statusText = `Offline. Prices from ${time}`;
  else if (!data.complete) {
    statusText = 'Some prices are old: a source is offline';
  }

  return (
    <div className="flex h-full flex-col">
      <ul className="min-h-0 flex-1 divide-y overflow-y-auto px-4">
        {data.items.map((item) => (
          <PriceLine key={item.key} item={item} />
        ))}
      </ul>
      <p
        role="status"
        className={cn(
          'h-8 px-4 pt-1.5 text-[12px] text-muted-foreground',
          (status === 'error' || !data.complete) && 'text-down',
        )}
      >
        {statusText}
      </p>
    </div>
  );
}
