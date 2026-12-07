"use client";
import { useId, useState, type ReactNode } from "react";

/** On/off setting that applies immediately. For values submitted with a form, use Checkbox. */
export function Switch({ label, description, defaultChecked = false, checked, onChange, disabled }: {
  label: ReactNode; description?: ReactNode; defaultChecked?: boolean; checked?: boolean; onChange?: (next: boolean) => void; disabled?: boolean;
}) {
  const id = useId();
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  return (
    <div className="qs-switch">
      <button id={id} type="button" role="switch" aria-checked={on} disabled={disabled} className="qs-switch__control"
        aria-describedby={description ? `${id}-d` : undefined}
        onClick={() => { const next = !on; setInner(next); onChange?.(next); }}>
        <span className="qs-switch__thumb" aria-hidden="true" />
      </button>
      <label htmlFor={id} className="qs-switch__label">{label}{description ? <span id={`${id}-d`} className="qs-choice__description">{description}</span> : null}</label>
    </div>
  );
}
