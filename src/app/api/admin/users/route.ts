import { NextRequest, NextResponse } from "next/server";
import type { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import type { AdminUserRow } from "@/lib/admin-users";

function createdAtIso(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as Timestamp).toDate === "function"
  ) {
    return (value as Timestamp).toDate().toISOString();
  }
  return null;
}

/** Platform-admin list of signup accounts. */
export async function GET(request: NextRequest) {
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const snap = await db.collection("users").get();
    const users: AdminUserRow[] = snap.docs.map((doc) => {
      const data = doc.data();
      const role = data.role === "attorney" || data.role === "firm" ? data.role : null;
      const name = [data.firstName, data.lastName]
        .filter((part) => typeof part === "string" && part.trim())
        .join(" ")
        .trim();

      return {
        uid: doc.id,
        email: typeof data.email === "string" ? data.email : "",
        role,
        name: name || (typeof data.firmName === "string" ? data.firmName : ""),
        onboardingComplete: data.onboardingComplete === true,
        isAdmin: data.isAdmin === true,
        createdAt: createdAtIso(data.createdAt),
      };
    });

    users.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

    const attorneys = users.filter((user) => user.role === "attorney");
    const firms = users.filter((user) => user.role === "firm");

    return NextResponse.json({
      users,
      counts: {
        attorneys: attorneys.length,
        attorneysOnboarded: attorneys.filter((user) => user.onboardingComplete).length,
        firms: firms.length,
        firmsOnboarded: firms.filter((user) => user.onboardingComplete).length,
      },
    });
  } catch (error) {
    console.error("Admin user list error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list users." },
      { status: 500 }
    );
  }
}
