// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { activateMobileNavigation } from "../src/lib/mobile-navigation";

afterEach(() => { document.body.innerHTML = ""; document.body.style.overflow = ""; });

function fixture() {
  document.body.innerHTML = '<div class="site-shell"><header><button id="close">Close</button><nav id="panel"><a href="/platform">Platform</a><a href="/edge">Edge</a></nav></header><main id="content"><a href="/outside">Outside</a></main></div>';
  const shell = document.querySelector<HTMLElement>(".site-shell")!;
  const header = shell.querySelector<HTMLElement>("header")!;
  const panel = shell.querySelector<HTMLElement>("#panel")!;
  const main = shell.querySelector<HTMLElement>("main")!;
  return { shell, header, panel, main };
}

describe("mobile navigation interaction boundary", () => {
  it("inerts background and restores prior state and overflow", () => {
    const { shell, header, panel, main } = fixture();
    document.body.style.overflow = "auto";
    const release = activateMobileNavigation(shell, header, panel);
    expect(main.hasAttribute("inert")).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    release();
    expect(main.hasAttribute("inert")).toBe(false);
    expect(document.body.style.overflow).toBe("auto");
  });
  it("preserves an existing inert state on cleanup", () => {
    const { shell, header, panel, main } = fixture();
    main.setAttribute("inert", "");
    const release = activateMobileNavigation(shell, header, panel);
    release();
    expect(main.hasAttribute("inert")).toBe(true);
  });
});
