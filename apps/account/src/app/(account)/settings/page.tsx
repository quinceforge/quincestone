import { SectionPage } from "@/components/section-page";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const preferences = user?.user_metadata?.account_preferences;
  const region = typeof preferences?.region === "string" && /^[A-Z]{2}$/.test(preferences.region) ? preferences.region : "Not specified";
  const purposes: Record<string,string> = { personal: "Personal shopping", business_interest: "Explore business services", explore: "Explore Quincestone" };
  const purpose = typeof preferences?.purpose === "string" && Object.prototype.hasOwnProperty.call(purposes, preferences.purpose) ? purposes[preferences.purpose] : "Not specified";
  return <SectionPage eyebrow="ACCOUNT" title="Settings" intro="Personal preferences and data controls for your individual Quincestone identity."><div className="panel settings-list">{[["Account purpose", purpose], ["Region", region], ["Language", "English"], ["Privacy", "Review controls when available"], ["Data controls", "Not yet available"], ["Close account", "Requires explicit confirmation and backend support"]].map(([name, state]) => <div key={name}><strong>{name}</strong><span className="status muted">{state}</span></div>)}</div></SectionPage>;
}
