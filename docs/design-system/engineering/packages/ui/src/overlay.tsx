"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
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
export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  const id = useId();
  return (
    <span className="qs-tooltip" data-tooltip-id={id}>
      <span aria-describedby={id}>{children}</span>
      <span role="tooltip" id={id} className="qs-tooltip__bubble">{content}</span>
    </span>
  );
}
