import { createClient } from "../../lib/supabase/server";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

const expired = "/forgot-password?next=%2Faccount&error=expired";
const MAX_FORM_BYTES = 2048;

function redirect(location: string) {
  return new Response(null, { status: 303, headers: { ...headers, Location: location } });
}

function one(values: string[]): string | null {
  return values.length === 1 ? values[0] : null;
}

export function GET() {
  // The emailed button contains no credential. Link scanners cannot redeem the code.
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reset your Quincestone password</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#fafafa;color:#080808;font-family:system-ui,sans-serif}
main{width:min(100%,384px)}h1{font-size:28px;line-height:1.2;letter-spacing:-.025em;margin:0 0 12px}p{font-size:15px;line-height:1.6;color:#25272b;margin:0 0 24px}
label{display:grid;gap:6px;margin:0 0 14px;font-size:14px;font-weight:600}input{width:100%;padding:12px;border:1px solid #c6c6c6;border-radius:6px;background:#fff;font:inherit}button{width:100%;padding:14px 16px;border:0;border-radius:8px;background:#080808;color:#fafafa;font:600 15px system-ui;cursor:pointer}button:focus-visible{outline:2px solid #444;outline-offset:4px}
</style></head><body><main><h1>Reset your password</h1>
<p>Enter your Quincestone email address and the one-time code from your password reset email.</p>
<form method="post" action="/verify-recovery"><label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Recovery code<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" minlength="6" maxlength="10" required></label><button type="submit">Continue securely</button></form>
</main></body></html>`, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

async function readBoundedForm(request: Request): Promise<URLSearchParams | null> {
  if (!request.body || (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FORM_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return new URLSearchParams(text);
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  // no-referrer may produce a null origin on navigation; only allow that
  // browser case when Fetch Metadata independently declares same origin.
  if ((origin !== new URL(request.url).origin && !((!origin || origin === "null") && fetchSite === "same-origin")) ||
      (fetchSite !== null && fetchSite !== "same-origin")) {
    return new Response(null, { status: 403, headers });
  }

  const form = await readBoundedForm(request);
  const email = one(form?.getAll("email") ?? [])?.trim().toLowerCase();
  const token = one(form?.getAll("token") ?? []);
  if (!email || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      !token || !/^\d{6,10}$/.test(token)) return redirect(expired);

  try {
    const supabase = await createClient();
    const existing = await supabase.auth.getUser();
    if (existing.error && existing.error.name !== "AuthSessionMissingError") return redirect(expired);
    if (existing.data.user && existing.data.user.email?.toLowerCase() !== email) {
      return new Response("Sign out of the other Quincestone account before continuing with this password reset.", {
        status: 409, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
    if (error) return redirect(expired);
    if (!data.session || data.user?.email?.toLowerCase() !== email) {
      await supabase.auth.signOut({ scope: "local" });
      return redirect(expired);
    }
    return redirect("/update-password?next=%2Faccount");
  } catch {
    return redirect(expired);
  }
}
