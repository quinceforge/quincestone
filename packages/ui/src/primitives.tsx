import { useId, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes,
  type LabelHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Icon, type IconName } from "./icons/icon";
import { cx } from "./cx";

/* ------------------------------------------------------------------ typography */
type HeadingVariant = "display" | "h1" | "h2" | "h3" | "h4" | /** @deprecated QVS 3 */ "display-xl";
type HeadingTag = "h1" | "h2" | "h3" | "h4" | "p" | "div";
export function Heading({ as = "h2", variant = "h2", className, children, ...props }: HTMLAttributes<HTMLElement> & { as?: HeadingTag; variant?: HeadingVariant; children: ReactNode }) {
  const Tag = as;
  const v = variant === "display-xl" ? "display" : variant;
  return <Tag className={cx("qs-heading", `qs-heading--${v}`, className)} {...props}>{children}</Tag>;
}

type TextVariant = "lead" | "body-lg" | "body" | "ui" | "small" | "label" | "micro" | "data";
export function Text({ as = "p", variant = "body", tone, className, children, ...props }: HTMLAttributes<HTMLElement> & { as?: "p" | "span" | "div"; variant?: TextVariant; tone?: "secondary" | "tertiary" | "brand"; children: ReactNode }) {
  const Tag = as;
  return <Tag className={cx("qs-text", `qs-text--${variant}`, tone && `qs-tone--${tone}`, className)} {...props}>{children}</Tag>;
}

export function Label({ className, children, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cx("qs-label", className)} {...props}>{children}</label>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("qs-eyebrow", className)}>{children}</p>;
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="qs-visually-hidden">{children}</span>;
}

export function SkipLink({ href = "#main", children = "Skip to content" }: { href?: string; children?: ReactNode }) {
  return <a className="qs-skip-link" href={href}>{children}</a>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="qs-kbd">{children}</kbd>;
}

/* ------------------------------------------------------------------ actions */
type ButtonVariant = "primary" | "secondary" | "tertiary" | "ghost" | "destructive";
type ButtonSize = "compact" | "standard" | "large" | "hero";
type ButtonOwn = { variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; iconEnd?: IconName; loading?: boolean; fullWidth?: boolean };

function buttonClass({ variant = "primary", size = "standard", fullWidth, loading }: ButtonOwn, className?: string) {
  return cx("qs-button", `qs-button--${variant}`, `qs-button--${size}`, fullWidth && "qs-button--full", loading && "is-loading", className);
}
function ButtonInner({ icon, iconEnd, loading, children }: ButtonOwn & { children?: ReactNode }) {
  return <>
    {loading ? <span className="qs-spinner qs-spinner--inline" aria-hidden="true" /> : icon ? <Icon name={icon} size={16} decorative /> : null}
    <span className="qs-button__label">{children}</span>
    {iconEnd ? <Icon name={iconEnd} size={16} decorative /> : null}
  </>;
}

export function Button({ variant, size, icon, iconEnd, loading, fullWidth, className, children, disabled, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & ButtonOwn) {
  return (
    <button type={type} className={buttonClass({ variant, size, fullWidth, loading }, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      <ButtonInner icon={icon} iconEnd={iconEnd} loading={loading}>{children}</ButtonInner>
    </button>
  );
}

/** A link that looks like a button. Use for navigation; use Button for actions. */
export function ButtonLink({ variant, size, icon, iconEnd, fullWidth, className, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & ButtonOwn) {
  return <a className={buttonClass({ variant, size, fullWidth }, className)} {...props}><ButtonInner icon={icon} iconEnd={iconEnd}>{children}</ButtonInner></a>;
}

/** Icon-only button. `label` is required and becomes the accessible name. */
export function IconButton({ icon, label, size = "standard", variant = "ghost", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; size?: "compact" | "standard"; variant?: "ghost" | "secondary" }) {
  return (
    <button type="button" aria-label={label} className={cx("qs-icon-button", `qs-icon-button--${size}`, `qs-icon-button--${variant}`, className)} {...props}>
      <Icon name={icon} size={20} decorative />
    </button>
  );
}

export function TextLink({ className, external, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { external?: boolean }) {
  return (
    <a className={cx("qs-link", className)} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} {...props}>
      {children}{external ? <><Icon name="external" size={16} decorative /><span className="qs-visually-hidden"> (opens in a new tab)</span></> : null}
    </a>
  );
}

/* ------------------------------------------------------------------ form controls */
type FieldMeta = { label?: ReactNode; helpText?: ReactNode; error?: ReactNode; optional?: boolean };
export function Field({ id, label, helpText, error, optional, children, className }: FieldMeta & { id: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("qs-field", error ? "qs-field--invalid" : false, className)}>
      {label ? <Label htmlFor={id}>{label}{optional ? <span className="qs-field__optional"> (optional)</span> : null}</Label> : null}
      {children}
      {helpText ? <p className="qs-field__help" id={`${id}-help`}>{helpText}</p> : null}
      {error ? <p className="qs-field__error" id={`${id}-error`} role="alert"><Icon name="error" size={16} decorative />{error}</p> : null}
    </div>
  );
}
function describedBy(id: string, helpText?: ReactNode, error?: ReactNode, existing?: string) {
  return [existing, helpText ? `${id}-help` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export function Input({ className, label, helpText, error, optional, id: given, prefix, suffix, "aria-describedby": ad, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> & FieldMeta & { prefix?: ReactNode; suffix?: ReactNode }) {
  const gen = useId(); const id = given ?? gen;
  const input = <input id={id} className={cx("qs-input", className)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, helpText, error, ad)} {...props} />;
  const control = prefix || suffix ? <span className="qs-input-group">{prefix ? <span className="qs-input-group__affix">{prefix}</span> : null}{input}{suffix ? <span className="qs-input-group__affix">{suffix}</span> : null}</span> : input;
  return label || helpText || error ? <Field id={id} label={label} helpText={helpText} error={error} optional={optional}>{control}</Field> : control;
}

export function SearchField({ label = "Search", shortcut, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; shortcut?: string }) {
  const id = useId();
  return (
    <div className={cx("qs-search", className)} role="search">
      <label htmlFor={id} className="qs-visually-hidden">{label}</label>
      <Icon name="search" size={16} decorative />
      <input id={id} type="search" className="qs-search__input" placeholder={label} {...props} />
      {shortcut ? <Kbd>{shortcut}</Kbd> : null}
    </div>
  );
}

export function Textarea({ className, label, helpText, error, optional, id: given, "aria-describedby": ad, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldMeta) {
  const gen = useId(); const id = given ?? gen;
  const el = <textarea id={id} className={cx("qs-textarea", className)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, helpText, error, ad)} {...props} />;
  return label || helpText || error ? <Field id={id} label={label} helpText={helpText} error={error} optional={optional}>{el}</Field> : el;
}

export function Select({ className, label, helpText, error, optional, id: given, options, "aria-describedby": ad, ...props }: SelectHTMLAttributes<HTMLSelectElement> & FieldMeta & { options: Array<{ value: string; label: string }> }) {
  const gen = useId(); const id = given ?? gen;
  const el = (
    <span className="qs-select">
      <select id={id} className={cx("qs-select__control", className)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, helpText, error, ad)} {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Icon name="chevron-down" size={16} decorative />
    </span>
  );
  return label || helpText || error ? <Field id={id} label={label} helpText={helpText} error={error} optional={optional}>{el}</Field> : el;
}

export function Checkbox({ label, description, className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <div className={cx("qs-choice", className)}>
      <input id={id} type="checkbox" className="qs-choice__input" aria-describedby={description ? `${id}-d` : undefined} {...props} />
      <label htmlFor={id} className="qs-choice__label">{label}{description ? <span id={`${id}-d`} className="qs-choice__description">{description}</span> : null}</label>
    </div>
  );
}

export function RadioGroup({ legend, name, options, defaultValue, orientation = "vertical" }: { legend: ReactNode; name: string; defaultValue?: string; orientation?: "vertical" | "horizontal"; options: Array<{ value: string; label: ReactNode; description?: ReactNode }> }) {
  const base = useId();
  return (
    <fieldset className={cx("qs-fieldset", `qs-fieldset--${orientation}`)}>
      <legend className="qs-label">{legend}</legend>
      {options.map((o, i) => (
        <div className="qs-choice" key={o.value}>
          <input id={`${base}-${i}`} type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="qs-choice__input" />
          <label htmlFor={`${base}-${i}`} className="qs-choice__label">{o.label}{o.description ? <span className="qs-choice__description">{o.description}</span> : null}</label>
        </div>
      ))}
    </fieldset>
  );
}

/** Segmented control: a horizontal radio group styled as joined buttons. */
export function SegmentedControl({ legend, name, options, defaultValue }: { legend: string; name: string; defaultValue: string; options: Array<{ value: string; label: string; icon?: IconName }> }) {
  const base = useId();
  return (
    <fieldset className="qs-segmented">
      <legend className="qs-visually-hidden">{legend}</legend>
      {options.map((o, i) => (
        <span key={o.value} className="qs-segmented__item">
          <input id={`${base}-${i}`} type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} />
          <label htmlFor={`${base}-${i}`}>{o.icon ? <Icon name={o.icon} size={16} decorative /> : null}{o.label}</label>
        </span>
      ))}
    </fieldset>
  );
}

export { Switch } from "./switch";

/* ------------------------------------------------------------------ status and metadata */
export type Tone = "neutral" | "success" | "warning" | "error" | "info" | "accent" | "pending";
/** Status always pairs colour with text (and a shape for colour-blind readers). Never colour alone. */
export function Status({ tone = "neutral", subtle = false, className, children, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; subtle?: boolean }) {
  return <span className={cx("qs-status", `qs-status--${tone}`, subtle && "qs-status--subtle", className)} {...props}><span className="qs-status__marker" aria-hidden="true" />{children}</span>;
}

export function Tag({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return <span className="qs-tag">{children}{onRemove ? <button type="button" className="qs-tag__remove" onClick={onRemove} aria-label={`Remove ${typeof children === "string" ? children : "filter"}`}><Icon name="close" size={16} decorative /></button> : null}</span>;
}

export function Divider({ className, ...props }: HTMLAttributes<HTMLHRElement>) { return <hr className={cx("qs-divider", className)} {...props} />; }

type SurfaceLevel = 0 | 1 | 2 | 3;
/** @deprecated Prefer layout with hairlines and whitespace; containers only where grouping needs them. */
export function Surface({ level = 1, className, children, ...props }: HTMLAttributes<HTMLDivElement> & { level?: SurfaceLevel }) {
  return <div className={cx("qs-surface", `qs-surface--${level}`, className)} {...props}>{children}</div>;
}
