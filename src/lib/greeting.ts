// The name to greet an admin by: their profile's first name, else the first word of
// the name their Google account gave, else nothing (the greeting then has no name).
// The email address is never used, so a greeting never shows "annie.d123".
export function greetingName(
  profileFirstName: string | null | undefined,
  userMetadata: Record<string, unknown> | null | undefined,
): string | null {
  const fromProfile = profileFirstName?.trim();
  if (fromProfile) return fromProfile;
  for (const key of ['given_name', 'full_name', 'name']) {
    const value = userMetadata?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim().split(/\s+/)[0];
  }
  return null;
}

export function welcomeLine(name: string | null): string {
  return name ? `Welcome back, ${name}` : 'Welcome back';
}
