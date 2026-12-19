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

function validToken(values: string[]): string | null {
  return values.length === 1 && /^[A-Za-z0-9_-]{16,256}$/.test(values[0]) ? values[0] : null;
}

export function GET(request: Request) {
  const token = validToken(new URL(request.url).searchParams.getAll("token_hash"));
  if (!token) return redirect(expired);

  // Link scanners may follow the GET. Only a deliberate same-origin POST consumes the token.
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reset your Quincestone password</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#fafafa;color:#080808;font-family:system-ui,sans-serif}
main{width:min(100%,384px)}h1{font-size:28px;line-height:1.2;letter-spacing:-.025em;margin:0 0 12px}p{font-size:15px;line-height:1.6;color:#25272b;margin:0 0 24px}
button{width:100%;padding:14px 16px;border:0;border-radius:8px;background:#080808;color:#fafafa;font:600 15px system-ui;cursor:pointer}button:focus-visible{outline:2px solid #444;outline-offset:4px}
</style></head><body><main><h1>Reset your password</h1>
<p>Continue only if you requested this password reset for your Quincestone account.</p>
<form method="post" action="/verify-recovery"><input type="hidden" name="token_hash" value="${token}"><button type="submit">Continue securely</button></form>
</main></body></html>`, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

async function readBoundedForm(request: Request): Promise<URLSearchParams | null> {
  if (!request.body || !/^application\\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return null;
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
  const token = validToken(form?.getAll("token_hash") ?? []);
  if (!token) return redirect(expired);
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "recovery" });
    if (error) return redirect(expired);
    return redirect("/update-password?next=%2Faccount");
  } catch {
    return redirect(expired);
  }
}
