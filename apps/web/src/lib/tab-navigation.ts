import type { KeyboardEvent } from "react";

// Automatic activation for rendered tablists. No focus movement for unrelated keys.
export function navigateTabs(event: KeyboardEvent<HTMLDivElement>, index: number, count: number, select: (index: number) => void) {
  const key = event.key;
  const next = key === "Home" ? 0 : key === "End" ? count - 1 :
    key === "ArrowRight" || key === "ArrowDown" ? (index + 1) % count :
    key === "ArrowLeft" || key === "ArrowUp" ? (index - 1 + count) % count : undefined;
  if (next === undefined || !(event.target instanceof HTMLElement) || event.target.getAttribute("role") !== "tab") return;
  event.preventDefault();
  select(next);
  event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
}
