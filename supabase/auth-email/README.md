# Quincestone Auth email

Supabase Auth generates and verifies the one-time links. Resend delivers the messages over custom SMTP. Keep the sending key in Supabase Auth settings and scope it to sending on the verified `send.quincestone.com` domain.

| Supabase template | Subject | HTML source |
| --- | --- | --- |
| Confirm signup | Confirm your Quincestone email | [confirm-signup.html](confirm-signup.html) |
| Reset password | Reset your Quincestone password | [reset-password.html](reset-password.html) |

In the isolated Dev project, select `Quincestone <accounts@send.quincestone.com>` as the sender. Use `smtp.resend.com`, port `465`, username `resend`, and a sending-only Resend key as the SMTP password. Keep link tracking disabled for Auth emails. Install both subjects and HTML bodies in the Auth email templates. Signup preserves Supabase's `{{ .ConfirmationURL }}` and the App's PKCE callback. Recovery emails include `{{ .Token }}` and a credential-free button `{{ .SiteURL }}/verify-recovery`; deploy the matching App route before installing this template. The route never consumes a code on GET. A bounded same-origin POST validates the email and six-digit recovery code with Supabase, declines to replace any different authenticated account, and requires a matching returned identity and session. Do not record request bodies, one-time codes or passwords. No caching, referrer or external assets are allowed. Recovery returns to the canonical Personal account after sign-in rather than preserving an arbitrary deep link. Keep Site URL set to the exact App origin (no trailing slash) and retain Vercel preview authentication. Do not install the new template in production until the matching production App route is deployed and accepted.

Use the protected QA preview as the Dev Site URL and allow the preview's `/callback`. Request and open each email in the same browser profile as the protected preview. Use a fresh Dev identity to verify confirmation and a confirmed Dev identity to verify reset. Record receipt, sender, destination route, and successful sign-in after reset. Preserve neither one-time links nor passwords in evidence. Keep the release gate open until both flows pass.
