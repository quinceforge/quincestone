import { redirect } from "next/navigation";
import { QUINCESTONE_SURFACE_ORIGINS } from "@quincestone/types/auth";

// Password recovery is owned by Quincestone Account and lands on its reset page.
export default function ForgotPasswordPage() {
  redirect(`${QUINCESTONE_SURFACE_ORIGINS.account}/forgot-password`);
}
