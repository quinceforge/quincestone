"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons/icon";
import { cx } from "./cx";

type FeedbackTone = "info" | "success" | "warning" | "error";
const TONE_ICON: Record<FeedbackTone, IconName> = { info: "info", success: "success", warning: "warning", error: "error" };

/** Inline, persistent message about the page or a section. Errors and warnings are announced. */
export function Banner({ tone = "info", title, children, action, onDismiss }: { tone?: FeedbackTone; title: ReactNode; children?: ReactNode; action?: ReactNode; onDismiss?: () => void }) {
  return (
    <div className={cx("qs-banner", `qs-banner--${tone}`)} role={tone === "error" || tone === "warning" ? "alert" : "status"}>
      <Icon name={TONE_ICON[tone]} size={20} decorative />
      <div className="qs-banner__body">
        <p className="qs-banner__title">{title}</p>
        {children ? <div className="qs-banner__text">{children}</div> : null}
      </div>
      {action ? <div className="qs-banner__action">{action}</div> : null}
      {onDismiss ? <button type="button" className="qs-icon-button qs-icon-button--compact qs-icon-button--ghost" aria-label="Dismiss" onClick={onDismiss}><Icon name="close" size={16} decorative /></button> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ toast */
type ToastItem = { id: number; tone: FeedbackTone; message: ReactNode; action?: ReactNode };
const ToastContext = createContext<(t: Omit<ToastItem, "id">) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

/** Transient confirmation of a completed action. Never the only record of an error: errors also stay inline. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { ...t, id }]);
    window.setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 6000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="qs-toast-region" role="region" aria-label="Notifications">
        <div aria-live="polite" aria-atomic="false">
          {items.map((t) => <Toast key={t.id} tone={t.tone} action={t.action} onDismiss={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}>{t.message}</Toast>)}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function Toast({ tone = "success", children, action, onDismiss }: { tone?: FeedbackTone; children: ReactNode; action?: ReactNode; onDismiss?: () => void }) {
  return (
    <div className={cx("qs-toast", `qs-toast--${tone}`)}>
      <Icon name={TONE_ICON[tone]} size={20} decorative />
      <p className="qs-toast__message">{children}</p>
      {action}
      {onDismiss ? <button type="button" className="qs-toast__dismiss" aria-label="Dismiss notification" onClick={onDismiss}><Icon name="close" size={16} decorative /></button> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ loading */
/** Placeholder for content whose shape is known. Pair with aria-busy on the region being loaded. */
export function Skeleton({ width = "100%", height = 12, className }: { width?: number | string; height?: number; className?: string }) {
  return <span className={cx("qs-skeleton", className)} style={{ width, height }} aria-hidden="true" />;
}

/** Indeterminate progress, drawn as the Cornerstone ring with its cut. Static under reduced motion. */
export function Spinner({ label = "Loading", size = 20 }: { label?: string; size?: 16 | 20 | 24 | 32 }) {
  return (
    <span className="qs-spinner-wrap" role="status">
      <svg className="qs-spinner" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.5" pathLength="100" strokeDasharray="82 18" />
      </svg>
      <span className="qs-visually-hidden">{label}</span>
    </span>
  );
}

export function ProgressBar({ value, max = 100, label }: { value?: number; max?: number; label: string }) {
  const pct = value === undefined ? undefined : Math.round((value / max) * 100);
  return (
    <div className="qs-progress">
      <div className="qs-progress__head"><span className="qs-label">{label}</span>{pct !== undefined ? <span className="qs-text--data">{pct}%</span> : null}</div>
      <div className="qs-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <span className={cx("qs-progress__bar", value === undefined && "is-indeterminate")} style={pct !== undefined ? { width: `${pct}%` } : undefined} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ empty, error, success */
type StateKind = "empty" | "error" | "success" | "restricted" | "pending";
const STATE_ICON: Record<StateKind, IconName> = { empty: "inbox", error: "error", success: "success", restricted: "lock", pending: "clock" };

/**
 * Whole-region state. Always says what happened, why (when known) and the one next action.
 * Truthful by construction: no invented counts, no implied success before the server confirms.
 */
export function StateMessage({ kind = "empty", title, children, action, secondaryAction, reference, compact }: {
  kind?: StateKind; title: ReactNode; children?: ReactNode; action?: ReactNode; secondaryAction?: ReactNode; reference?: string; compact?: boolean;
}) {
  return (
    <div className={cx("qs-state", `qs-state--${kind}`, compact && "qs-state--compact")} role={kind === "error" ? "alert" : undefined}>
      <span className="qs-state__icon"><Icon name={STATE_ICON[kind]} size={24} decorative /></span>
      <h3 className="qs-state__title">{title}</h3>
      {children ? <div className="qs-state__body">{children}</div> : null}
      {action || secondaryAction ? <div className="qs-state__actions">{action}{secondaryAction}</div> : null}
      {reference ? <p className="qs-state__reference">Reference <code>{reference}</code></p> : null}
    </div>
  );
}

/** @deprecated QVS 3 name. */
export function EmptyState({ children }: { children: ReactNode }) {
  return <StateMessage kind="empty" title={children} compact />;
}
