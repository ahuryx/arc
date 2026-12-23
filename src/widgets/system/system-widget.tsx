import { invoke } from '@tauri-apps/api/core';
import { ArrowDown, ArrowUp } from 'lucide-react';

import { Ring } from '@/components/ring';
import { createPollingFeed } from '@/core/liveFeed';
import { useLiveFeed } from '@/hooks/use-stores';

interface Usage {
  used: number;
  total: number;
}

/** Mirrors `system_stats` in src-tauri/src/system.rs. */
interface SystemStats {
  /** Percent of all cores. */
  cpu: number;
  memory: Usage;
  disk: Usage | null;
  /** Bytes per second. */
  down: number;
  up: number;
  /** Seconds. */
  uptime: number;
}

const feed = createPollingFeed<SystemStats | null>({
  intervalMs: 2000,
  initial: null,
  fetch: () => invoke<SystemStats>('system_stats'),
});

function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;

  while (value >= 1000 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value.toFixed(unit > 0 && value < 10 ? 1 : 0)} ${units[unit]}`;
}

function formatUptime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} d ${hours % 24} h`;
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

function Gauge({
  label,
  share,
  detail,
}: {
  label: string;
  share: number;
  detail?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1.5" title={detail}>
      <Ring
        value={share}
        size={66}
        stroke={5}
        className={share > 0.9 ? 'text-down' : undefined}
      >
        <p className="text-[16px] font-semibold tracking-tight numerals">
          {Math.round(share * 100)}
          <span className="text-[11px] text-muted-foreground">%</span>
        </p>
      </Ring>
      <p className="text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

function describeUsage({ used, total }: Usage): string {
  return `${formatBytes(used)} of ${formatBytes(total)}`;
}

export function SystemWidget() {
  const { data, error } = useLiveFeed(feed);

  if (!data) {
    return (
      <p role="status" className="px-4 pt-2 text-[13px] text-muted-foreground">
        {error ? `Could not read this computer. ${error}` : 'Measuring…'}
      </p>
    );
  }

  const { cpu, memory, disk, down, up, uptime } = data;

  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3.5">
      <div className="flex">
        <Gauge label="Processor" share={cpu / 100} />
        <Gauge
          label="Memory"
          share={memory.used / memory.total}
          detail={describeUsage(memory)}
        />
        {disk ? (
          <Gauge
            label="Disk"
            share={disk.used / disk.total}
            detail={describeUsage(disk)}
          />
        ) : null}
      </div>
      <div className="flex justify-between text-[12px] text-muted-foreground numerals">
        <span className="flex items-center gap-1" title="Download">
          <ArrowDown className="size-3.5" aria-label="Download" />
          {formatBytes(down)}/s
        </span>
        <span className="flex items-center gap-1" title="Upload">
          <ArrowUp className="size-3.5" aria-label="Upload" />
          {formatBytes(up)}/s
        </span>
        <span title="Time since the computer started">
          On for {formatUptime(uptime)}
        </span>
      </div>
    </div>
  );
}
