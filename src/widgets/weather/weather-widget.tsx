import type { LucideIcon } from 'lucide-react';

import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Moon,
  Sun,
  Wind,
} from 'lucide-react';
import { useMemo } from 'react';

import type { Sky } from '@/feeds/weatherFeed';

import { createWeatherFeed, formatTemperature } from '@/feeds/weatherFeed';
import { useLiveFeed, useSettings } from '@/hooks/use-stores';
import { formatTime } from '@/lib/dates';
import { cn } from '@/lib/utils';

const ICONS: Record<Sky, LucideIcon> = {
  clear: Sun,
  cloudy: CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  sleet: CloudHail,
  snow: CloudSnow,
  storm: CloudLightning,
};

const NIGHT_ICONS: Partial<Record<Sky, LucideIcon>> = {
  clear: Moon,
  cloudy: CloudMoon,
};

const BRIGHT = new Set<Sky>(['clear', 'cloudy', 'storm']);

function SkyIcon({
  sky,
  night = false,
  className,
}: {
  sky: Sky;
  night?: boolean;
  className?: string;
}) {
  const Icon = (night && NIGHT_ICONS[sky]) || ICONS[sky];
  const light = night ? 'text-moon' : 'text-sun';
  return (
    <Icon
      aria-hidden
      strokeWidth={1.6}
      className={cn(
        BRIGHT.has(sky) ? light : 'text-muted-foreground',
        className,
      )}
    />
  );
}

export function WeatherWidget() {
  const { weather, clock } = useSettings().data;
  const { place, units } = weather;
  const { name, latitude, longitude } = place;
  const feed = useMemo(
    () => createWeatherFeed({ name, latitude, longitude }),
    [name, latitude, longitude],
  );
  const { data, error, ts } = useLiveFeed(feed);

  if (!data) {
    return (
      <p role="status" className="px-4 pt-2 text-[13px] text-muted-foreground">
        {error
          ? `No forecast for ${name}. ${error}. Trying again soon.`
          : `Loading the forecast for ${name}…`}
      </p>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[48px] leading-none font-semibold tracking-tighter numerals">
            {formatTemperature(data.temperature, units)}
          </p>
          <p className="mt-1 truncate text-[13px] font-medium">
            {data.condition}, {name}
          </p>
          <p className="text-[12px] text-muted-foreground">
            {error
              ? `Offline. From ${formatTime(new Date(ts), clock.timeFormat)}`
              : `Feels like ${formatTemperature(data.feelsLike, units)}`}
          </p>
        </div>
        <SkyIcon sky={data.sky} night={!data.isDay} className="size-12" />
      </div>
      <p className="flex items-center gap-4 text-[12px] text-muted-foreground">
        <span title="High and low today" className="numerals">
          {formatTemperature(data.high, units)} /{' '}
          {formatTemperature(data.low, units)}
        </span>
        <span title="Humidity" className="flex items-center gap-1 numerals">
          <Droplets className="size-3.5" aria-hidden />
          {data.humidity}%
        </span>
        <span title="Wind" className="flex items-center gap-1 numerals">
          <Wind className="size-3.5" aria-hidden />
          {units === 'f'
            ? `${Math.round(data.wind * 0.6214)} mph`
            : `${data.wind} km/h`}
        </span>
      </p>
      <ul className="grid grid-cols-4 border-t pt-2.5">
        {data.days.map((day) => (
          <li
            key={day.date}
            title={day.condition}
            className="flex flex-col items-center gap-1 text-[12px]"
          >
            <span className="text-muted-foreground">{day.weekday}</span>
            <SkyIcon sky={day.sky} className="size-[18px]" />
            <span className="numerals">
              {formatTemperature(day.high, units)}{' '}
              <span className="text-muted-foreground">
                {formatTemperature(day.low, units)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
