import type { UserProfile } from "@/lib/types";

const FALLBACK_ADMIN_EMAILS = ["jonroven@gmail.com"];

function adminEmailsForClient(): string[] {
  const raw =
    process.env.NEXT_PUBLIC_ADMIN_EMAILS ??
    process.env.NEXT_PUBLIC_ADMIN_EMAIL;
  if (!raw) return FALLBACK_ADMIN_EMAILS;
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** Client-side admin UI flag (Firestore isAdmin or configured admin email). */
export function isPlatformAdminProfile(
  profile: Pick<UserProfile, "isAdmin" | "email"> | null | undefined
): boolean {
  if (profile?.isAdmin === true) return true;
  const email = profile?.email?.toLowerCase().trim();
  if (!email) return false;
  return adminEmailsForClient().includes(email);
}
