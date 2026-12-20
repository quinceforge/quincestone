/** Only a confirmed identity with a current platform operator role can enter Admin. */
export type AdminIdentity = { id: string; email_confirmed_at?: string | null };
export type AdminEntryDependencies = {
  authenticate: (email: string, password: string) => Promise<AdminIdentity | null>;
  isOperator: (userId: string) => Promise<boolean>;
  clearSession: () => Promise<void>;
};

export async function authorizeAdminEntry(
  emailValue: unknown,
  passwordValue: unknown,
  deps: AdminEntryDependencies,
): Promise<boolean> {
  if (typeof emailValue !== "string" || typeof passwordValue !== "string") return false;
  const email = emailValue.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || passwordValue.length === 0 || passwordValue.length > 1024) return false;

  try {
    const identity = await deps.authenticate(email, passwordValue);
    if (identity?.email_confirmed_at && (await deps.isOperator(identity.id)) === true) return true;
  } catch {
    // Return the same message for invalid credentials, inactive roles, and provider errors.
  }
  try { await deps.clearSession(); } catch { /* Authorization still fails closed. */ }
  return false;
}

/** Only report sign-out success if the local session operation confirms it. */
export async function attemptAdminSignOut(
  signOut: () => Promise<{ error: unknown }>,
): Promise<boolean> {
  try { return !(await signOut()).error; } catch { return false; }
}
