import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/account/actions";

const primary = [["Overview", "/account"], ["Orders", "/account/orders"], ["Deals", "/account/deals"], ["Saved items", "/account/saved"], ["Addresses", "/account/addresses"], ["Support", "/account/support"]] as const;
const secondary = [["Profile", "/account/profile"], ["Security", "/account/security"], ["Notifications", "/account/notifications"], ["Payments", "/account/payments"], ["Settings", "/account/settings"]] as const;

export function AccountShell({ email, children, businessHref = "/account/businesses", businessCount = 0, workspace }: { email?: string | null; children: ReactNode; businessHref?: string; businessCount?: number; workspace?: { name: string; slug: string; role: string } }) {
  const businessRoot = workspace ? `/business/${encodeURIComponent(workspace.slug)}` : businessHref;
  return <div className="account-shell unified-shell">
    <header className="unified-header">
      <details className="unified-navigation">
        <summary aria-label="Open navigation">☰</summary>
        <div className="unified-drawer">
          <Link href="/account" className="account-brand"><QuincestoneWordmark width={120} height={20} style={{ display: "block" }} /><strong>{workspace ? workspace.name : "Personal"}</strong></Link>
          <nav aria-label="Context selection" className="account-nav">
            <Link href="/account" aria-current={workspace ? undefined : "true"}>Personal</Link>
            <Link href={businessRoot} aria-current={workspace ? "true" : undefined}>{workspace || businessCount > 0 ? "Business" : "Business access"}</Link>
            {workspace && <Link href="/account/businesses">Business access</Link>}
          </nav>
          <nav aria-label={workspace ? "Business navigation" : "Personal navigation"} className="account-nav">{workspace ? <><Link href={businessRoot}>Overview</Link><Link href={`${businessRoot}/setup`}>Business profile</Link><Link href={`${businessRoot}/customers`}>Customers</Link><Link href={`${businessRoot}/demand`}>Customer activity</Link><Link href={`${businessRoot}/opportunities`}>Opportunities</Link><Link href={`${businessRoot}/deals`}>Deals</Link>{process.env.QUINCESTONE_BUSINESS_EXECUTION_ENABLED==="true"&&<Link href={`${businessRoot}/projects`}>Execution centre</Link>}{process.env.QUINCESTONE_BUSINESS_FINANCE_ENABLED==="true"&&["owner","admin"].includes(workspace.role)&&<Link href={`${businessRoot}/finance`}>Finance</Link>}</> : primary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>
          <a className="account-shop-link" href="https://shop.quincestone.com">Shop ↗</a>
        </div>
      </details>
      <Link href={workspace ? businessRoot : "/account"} className="account-brand"><QuincestoneWordmark width={120} height={20} style={{ display: "block" }} /></Link>
      <details className="account-menu unified-profile"><summary aria-label={`Current workspace: ${workspace ? workspace.name : "Personal"}. Switch workspace or manage account`}>{workspace ? workspace.name : "Personal"} ▾</summary><nav aria-label="Switch workspace"><Link href="/account" aria-current={workspace ? undefined : "page"}>Personal workspace</Link><Link href={businessRoot} aria-current={workspace ? "page" : undefined}>{workspace ? workspace.name : businessCount > 0 ? "Business workspace" : "Access a business"}</Link><Link href="/account/businesses">Manage businesses</Link></nav><div>{secondary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}<form action={signOut}><button type="submit">Sign out</button></form></div></details>
    </header>
    <main className="account-content">{children}</main>
  </div>;
}
