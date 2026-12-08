import type { UserRole } from "@/lib/types";

export interface AdminUserRow {
  uid: string;
  email: string;
  role: UserRole | null;
  name: string;
  onboardingComplete: boolean;
  isAdmin: boolean;
  createdAt: string | null;
}

export interface AdminUserList {
  users: AdminUserRow[];
  counts: {
    attorneys: number;
    attorneysOnboarded: number;
    firms: number;
    firmsOnboarded: number;
  };
}
