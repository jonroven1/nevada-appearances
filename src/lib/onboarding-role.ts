const STORAGE_KEY = "onboardingRole";

export type OnboardingRole = "firm" | "attorney";

export function saveOnboardingRole(role: OnboardingRole) {
  localStorage.setItem(STORAGE_KEY, role);
  sessionStorage.setItem(STORAGE_KEY, role);
}

export function consumeOnboardingRole(): OnboardingRole {
  const role = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  return role === "attorney" ? "attorney" : "firm";
}

export function peekOnboardingRole(): OnboardingRole | null {
  const role = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  if (role === "attorney" || role === "firm") return role;
  return null;
}
