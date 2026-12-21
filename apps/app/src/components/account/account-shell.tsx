"use client";

import { QuincestoneQMark } from "@quincestone/ui/brand-signature";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { signOut } from "@/app/account/actions";
import { isBusinessToolPath } from "@/lib/business-navigation";

const shopUrl = "https://shop.quincestone.com";
const personalLinks = [
  { label: "Overview", href: "/account", path: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" },
  { label: "Orders", href: "/account/orders", path: "M4 7h16v14H4z M8 7V5a4 4 0 0 1 8 0v2" },
  { label: "Saved", href: "/account/saved", path: "M6 3h12v18l-6-4-6 4z" },
  { label: "Addresses", href: "/account/addresses", path: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z M14 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z" },
  { label: "Support", href: "/account/support", path: "M21 11.5a9 9 0 0 1-9 9H4l1.4-4A9 9 0 1 1 21 11.5Z M8 12h8" },
] as const;

const profileLinks = [
  ["Profile", "/account/profile"],
  ["Security", "/account/security"],
  ["Notifications", "/account/notifications"],
  ["Payments", "/account/payments"],
  ["Settings", "/account/settings"],
] as const;

function closeOnEscape(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key !== "Escape" || !event.currentTarget.open) return;
  event.preventDefault();
  event.currentTarget.open = false;
  event.currentTarget.querySelector("summary")?.focus();
}

export function AccountShell({
  email, children, businessHref = "/account/businesses", businessCount = 0, workspace,
}: {
  email?: string | null;
  children: ReactNode;
  businessHref?: string;
  businessCount?: number;
  workspace?: { name: string; slug: string; role: string };
}) {
  const pathname = usePathname();
  const contextMenu = useRef<HTMLDetailsElement>(null);
  const profileMenu = useRef<HTMLDetailsElement>(null);
  const businessRoot = workspace ? `/business/${encodeURIComponent(workspace.slug)}` : businessHref;
  const home = workspace ? businessRoot : "/account";
  const contextName = workspace?.name ?? "Personal";
  const navLinks = workspace
    ? [
      { label: "Overview", href: businessRoot },
      { label: "Inbox", href: `${businessRoot}/inbox` },
      { label: "Business tools", href: `${businessRoot}/tools` },
      { label: "Business profile", href: `${businessRoot}/setup` },
    ]
    : personalLinks;

  function closeMenus() {
    if (contextMenu.current) contextMenu.current.open = false;
    if (profileMenu.current) profileMenu.current.open = false;
  }

  useEffect(() => { closeMenus(); }, [pathname]);

  function current(href: string) {
    if (pathname === href) return "page";
    if (workspace && href === `${businessRoot}/tools` && isBusinessToolPath(pathname, workspace.slug)) return "location";
    if (href !== home && pathname.startsWith(`${href}/`)) return "location";
  }

  function pageLinks() {
    return navLinks.map(({ label, href }) =>
      <Link key={href} href={href} aria-current={current(href)} onNavigate={closeMenus}>{label}</Link>,
    );
  }

  return (
    <div className="account-shell unified-shell" data-theme="quincestone-app">
      <a className="personal-skip" href="#account-content">Skip to content</a>
      <header className="unified-header">
        <details ref={contextMenu} className="unified-navigation" onKeyDown={closeOnEscape}
          onToggle={(event) => { if (event.currentTarget.open && profileMenu.current) profileMenu.current.open = false; }}>
          <summary aria-label={`Switch context or navigate, currently ${contextName}`}>
            <span>{contextName}</span><span className="personal-chevron" aria-hidden="true">⌄</span>
          </summary>
          <div className="personal-popover unified-drawer">
            <nav aria-label="Switch context" className="personal-nav-list">
              {workspace
                ? <><Link href="/account" onNavigate={closeMenus}>Personal</Link><Link href="/account/businesses" onNavigate={closeMenus}>Business access</Link></>
                : <Link href={businessHref} aria-current={current(businessHref)} onNavigate={closeMenus}>{businessCount ? "Business" : "Business access"}</Link>}
            </nav>
            <nav aria-label={workspace ? "Business menu" : "Personal menu"} className="personal-nav-list personal-drawer-pages">
              {pageLinks()}
              <a href={shopUrl}>Shop ↗</a>
            </nav>
          </div>
        </details>

        <Link href={home} className="personal-brand" aria-label="Quincestone overview" onNavigate={closeMenus}>
          <QuincestoneQMark aria-hidden="true" />
        </Link>

        <details ref={profileMenu} className="unified-profile" onKeyDown={closeOnEscape}
          onToggle={(event) => { if (event.currentTarget.open && contextMenu.current) contextMenu.current.open = false; }}>
          <summary aria-label="Profile menu">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </svg>
          </summary>
          <div className="personal-popover personal-profile-panel">
            {email && <p className="personal-profile-email">{email}</p>}
            <nav aria-label="Profile settings" className="personal-nav-list">
              {profileLinks.map(([label, href]) =>
                <Link key={href} href={href} aria-current={current(href)} onNavigate={closeMenus}>{label}</Link>,
              )}
            </nav>
            <form action={signOut}><button className="personal-sign-out" type="submit">Sign out</button></form>
          </div>
        </details>
      </header>

      <div className="personal-layout">
        <aside className="personal-sidebar">
          <nav aria-label={workspace ? "Business navigation" : "Personal navigation"} className="personal-nav-list">
            {pageLinks()}
            <a href={shopUrl}>Shop ↗</a>
          </nav>
        </aside>
        <main className="account-content" id="account-content" tabIndex={-1}>{children}</main>
      </div>

      {!workspace && <nav className="personal-bottom-nav" aria-label="Personal tabs">
        {personalLinks.map(({ label, href, path }) =>
          <Link key={href} href={href} aria-current={current(href)} onNavigate={closeMenus}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
            <span>{label}</span>
          </Link>,
        )}
      </nav>}
    </div>
  );
}
