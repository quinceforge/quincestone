import type { Metadata } from "next";
import DealComposer from "./deal-composer";

export const metadata: Metadata = {
  title: "Create a deal",
  description: "Compose a commercial deal draft in Quincestone Deals.",
};

export default function NewDealPage() {
  return (
    <main className="composer-page shell">
      <div className="composer-heading">
        <div>
          <div className="section-kicker">Deal composer</div>
          <h1>Create the commercial record.</h1>
        </div>
        <p>Sign in to save a non-binding proposal to your account. A browser draft stays on this device.</p>
      </div>
      <DealComposer />
    </main>
  );
}
