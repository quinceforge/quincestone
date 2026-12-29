/** Keep the full-screen Corporate navigation as the only interactive region. */
export function activateMobileNavigation(shell: HTMLElement, header: HTMLElement, panel: HTMLElement) {
  const document = shell.ownerDocument;
  const view = document.defaultView;
  const background = Array.from(shell.children)
    .filter(element => element !== header)
    .map(element => ({ element, inert: element.getAttribute("inert") }));
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  background.forEach(({ element }) => element.setAttribute("inert", ""));

  // The segmented header's visible brand, account and close controls belong
  // to the same keyboard sequence as the panel, not to the inert page.
  function controls() {
    return Array.from(header.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]"))
      .filter(element => element.tabIndex >= 0 && !element.matches(":disabled")
        && !element.closest("[hidden], [inert], [aria-hidden='true']")
        && element.getClientRects().length > 0 && view?.getComputedStyle(element).visibility !== "hidden");
  }
  controls().find(element => panel.contains(element))?.focus();

  function keepFocus(event: KeyboardEvent) {
    if (event.key !== "Tab" || event.defaultPrevented) return;
    const focusable = controls();
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    const outside = !focusable.includes(active as HTMLElement);
    if (event.shiftKey && (active === first || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  }
  view?.addEventListener("keydown", keepFocus);

  return () => {
    view?.removeEventListener("keydown", keepFocus);
    background.forEach(({ element, inert }) => {
      if (inert === null) element.removeAttribute("inert");
      else element.setAttribute("inert", inert);
    });
    document.body.style.overflow = previousOverflow;
  };
}
