import { headers } from "next/headers";
import { QUINCESTONE_SURFACE_ORIGINS } from "@quincestone/types/auth";

// Origin used to build email links (verification, recovery). Only local loopback
// is echoed back from the Host header; every other request uses the canonical
// Account origin. Supabase Auth's redirect allowlist is the final check.
export async function requestOrigin(): Promise<string> {
  const host = ((await headers()).get("host") ?? "").trim().toLowerCase();
  const hostname = host.split(":")[0] ?? "";
  if ((hostname === "localhost" || hostname === "127.0.0.1") && /^[a-z0-9.:]+$/.test(host)) return `http://${host}`;
  return QUINCESTONE_SURFACE_ORIGINS.account;
}
