"use client";
import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Icon } from "./icons/icon";
import { cx } from "./cx";

/**
 * Modal dialog on the native <dialog> element: the browser provides the focus trap, inert
 * background and Escape handling. Focus returns to the element that opened it.
 */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", kind = "dialog" }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode;
  size?: "sm" | "md" | "lg"; kind?: "dialog" | "drawer";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { opener.current = document.activeElement; d.showModal(); }
    if (!open && d.open) { d.close(); (opener.current as HTMLElement | null)?.focus?.(); }
  }, [open]);
  return (
    <dialog ref={ref} className={cx("qs-dialog", `qs-dialog--${size}`, kind === "drawer" && "qs-dialog--drawer")} aria-labelledby={`${id}-t`}
      aria-describedby={description ? `${id}-d` : undefined} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="qs-dialog__inner">
        <header className="qs-dialog__header">
          <h2 id={`${id}-t`} className="qs-dialog__title">{title}</h2>
          <button type="button" className="qs-icon-button qs-icon-button--compact qs-icon-button--ghost" aria-label="Close" onClick={onClose}><Icon name="close" size={20} decorative /></button>
        </header>
        {description ? <p id={`${id}-d`} className="qs-dialog__description">{description}</p> : null}
        <div className="qs-dialog__body">{children}</div>
        {footer ? <footer className="qs-dialog__footer">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

/** Supplementary label shown on hover and keyboard focus. Never the only place essential information lives. */
/**
 * Tooltip shown on hover and focus. The description is attached to the focusable trigger itself, and Escape
 * hides the bubble without moving focus or the pointer (WCAG 2.2 SC 1.4.13 Content on Hover or Focus).
 */
export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  const trigger = isValidElement<{ "aria-describedby"?: string }>(children)
    ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, { "aria-describedby": [children.props["aria-describedby"], id].filter(Boolean).join(" ") })
    : <span aria-describedby={id}>{children}</span>;
  return (
    <span
      className="qs-tooltip"
      data-dismissed={dismissed || undefined}
      onKeyDown={(e) => { if (e.key === "Escape" && !dismissed) { e.stopPropagation(); setDismissed(true); } }}
      onMouseLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
    >
      {trigger}
      <span role="tooltip" id={id} className="qs-tooltip__bubble">{content}</span>
    </span>
  );
}
