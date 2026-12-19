export const ADMIN_EMAILS = [
  "angelawest647@gmail.com",
  "gabriellisa946@gmail.com",
] as const;

export const TOTP_REQUIRED_EMAIL = "angelawest647@gmail.com";

export type UserRole = "admin" | "customer";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function requiresTotpMfa(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === TOTP_REQUIRED_EMAIL;
}

export function resolveUserRole(email: string | null | undefined): UserRole {
  return isAdminEmail(email) ? "admin" : "customer";
}
