import type { LucideIcon } from 'lucide-react';

import { getVersion } from '@tauri-apps/api/app';
import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { openUrl } from '@tauri-apps/plugin-opener';
import { Info, Palette, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { ArrangeSide } from '@/core/types';
import type { WidgetMeta } from '@/core/widgetCatalog';

import { ChoiceRow } from '@/components/settings/choice-row';
import { NumberRow } from '@/components/settings/number-row';
import {
  SettingsRow,
  SettingsSection,
} from '@/components/settings/settings-section';
import { SwitchRow } from '@/components/settings/switch-row';
import { UpdateSection } from '@/components/settings/update-section';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { arrangeWidgets, quitApp } from '@/core/actions';
import { OPEN_SETTINGS_EVENT, SETTINGS_LABEL } from '@/core/constants';
import {
  patchWidget,
  patchWorkspace,
  resetSettings,
} from '@/core/settingsStore';
import { WIDGET_CATALOG } from '@/core/widgetCatalog';
import { useSettings } from '@/hooks/use-stores';
import { cn } from '@/lib/utils';
import { WIDGET_ICONS } from '@/shell/widget-icons';
import { WindowFrame } from '@/shell/window-frame';

import { AppearancePage } from './appearance-page';
import { WIDGET_PAGES } from './widget-pages';

const SIDES: Record<ArrangeSide, string> = { left: 'Left', right: 'Right' };

function GeneralPage() {
  const { workspace } = useSettings();

  return (
    <>
      <SettingsSection title="Widgets on the desktop">
        <SwitchRow
          label="Arrange widgets automatically"
          detail="In columns along the left and right edge of the main screen."
          checked={workspace.autoArrange}
          onChange={(autoArrange) => void patchWorkspace({ autoArrange })}
        />
        <NumberRow
          label="Distance from the screen edge"
          unit="pixels"
          min={0}
          max={80}
          value={workspace.edgeGap}
          onValueChange={(edgeGap) => void patchWorkspace({ edgeGap })}
        />
        <NumberRow
          label="Distance between widgets"
          unit="pixels"
          min={0}
          max={48}
          value={workspace.widgetGap}
          onValueChange={(widgetGap) => void patchWorkspace({ widgetGap })}
        />
        <SwitchRow
          label="Lock widgets in place"
          detail="Unlock to drag a widget by its title."
          checked={workspace.locked}
          onChange={(locked) => void patchWorkspace({ locked })}
        />
        <SwitchRow
          label="Keep widgets on top"
          detail="Show them above other windows."
          checked={workspace.keepOnTop}
          onChange={(keepOnTop) => void patchWorkspace({ keepOnTop })}
        />
        <SettingsRow
          label="Arrange once"
          detail="Puts widgets you moved back into columns."
        >
          <Button variant="outline" size="sm" onClick={arrangeWidgets}>
            Arrange now
          </Button>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="App">
        <SwitchRow
          label="Open Arc when you sign in"
          checked={workspace.startWithWindows}
          onChange={(startWithWindows) =>
            void patchWorkspace({ startWithWindows })
          }
        />
        <SettingsRow
          label="Reset settings"
          detail="Notes and tasks are not touched."
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                Reset…
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Reset settings?</DialogTitle>
                <DialogDescription>
                  Appearance, layout, prices, cities and all other settings go
                  back to how they were on the first day. Your notes and tasks
                  stay.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button onClick={() => void resetSettings()}>
                    Reset settings
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </SettingsRow>
        <SettingsRow label="Quit Arc" detail="Closes all widgets.">
          <Button variant="outline" size="sm" onClick={quitApp}>
            Quit
          </Button>
        </SettingsRow>
      </SettingsSection>
    </>
  );
}

function WidgetPage({ widget: { id, title } }: { widget: WidgetMeta }) {
  const { workspace } = useSettings();
  const { visible, side } = workspace.widgets[id];
  const Page = WIDGET_PAGES[id];

  return (
    <>
      <SettingsSection>
        <SwitchRow
          label={`Show ${title}`}
          checked={visible}
          onChange={(next) => void patchWidget(id, { visible: next })}
        />
        {workspace.autoArrange ? (
          <ChoiceRow
            label="Side of the screen"
            value={side}
            options={SIDES}
            onChange={(next) => void patchWidget(id, { side: next })}
          />
        ) : null}
      </SettingsSection>
      {Page ? <Page /> : null}
    </>
  );
}

const LINKS = [
  { label: 'Source code', url: 'https://github.com/ahuryx/arc' },
  { label: 'Ahuryx', url: 'https://ahuryx.com' },
  // Its licence asks for a link.
  { label: 'Weather by Open-Meteo', url: 'https://open-meteo.com' },
];

function AboutPage() {
  const [version, setVersion] = useState('');

  useEffect(() => {
    getVersion().then(setVersion, () => setVersion('unknown'));
  }, []);

  return (
    <>
      <div className="flex items-center gap-4">
        <img src="/logo.png" alt="" className="size-16" />
        <div>
          <p className="text-[13px] font-medium">Version {version}</p>
          <p className="max-w-[46ch] text-[12.5px] text-muted-foreground">
            Desktop widgets for time, weather, prices, notes and tasks. Made by
            the Ahuryx team. This is a beta, so expect rough edges.
          </p>
        </div>
      </div>
      <UpdateSection />
      <div className="flex gap-2">
        {LINKS.map(({ label, url }) => (
          <Button
            key={url}
            variant="outline"
            size="sm"
            onClick={() => void openUrl(url)}
          >
            {label}
          </Button>
        ))}
      </div>
    </>
  );
}

const PAGES = {
  general: { title: 'General', icon: SlidersHorizontal, Page: GeneralPage },
  appearance: { title: 'Appearance', icon: Palette, Page: AppearancePage },
  about: { title: 'About', icon: Info, Page: AboutPage },
};

function NavItem({
  title,
  icon: Icon,
  current,
  onClick,
}: {
  title: string;
  icon: LucideIcon;
  current: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      onClick={onClick}
      className={cn(
        'flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2.5 text-start text-[13px] hover:bg-muted',
        current && 'bg-accent font-medium hover:bg-accent',
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          'size-3.5 shrink-0',
          current ? 'text-brand' : 'text-muted-foreground',
        )}
      />
      <span className="truncate">{title}</span>
    </button>
  );
}

function initialTab(): string {
  return new URLSearchParams(window.location.search).get('tab') ?? 'general';
}

export default function SettingsApp() {
  const { widgets } = useSettings().workspace;
  const [tab, setTab] = useState(initialTab);
  const widget = WIDGET_CATALOG.find(({ id }) => id === tab);
  const { title, Page } = PAGES[tab as keyof typeof PAGES] ?? PAGES.general;

  useEffect(() => {
    if (!isTauri()) return;
    const opened = listen<{ tab?: string }>(
      OPEN_SETTINGS_EVENT,
      (event) => {
        if (event.payload.tab) setTab(event.payload.tab);
      },
      { target: SETTINGS_LABEL },
    );
    return () => void opened.then((stop) => stop());
  }, []);

  function navItem(id: keyof typeof PAGES) {
    return (
      <NavItem
        title={PAGES[id].title}
        icon={PAGES[id].icon}
        current={id === tab}
        onClick={() => setTab(id)}
      />
    );
  }

  return (
    <WindowFrame title="Arc settings">
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Settings"
          className="flex w-52 shrink-0 flex-col gap-0.5 overflow-y-auto px-2.5 pb-3"
        >
          <div className="flex">{navItem('general')}</div>
          <div className="flex">{navItem('appearance')}</div>
          <h2 className="px-2.5 pt-3 pb-1 text-[12px] text-muted-foreground">
            Widgets
          </h2>
          {WIDGET_CATALOG.map(({ id, title: name }) => (
            <div key={id} className="flex items-center gap-2 pe-1.5">
              <NavItem
                title={name}
                icon={WIDGET_ICONS[id]}
                current={id === tab}
                onClick={() => setTab(id)}
              />
              <Switch
                aria-label={`Show ${name}`}
                checked={widgets[id].visible}
                onCheckedChange={(visible) => void patchWidget(id, { visible })}
              />
            </div>
          ))}
          <div className="mt-auto flex pt-3">{navItem('about')}</div>
        </nav>
        <main
          key={tab}
          className="flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto rounded-ss-lg border-s border-t bg-popover/70 px-6 pt-4 pb-8"
        >
          <h2 className="text-[20px] font-semibold">
            {widget ? widget.title : title}
          </h2>
          {widget ? <WidgetPage widget={widget} /> : <Page />}
        </main>
      </div>
    </WindowFrame>
  );
}
