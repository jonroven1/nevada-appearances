"use client";

export type AccountEventName = "welcome" | "profile_updated" | "password_changed" | "session";

/**
 * Tell the server an account change happened so it can email the owner.
 * Fire-and-forget: never throws and never blocks the UI flow.
 */
export function pingAccountEvent(
  getToken: () => Promise<string | null>,
  event: AccountEventName
): void {
  void (async () => {
    try {
      const token = await getToken();
      if (!token) return;
      await fetch("/api/account/notify", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ event }),
        keepalive: true,
      });
    } catch {
      // Notices are best-effort.
    }
  })();
}
