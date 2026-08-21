/**
 * Users sign in with a username, not an email address.
 *
 * Supabase Auth requires an email internally, so every account gets a
 * synthetic, non-deliverable one derived from its username. Nothing is ever
 * sent to it — accounts are created pre-confirmed by an admin.
 */

export const AUTH_EMAIL_DOMAIN =
  process.env.AUTH_EMAIL_DOMAIN?.trim() || "productiontracker.local";

export const USERNAME_PATTERN = "^[a-zA-Z0-9._-]{3,30}$";

const VALID = /^[a-z0-9._-]{3,30}$/;

/** Lowercase and trim. Usernames are case-insensitive everywhere. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (!username) return "Username is required.";
  if (username.length < 3) return "Use at least 3 characters.";
  if (username.length > 30) return "Use at most 30 characters.";
  if (!VALID.test(username)) {
    return "Use letters, numbers, dots, dashes or underscores only.";
  }
  return null;
}

/** "ravi.kumar" -> "ravi.kumar@productiontracker.local" */
export function authEmailForUsername(raw: string): string {
  return `${normalizeUsername(raw)}@${AUTH_EMAIL_DOMAIN}`;
}

/** True when an email is one we synthesised rather than a real inbox. */
export function isSyntheticEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${AUTH_EMAIL_DOMAIN}`);
}
