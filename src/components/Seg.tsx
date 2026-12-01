'use client';

export type SegOption<T extends string> = { value: T; label: string };

/** A labelled segmented control: one pressed button per group. */
export function Seg<T extends string>({ id, label, options, value, onChange }: {
  id: string; label: string; options: SegOption<T>[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div className="field">
      <span id={id}>{label}</span>
      <div className="seg quiet" role="group" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}
