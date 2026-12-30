import { cors, fail } from "../_shared/core.ts";
// A submission UUID never authorizes a third party to schedule or retrieve a meeting.
// This candidate intentionally does not activate booking until ownership and idempotency
// are independently qualified. The existing hosted function has not been modified.
Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, "VALIDATION_FAILED", "Unsupported method.", 405);
  return fail(req, "CALENDAR_UNAVAILABLE", "Online booking is not currently available. Contact hello@quincestone.com to arrange a reviewed appointment.", 503);
});
