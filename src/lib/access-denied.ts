// Shared by the sign-in checks and the landing page, so a person who signs in without
// admin access is told which account they used and what to do next.
export const ACCESS_DENIED_MESSAGE = "Access denied. Superadmin privileges required.";

// Holds the email of the account that was just turned away, for 10 minutes. It is
// read by the landing page on the same site and never sent anywhere else.
export const DENIED_EMAIL_COOKIE = "crackd_denied_email";
export const DENIED_EMAIL_MAX_AGE = 10 * 60;

// Client-side sign-in checks call this before redirecting to the landing page.
export function rememberDeniedEmail(email: string | null | undefined) {
  if (typeof document === "undefined" || !email) return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${DENIED_EMAIL_COOKIE}=${encodeURIComponent(email)}; Max-Age=${DENIED_EMAIL_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
}
