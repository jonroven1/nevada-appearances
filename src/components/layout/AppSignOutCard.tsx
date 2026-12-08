"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/**
 * Sign out for the iOS app, where the header (and its Sign out button) is
 * reduced to the logo. Hidden on the website.
 */
export function AppSignOutCard({ className = "" }: { className?: string }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  return (
    <Card className={`hidden native:block ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-navy-900">Signed in</h2>
          <p className="mt-1 text-sm text-navy-600">{user.email}</p>
        </div>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void logout()
              .then(() => router.replace("/login"))
              .finally(() => setBusy(false));
          }}
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden />
          {busy ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </Card>
  );
}
