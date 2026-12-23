import { useId } from 'react';

import { NumberInput } from '@/components/ui/number-input';

import { SettingsRow } from './settings-section';

export function NumberRow({
  label,
  unit,
  ...input
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onValueChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <SettingsRow label={label} htmlFor={id}>
      <NumberInput id={id} className="w-20" {...input} />
      <span className="w-12 text-[12px] text-muted-foreground">{unit}</span>
    </SettingsRow>
  );
}
