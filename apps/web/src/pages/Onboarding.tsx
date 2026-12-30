import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "../p6-conversion.css";
import { applySeo } from "../seo";

type PaymentState = { state: "paid" | "processing" | "expired"; paid: boolean };

export function Onboarding() {
  useEffect(()=>applySeo({title:"Quincestone — Payment verification and onboarding",description:"Confirm payment status and find the next engagement step.",path:"/onboarding",noindex:true}),[]);
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") || "";
  const [payment, setPayment] = useState<PaymentState>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    const verify = async () => {
      try {
        const response = await fetch(`/api/payment-status?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Payment verification failed.");
        if (active) { setPayment(data); setError(""); }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Payment verification failed."); }
    };
    void verify();
    return () => { active = false; };
  }, [sessionId]);

  if (!sessionId) return <section className="p6-page"><p className="eyebrow">ONBOARDING</p><h1>Your checkout session is missing.</h1><p className="lede">No payment was confirmed from this page. Return to the reviewed implementation page.</p><Link className="button" to="/pricing">Return to pricing</Link></section>;

  if (error) return <section className="p6-page"><p className="eyebrow">PAYMENT VERIFICATION</p><h1>We could not verify the payment yet.</h1><p className="lede">Your card is not marked paid by this page. Please retry verification shortly.</p><button className="button" onClick={() => window.location.reload()}>Retry verification</button><p className="form-status" role="alert">{error}</p></section>;
  if (!payment || payment.state === "processing") return <section className="p6-page"><p className="eyebrow">PAYMENT VERIFICATION</p><h1>Confirming your payment.</h1><p className="lede">Stripe is the authority for payment state. We will only unlock onboarding after Stripe reports the session as paid.</p><div className="p6-spinner" role="status">{payment ? "Payment is still processing. It has not been confirmed." : "Checking secure payment status…"}</div>{payment && <div className="actions"><button className="button secondary" onClick={() => window.location.reload()}>Check status again</button><Link to="/contact">Contact Quincestone</Link></div>}</section>;
  if (payment.state === "expired") return <section className="p6-page"><p className="eyebrow">CHECKOUT EXPIRED</p><h1>This checkout session has expired.</h1><p className="lede">Nothing is marked paid from this session. Contact Quincestone about the next step; online checkout is currently unavailable.</p><Link className="button" to="/pricing">Return to pricing</Link></section>;

  if (payment.state !== "paid" || payment.paid !== true) return <section className="p6-page"><h1>Payment is not confirmed.</h1><p>Contact Quincestone for assistance.</p><Link to="/contact">Contact Quincestone</Link></section>;
  return <section className="p6-page"><p className="eyebrow">PAYMENT CONFIRMED</p><h1>Welcome to the next Quincestone stage.</h1><p className="lede">Stripe has confirmed payment. Follow the reviewed engagement process below for the next step.</p><div className="p6-confirmed"><span>Payment status</span><strong>Paid</strong></div><div className="p6-onboarding"><h2>Continue your engagement</h2><p>The implementation workspace is not available from this page. Contact Quincestone with your assessment reference for reviewed next steps. Do not share payment credentials.</p><Link className="button" to="/contact">Contact Quincestone</Link></div></section>;
}
