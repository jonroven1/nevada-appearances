"use client";

import { usePostAuthRedirect } from "@/hooks/usePostAuthRedirect";

export function PostAuthRedirectHandler() {
  usePostAuthRedirect("/dashboard");
  return null;
}
