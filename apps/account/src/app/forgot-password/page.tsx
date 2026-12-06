import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";

export default function ForgotPasswordPage() {
  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">QUINCESTONE ACCOUNT</p><h1>Reset your password</h1>
    <p>Enter your account email and we’ll send a secure recovery link. The link opens a reset page in this browser.</p>
    <ForgotPasswordForm />
    <p className="auth-foot"><Link href="/sign-in">Back to sign in</Link></p>
  </section></main>;
}
