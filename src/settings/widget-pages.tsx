import type { ReactNode } from 'react';

import { Plus } from 'lucide-react';

import type { PriceRow, WidgetId } from '@/core/types';
import type { FoundPlace } from '@/feeds/placeSearch';

import { SearchPicker } from '@/components/search-picker';
import { ChoiceRow } from '@/components/settings/choice-row';
import { NumberRow } from '@/components/settings/number-row';
import {
  SettingsRow,
  SettingsSection,
} from '@/components/settings/settings-section';
import { SortableList } from '@/components/settings/sortable-list';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { openNotes } from '@/core/actions';
import { patchData, setPriceRows } from '@/core/settingsStore';
import { searchPlaces } from '@/feeds/placeSearch';
import {
  ASSETS,
  findAsset,
  QUOTES,
  rowKey,
  TOMAN,
} from '@/feeds/prices/assets';
import { useSettings } from '@/hooks/use-stores';
import { deviceTimeZone, timeZoneLabel } from '@/lib/dates';
import { filterItems } from '@/lib/utils';

type PlaceItem = FoundPlace & { key: string; label: string };

async function searchPlaceItems(query: string): Promise<PlaceItem[]> {
  if (query.trim().length < 2) return [];
  const places = await searchPlaces(query);
  return places.map((place) => ({
    ...place,
    key: `${place.latitude},${place.longitude}`,
    label: place.name,
  }));
}

const DEVICE_ZONE = { key: '', label: 'Same as this computer' };
const ZONE_ITEMS = [
  DEVICE_ZONE,
  ...Intl.supportedValuesOf('timeZone').map((zone) => ({
    key: zone,
    label: timeZoneLabel(zone),
    detail: zone.split('/')[0],
  })),
];
const searchZones = (query: string) => filterItems(ZONE_ITEMS, query);

function ClockPage() {
  const { timeFormat, timeZone } = useSettings().data.clock;

  return (
    <SettingsSection>
      <ChoiceRow
        label="Time format"
        detail="Also used by World clock."
        value={timeFormat}
        options={{ '12': '12-hour', '24': '24-hour' }}
        onChange={(next) => void patchData({ clock: { timeFormat: next } })}
      />
      <SettingsRow
        label="Time zone"
        detail={`This computer is on ${timeZoneLabel(deviceTimeZone())} time.`}
      >
        <SearchPicker
          trigger={
            <Button variant="outline">
              {timeZone ? timeZoneLabel(timeZone) : DEVICE_ZONE.label}
            </Button>
          }
          placeholder="Search time zones"
          search={searchZones}
          onPick={({ key }) =>
            void patchData({ clock: { timeZone: key || null } })
          }
        />
      </SettingsRow>
    </SettingsSection>
  );
}

function CalendarPage() {
  const { mode } = useSettings().data.calendar;

  return (
    <SettingsSection>
      <ChoiceRow
        label="Calendar"
        detail="The clock shows its date in the same calendar."
        value={mode}
        options={{ gregorian: 'Gregorian', jalali: 'Shamsi', hijri: 'Hijri' }}
        onChange={(next) => void patchData({ calendar: { mode: next } })}
      />
    </SettingsSection>
  );
}

const ASSET_ITEMS = ASSETS.map(({ code, label, name }) => ({
  key: code,
  label,
  detail: name,
}));
const searchAssets = (query: string) => filterItems(ASSET_ITEMS, query);

/** A new row in the currency that similar rows already use. */
function newRow(asset: string, rows: PriceRow[]): PriceRow | undefined {
  const kind = findAsset(asset)?.kind;
  const similar = rows.find((row) => findAsset(row.asset)?.kind === kind);
  const taken = new Set(rows.map(rowKey));
  return [similar?.quote ?? 'USD', 'USD', TOMAN, 'EUR']
    .map((quote) => ({ asset, quote }))
    .find((row) => row.asset !== row.quote && !taken.has(rowKey(row)));
}

function PricesPage() {
  const { rows } = useSettings().data.prices;

  return (
    <SettingsSection description="Currencies, gold and coins, each in the currency you choose. Toman prices of currencies and gold come from Tehran’s cash market, and coins in Toman from Nobitex.">
      <SortableList
        items={rows}
        itemKey={rowKey}
        itemName={(row) => row.asset}
        onChange={(next) => void setPriceRows(next)}
      >
        {(row, index) => (
          <>
            <p className="min-w-0 flex-1 truncate text-[13px]">
              <span className="font-medium">{findAsset(row.asset)?.label}</span>{' '}
              <span className="text-muted-foreground">
                {findAsset(row.asset)?.name}
              </span>
            </p>
            <Select
              value={row.quote}
              onValueChange={(quote) =>
                void setPriceRows(rows.with(index, { ...row, quote }))
              }
            >
              <SelectTrigger
                size="sm"
                className="w-44"
                aria-label={`Show ${row.asset} in`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUOTES.filter(
                  ({ code }) =>
                    code === row.quote ||
                    (code !== row.asset &&
                      !rows.some(
                        (other) =>
                          other.asset === row.asset && other.quote === code,
                      )),
                ).map(({ code, name }) => (
                  <SelectItem key={code} value={code}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </SortableList>
      <div className="pt-3">
        <SearchPicker
          trigger={
            <Button>
              <Plus />
              Add a price
            </Button>
          }
          placeholder="Search currencies, gold, coins"
          search={searchAssets}
          onPick={({ key }) => {
            const row = newRow(key, rows);
            if (row) void setPriceRows([...rows, row]);
          }}
        />
      </div>
    </SettingsSection>
  );
}

function WorldClockPage() {
  const { cities } = useSettings().data.worldClock;

  function save(next: typeof cities): void {
    void patchData({ worldClock: { cities: next } });
  }

  return (
    <SettingsSection>
      <SortableList
        items={cities}
        itemKey={(city) => `${city.name}/${city.timeZone}`}
        itemName={(city) => city.name}
        onChange={save}
      >
        {(city) => (
          <p className="min-w-0 flex-1 truncate text-[13px]">
            <span className="font-medium">{city.name}</span>{' '}
            <span className="text-muted-foreground">
              {timeZoneLabel(city.timeZone)} time
            </span>
          </p>
        )}
      </SortableList>
      <div className="pt-3">
        <SearchPicker
          trigger={
            <Button>
              <Plus />
              Add a city
            </Button>
          }
          placeholder="Search cities"
          search={searchPlaceItems}
          onPick={({ name, timeZone }) => {
            const known = cities.some(
              (city) => city.name === name && city.timeZone === timeZone,
            );
            if (!known) save([...cities, { name, timeZone }]);
          }}
        />
      </div>
    </SettingsSection>
  );
}

function WeatherPage() {
  const { place, units } = useSettings().data.weather;

  return (
    <SettingsSection>
      <SettingsRow label="City">
        <SearchPicker
          trigger={<Button variant="outline">{place.name}</Button>}
          placeholder="Search cities"
          search={searchPlaceItems}
          onPick={({ name, latitude, longitude }) =>
            void patchData({
              weather: { place: { name, latitude, longitude } },
            })
          }
        />
      </SettingsRow>
      <ChoiceRow
        label="Units"
        value={units}
        options={{ c: '°C, km/h', f: '°F, mph' }}
        onChange={(next) => void patchData({ weather: { units: next } })}
      />
    </SettingsSection>
  );
}

const SHORTCUTS: [keys: string, action: string][] = [
  ['# and space', 'Heading (## and ### for smaller ones)'],
  ['- and space', 'List'],
  ['[ ] and space', 'Checklist'],
  ['**text**', 'Bold'],
  ['> and space', 'Quote'],
  ['Ctrl+N', 'New note, in the notes window'],
  ['Ctrl+F', 'Search all notes, in the notes window'],
  ['F11', 'Full screen, in the notes window'],
];

function NotesPage() {
  return (
    <>
      <SettingsSection>
        <SettingsRow
          label="Notes window"
          detail="All notes with search, formatting and a trash."
        >
          <Button onClick={() => openNotes()}>Open notes</Button>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="Shortcuts while writing">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys} className="flex gap-4 py-2 text-[13px]">
            <kbd className="w-28 shrink-0 font-sans font-medium">{keys}</kbd>
            <span className="text-muted-foreground">{action}</span>
          </div>
        ))}
      </SettingsSection>
    </>
  );
}

function PomodoroPage() {
  const { work, short, long } = useSettings().data.pomodoro;

  return (
    <SettingsSection description="After every fourth focus round comes the long break. Arc plays a sound and shows a notification when a phase ends.">
      <NumberRow
        label="Focus"
        unit="minutes"
        min={1}
        max={120}
        value={work}
        onValueChange={(next) => void patchData({ pomodoro: { work: next } })}
      />
      <NumberRow
        label="Short break"
        unit="minutes"
        min={1}
        max={60}
        value={short}
        onValueChange={(next) => void patchData({ pomodoro: { short: next } })}
      />
      <NumberRow
        label="Long break"
        unit="minutes"
        min={1}
        max={60}
        value={long}
        onValueChange={(next) => void patchData({ pomodoro: { long: next } })}
      />
    </SettingsSection>
  );
}

/** Settings of single widgets, below the rows that every widget has. */
export const WIDGET_PAGES: Partial<Record<WidgetId, () => ReactNode>> = {
  clock: ClockPage,
  calendar: CalendarPage,
  prices: PricesPage,
  worldClock: WorldClockPage,
  weather: WeatherPage,
  notes: NotesPage,
  pomodoro: PomodoroPage,
};
