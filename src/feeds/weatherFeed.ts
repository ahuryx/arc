import type { LiveFeed } from '@/core/liveFeed';
import type { Place } from '@/core/types';

import { createPollingFeed } from '@/core/liveFeed';
import { fetchJson } from '@/lib/utils';

import type { Coordinates } from './placeSearch';

import { searchPlaces } from './placeSearch';

export type Sky =
  | 'clear'
  | 'cloudy'
  | 'drizzle'
  | 'fog'
  | 'overcast'
  | 'rain'
  | 'sleet'
  | 'snow'
  | 'storm';

export interface WeatherDay {
  date: string;
  weekday: string;
  high: number;
  low: number;
  sky: Sky;
  condition: string;
}

/** Temperatures in °C, wind in km/h. */
export interface WeatherData {
  temperature: number;
  feelsLike: number;
  condition: string;
  sky: Sky;
  isDay: boolean;
  humidity: number;
  wind: number;
  high: number;
  low: number;
  days: WeatherDay[];
}

interface Forecast {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    is_day: 0 | 1;
    relative_humidity_2m: number;
    wind_speed_10m: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
}

/** Every WMO code Open-Meteo can send. */
const WMO: Partial<Record<number, [Sky, string]>> = {
  0: ['clear', 'Clear'],
  1: ['clear', 'Mainly clear'],
  2: ['cloudy', 'Partly cloudy'],
  3: ['overcast', 'Overcast'],
  45: ['fog', 'Fog'],
  48: ['fog', 'Freezing fog'],
  51: ['drizzle', 'Light drizzle'],
  53: ['drizzle', 'Drizzle'],
  55: ['drizzle', 'Heavy drizzle'],
  56: ['sleet', 'Freezing drizzle'],
  57: ['sleet', 'Freezing drizzle'],
  61: ['rain', 'Light rain'],
  63: ['rain', 'Rain'],
  65: ['rain', 'Heavy rain'],
  66: ['sleet', 'Freezing rain'],
  67: ['sleet', 'Freezing rain'],
  71: ['snow', 'Light snow'],
  73: ['snow', 'Snow'],
  75: ['snow', 'Heavy snow'],
  77: ['snow', 'Snow grains'],
  80: ['rain', 'Light showers'],
  81: ['rain', 'Showers'],
  82: ['rain', 'Heavy showers'],
  85: ['snow', 'Snow showers'],
  86: ['snow', 'Heavy snow showers'],
  95: ['storm', 'Thunderstorm'],
  96: ['storm', 'Storm with hail'],
  99: ['storm', 'Storm with hail'],
};

export function describeWeather(code: number): {
  sky: Sky;
  condition: string;
} {
  const [sky, condition] = WMO[code] ?? (['overcast', 'Cloudy'] as const);
  return { sky, condition };
}

const weekday = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  timeZone: 'UTC',
});

async function locate({
  name,
  latitude,
  longitude,
}: Place): Promise<Coordinates> {
  if (latitude != null && longitude != null) return { latitude, longitude };
  const found = (await searchPlaces(name)).at(0);
  if (!found) throw new Error(`City not found: ${name}`);
  return found;
}

async function fetchWeather(place: Place): Promise<WeatherData> {
  const { latitude, longitude } = await locate(place);
  const { current, daily } = await fetchJson<Forecast>(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      '&current=temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto',
  );

  return {
    ...describeWeather(current.weather_code),
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    isDay: current.is_day === 1,
    humidity: Math.round(current.relative_humidity_2m),
    wind: Math.round(current.wind_speed_10m),
    high: daily.temperature_2m_max[0],
    low: daily.temperature_2m_min[0],
    days: daily.time.slice(1).map((date, index) => ({
      ...describeWeather(daily.weather_code[index + 1]),
      date,
      weekday: weekday.format(new Date(date)),
      high: daily.temperature_2m_max[index + 1],
      low: daily.temperature_2m_min[index + 1],
    })),
  };
}

export function createWeatherFeed(place: Place): LiveFeed<WeatherData | null> {
  return createPollingFeed<WeatherData | null>({
    intervalMs: 15 * 60_000,
    initial: null,
    fetch: () => fetchWeather(place),
  });
}

export function formatTemperature(celsius: number, units: 'c' | 'f'): string {
  const degrees = units === 'f' ? celsius * 1.8 + 32 : celsius;
  return `${Math.round(degrees)}°`;
}
