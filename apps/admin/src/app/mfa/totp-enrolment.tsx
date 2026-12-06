"use client";

import { useActionState } from "react";
import { startTotpEnrolment, verifyTotp, type EnrolmentState } from "./actions";

const initialState: EnrolmentState = { status: "idle" };

export function TotpEnrolment({ next, label }: { next: string; label: string }) {
  const [state, start, pending] = useActionState(startTotpEnrolment, initialState);

  if (state.status !== "ready") {
    return <form action={start} className="auth-form">
      {state.status === "error" ? <p className="form-error" role="alert">{state.message}</p> : null}
      <button className="button" type="submit" disabled={pending}>{pending ? "Preparing…" : label}</button>
    </form>;
  }

  return <div className="auth-form">
    {/* Supabase returns the enrolment QR code as an inline SVG data URL. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="mfa-qr" src={state.qrCode} alt="QR code to add Quincestone Admin to your authenticator app" width={184} height={184} />
    <p className="auth-foot">Cannot scan? Enter this key in your authenticator app: <code className="mfa-secret">{state.secret}</code></p>
    <form action={verifyTotp} className="auth-form">
      <input type="hidden" name="factorId" value={state.factorId} />
      <input type="hidden" name="next" value={next} />
      <label>Six-digit code<input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} /></label>
      <button className="button" type="submit">Verify and continue</button>
    </form>
  </div>;
}
