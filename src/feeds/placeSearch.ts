import { fetchJson } from '@/lib/utils';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface FoundPlace extends Coordinates {
  name: string;
  /** Region and country, to tell cities with the same name apart. */
  detail: string;
  timeZone: string;
}

interface Geocode {
  results?: {
    name: string;
    latitude: number;
    longitude: number;
    timezone?: string;
    admin1?: string;
    country?: string;
  }[];
}

/** Cities by name, in any language, from Open-Meteo. */
export async function searchPlaces(query: string): Promise<FoundPlace[]> {
  const { results = [] } = await fetchJson<Geocode>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=8&language=en&format=json`,
  );
  return results.map((place) => ({
    name: place.name,
    latitude: place.latitude,
    longitude: place.longitude,
    timeZone: place.timezone ?? 'UTC',
    detail: [place.admin1, place.country]
      .filter((part) => part && part !== place.name)
      .join(', '),
  }));
}
