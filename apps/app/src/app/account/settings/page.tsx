import Link from "next/link";
import { SectionPage } from "@/components/account/section-page";

const destinations = [
  { label: "Profile", description: "Update your name and contact information.", href: "/account/profile" },
  { label: "Security", description: "Manage your password and active sessions.", href: "/account/security" },
  { label: "Notifications", description: "Choose which updates you want to receive.", href: "/account/notifications" },
  { label: "Delivery addresses", description: "Manage the addresses you use for Shop orders.", href: "/account/addresses" },
  { label: "Privacy and data requests", description: "Contact support about your personal data.", href: "/account/support" },
] as const;

export default function SettingsPage() {
  return (
    <SectionPage eyebrow="Account" title="Settings" intro="Manage your Quincestone account.">
      <nav className="personal-shortcuts" aria-label="Account settings">
        {destinations.map(({ label, description, href }) => (
          <Link key={href} href={href}>
            <span><strong>{label}</strong><span className="account-setting-description">{description}</span></span>
            <span aria-hidden="true">›</span>
          </Link>
        ))}
        <a href="https://quincestone.com/privacy">Privacy policy<span aria-hidden="true">↗</span></a>
      </nav>
    </SectionPage>
  );
}
