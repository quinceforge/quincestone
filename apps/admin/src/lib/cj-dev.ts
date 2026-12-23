import "server-only";
import { CJClient, isCJDevEnabled } from "./cj-commerce";

let client: CJClient | undefined;
let identity: string | undefined;

// Server-only consumer; never export this through a browser entry point.
export function getCJDevClient() {
  if (!isCJDevEnabled(process.env)) throw new Error("CJ sourcing is not configured for the protected Dev preview.");
  const key = process.env.CJ_API_KEY!;
  if (!client || identity !== key) { client = new CJClient(key); identity = key; }
  return client;
}
