import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "../p6-conversion.css";
import { applySeo } from "../seo";
import { parsePaymentState, type PaymentState } from "../lib/payment-verification";

export function Onboarding() {
  useEffect(()=>applySeo({title:"Quincestone — Payment verification and onboarding",description:"Confirm payment status and find the next engagement step.",path:"/onboarding",noindex:true}),[]);
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") || "";
  if (!sessionId) return <section className="p6-page"><p className="eyebrow">ONBOARDING</p><h1>Your checkout session is missing.</h1><p className="lede">No payment was confirmed from this page. Return to the reviewed implementation page.</p><Link className="button" to="/pricing">Return to pricing</Link></section>;
  // A different session must never inherit a previous session's verification state.
  return <SessionPaymentStatus key={sessionId} sessionId={sessionId}/>;
}

function SessionPaymentStatus({sessionId}:{sessionId:string}) {
  const [payment, setPayment] = useState<PaymentState>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        const response = await fetch(`/api/payment-status?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Payment verification failed.");
        const data = parsePaymentState(await response.json());
        if (!data) throw new Error("Payment verification failed.");
        if (active) { setPayment(data); setError(""); }
      } catch { if (active) { setPayment(undefined); setError("Payment verification failed. Contact Quincestone if the problem persists."); } }
    };
    void verify();
    return () => { active = false; };
  }, [sessionId]);

  if (error) return <section className="p6-page"><p className="eyebrow">PAYMENT VERIFICATION</p><h1>We could not verify the payment yet.</h1><p className="lede">Your card is not marked paid by this page. Please retry verification shortly.</p><button className="button" onClick={() => window.location.reload()}>Retry verification</button><p className="form-status" role="alert">{error}</p></section>;
  if (!payment || payment.state === "processing") return <section className="p6-page"><p className="eyebrow">PAYMENT VERIFICATION</p><h1>Confirming your payment.</h1><p className="lede">Stripe reports the payment session state. A status check does not verify your identity, authorize access, or unlock an implementation workspace.</p><div className="p6-spinner" role="status">{payment ? "Payment is still processing. It has not been confirmed." : "Checking secure payment status…"}</div>{payment && <div className="actions"><button className="button secondary" onClick={() => window.location.reload()}>Check status again</button><Link to="/contact">Contact Quincestone</Link></div>}</section>;
  if (payment.state === "expired") return <section className="p6-page"><p className="eyebrow">CHECKOUT EXPIRED</p><h1>This checkout session has expired.</h1><p className="lede">Nothing is marked paid from this session. Contact Quincestone about the next step; online checkout is currently unavailable.</p><Link className="button" to="/pricing">Return to pricing</Link></section>;

  return <section className="p6-page"><p className="eyebrow">SESSION PAYMENT STATUS</p><h1>Stripe reports this session paid.</h1><p className="lede">This status applies only to the referenced Stripe session. It does not establish ownership of an assessment, a reviewed engagement, or access to customer reports.</p><div className="p6-confirmed"><span>Payment status</span><strong>Paid</strong></div><div className="p6-onboarding"><h2>Arrange reviewed next steps</h2><p>The implementation workspace is not available from this page. Contact Quincestone with your assessment reference for reviewed next steps. Do not share payment credentials.</p><Link className="button" to="/contact">Contact Quincestone</Link></div></section>;
}
