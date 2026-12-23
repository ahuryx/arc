import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { SettingsRow } from './settings-section';

/** A row that picks one of a few values. */
export function ChoiceRow<T extends string>({
  label,
  detail,
  value,
  options,
  onChange,
}: {
  label: string;
  detail?: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <SettingsRow label={label} detail={detail}>
      <ToggleGroup
        type="single"
        size="sm"
        aria-label={label}
        value={value}
        onValueChange={(next) => {
          // Empty when the chosen one is clicked again.
          if (next) onChange(next as T);
        }}
      >
        {(Object.keys(options) as T[]).map((option) => (
          <ToggleGroupItem key={option} value={option}>
            {options[option]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </SettingsRow>
  );
}
