import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/account/actions";

const primary = [["Overview", "/account"], ["Orders", "/account/orders"], ["Saved items", "/account/saved"], ["Addresses", "/account/addresses"], ["Support", "/account/support"]] as const;
const secondary = [["Profile", "/account/profile"], ["Security", "/account/security"], ["Notifications", "/account/notifications"], ["Payments", "/account/payments"], ["Settings", "/account/settings"]] as const;

export function AccountShell({ email, children, businessHref = "/account/businesses", businessCount = 0, workspace }: { email?: string | null; children: ReactNode; businessHref?: string; businessCount?: number; workspace?: { name: string; slug: string; role: string } }) {
  const businessRoot = workspace ? `/business/${encodeURIComponent(workspace.slug)}` : businessHref;
  return <div className="account-shell unified-shell">
    <header className="unified-header">
      <details className="unified-navigation">
        <summary aria-label="Open navigation">☰</summary>
        <div className="unified-drawer">
          <Link href="/account" className="account-brand"><QuincestoneWordmark width={120} height={13} style={{ display: "block" }} /><strong>{workspace ? workspace.name : "Personal"}</strong></Link>
          <nav aria-label="Context selection" className="account-nav">
            <Link href="/account" aria-current={workspace ? undefined : "true"}>Personal</Link>
            <Link href={businessRoot} aria-current={workspace ? "true" : undefined}>{workspace || businessCount > 0 ? "Business" : "Business access"}</Link>
            {workspace && <Link href="/account/businesses">Business access</Link>}
          </nav>
          <nav aria-label={workspace ? "Business navigation" : "Personal navigation"} className="account-nav">{workspace ? <><Link href={businessRoot}>Overview</Link><Link href={`${businessRoot}/setup`}>Business profile</Link></> : primary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>
          <a className="account-shop-link" href="https://shop.quincestone.com">Shop ↗</a>
        </div>
      </details>
      <Link href={workspace ? businessRoot : "/account"} className="account-brand"><QuincestoneWordmark width={120} height={13} style={{ display: "block" }} /></Link>
      <details className="account-menu unified-profile"><summary>{email ?? "Profile"}</summary><div>{secondary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}<form action={signOut}><button type="submit">Sign out</button></form></div></details>
    </header>
    <main className="account-content">{children}</main>
  </div>;
}
