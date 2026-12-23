import { useId } from 'react';

import { Switch } from '@/components/ui/switch';

import { SettingsRow } from './settings-section';

export function SwitchRow({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <SettingsRow label={label} detail={detail} htmlFor={id}>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </SettingsRow>
  );
}
