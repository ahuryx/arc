import type { ReactNode } from 'react';

export function SettingsSection({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1">
      {title ? <h3 className="text-[13px] font-semibold">{title}</h3> : null}
      {description ? (
        <p className="max-w-[60ch] text-[12.5px] text-muted-foreground">
          {description}
        </p>
      ) : null}
      <div className="flex flex-col divide-y">{children}</div>
    </section>
  );
}

export function SettingsRow({
  label,
  detail,
  htmlFor,
  children,
}: {
  label: string;
  detail?: string;
  /** Id of the control, so a click on the label reaches it. */
  htmlFor?: string;
  children: ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <Label htmlFor={htmlFor} className="text-[13px]">
          {label}
        </Label>
        {detail ? (
          <p className="text-[12px] text-muted-foreground">{detail}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}
