import type { Accent, Surface } from '@/core/types';

import { ChoiceRow } from '@/components/settings/choice-row';
import {
  SettingsRow,
  SettingsSection,
} from '@/components/settings/settings-section';
import { IS_LINUX, IS_MAC } from '@/core/constants';
import { ACCENTS, patchWorkspace, SURFACES } from '@/core/settingsStore';
import { useSettings } from '@/hooks/use-stores';
import { cn } from '@/lib/utils';

const SURFACE_TEXT: Record<Surface, { name: string; detail: string }> = {
  solid: { name: 'Solid', detail: 'One plain colour. Easiest to read.' },
  translucent: {
    name: 'Translucent',
    detail: IS_LINUX
      ? 'Your wallpaper shows through a little.'
      : 'Frosted: your wallpaper shows through, blurred.',
  },
  glass: {
    name: 'Liquid Glass',
    detail: 'Clear glass from macOS 26. Frosted on older versions.',
  },
};

/** A stand-in wallpaper, so the three materials can be compared. */
const WALLPAPER =
  'linear-gradient(120deg, #2b2119 0%, #b08652 40%, #ece8e1 62%, #3a4660 100%)';

function SurfaceCard({
  surface,
  checked,
}: {
  surface: Surface;
  checked: boolean;
}) {
  const { name, detail } = SURFACE_TEXT[surface];

  return (
    <label className="group flex flex-1 flex-col gap-1.5">
      <input
        type="radio"
        name="surface"
        className="peer sr-only"
        checked={checked}
        onChange={() => void patchWorkspace({ surface })}
      />
      <span
        aria-hidden
        className="grid h-24 place-items-center rounded-lg ring-brand ring-offset-2 ring-offset-popover peer-checked:ring-2 peer-focus-visible:ring-2 peer-focus-visible:ring-foreground"
        style={{ background: WALLPAPER }}
      >
        <span
          className={cn(
            'grid h-14 w-24 place-items-center rounded-md',
            surface === 'solid' && 'bg-background',
            surface === 'translucent' && 'bg-background/60 backdrop-blur-md',
            surface === 'glass' &&
              'border border-white/50 bg-white/10 backdrop-blur-[2px]',
          )}
        >
          <span className="text-[19px] font-semibold tracking-tight numerals">
            10:24
          </span>
        </span>
      </span>
      <span className="text-[13px] font-medium">{name}</span>
      <span className="text-[12px] text-muted-foreground">{detail}</span>
    </label>
  );
}

const ACCENT_NAMES: Record<Accent, string> = {
  gold: 'Gold',
  mono: 'Black and white',
  blue: 'Blue',
  green: 'Green',
  rose: 'Rose',
};

export function AppearancePage() {
  const { theme, surface, accent } = useSettings().workspace;

  return (
    <>
      <SettingsSection>
        <ChoiceRow
          label="Theme"
          value={theme}
          options={{ system: 'System', light: 'Light', dark: 'Dark' }}
          onChange={(next) => void patchWorkspace({ theme: next })}
        />
        <SettingsRow label="Accent colour">
          <div
            role="radiogroup"
            aria-label="Accent colour"
            className="flex gap-2"
          >
            {ACCENTS.map((option) => (
              <label key={option} title={ACCENT_NAMES[option]}>
                <input
                  type="radio"
                  name="accent"
                  className="peer sr-only"
                  aria-label={ACCENT_NAMES[option]}
                  checked={option === accent}
                  onChange={() => void patchWorkspace({ accent: option })}
                />
                <span
                  aria-hidden
                  className="block size-6 rounded-full ring-foreground/70 ring-offset-2 ring-offset-popover peer-checked:ring-2 peer-focus-visible:ring-2 peer-focus-visible:ring-foreground"
                  style={{ background: `var(--${option})` }}
                />
              </label>
            ))}
          </div>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="Material">
        <div
          role="radiogroup"
          aria-label="Material"
          className="flex gap-4 pt-2"
        >
          {SURFACES.filter((option) => IS_MAC || option !== 'glass').map(
            (option) => (
              <SurfaceCard
                key={option}
                surface={option}
                checked={option === surface}
              />
            ),
          )}
        </div>
      </SettingsSection>
    </>
  );
}
