import { redirect } from "next/navigation";
import { QUINCESTONE_SURFACE_ORIGINS } from "@quincestone/types/auth";

// Superseded by Quincestone Account's recovery reset page.
export default function UpdatePasswordPage() {
  redirect(`${QUINCESTONE_SURFACE_ORIGINS.account}/reset-password`);
}
