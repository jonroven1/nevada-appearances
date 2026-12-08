import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import type { Storage } from "firebase-admin/storage";

const stripe = {
  customers: { del: vi.fn() },
  accounts: { del: vi.fn() },
};
vi.mock("@/lib/stripe/server", () => ({ getStripe: () => stripe }));
vi.mock("@/lib/firebase/admin", () => ({ getAdminApp: vi.fn() }));
vi.mock("@/lib/account-notices", () => ({
  buildAccountDeletedNotice: vi.fn(() => ({ subject: "deleted" })),
  deliverAccountEmail: vi.fn(async () => true),
}));

const { deleteUserAccount } = await import("./account-delete");

type Doc = Record<string, unknown>;

/** In-memory Firestore covering the calls account deletion makes. */
function fakeDb(seed: Record<string, Record<string, Doc>>) {
  const data = new Map<string, Map<string, Doc>>();
  for (const [name, docs] of Object.entries(seed)) {
    data.set(name, new Map(Object.entries(docs)));
  }
  const col = (name: string) => {
    if (!data.has(name)) data.set(name, new Map());
    return data.get(name)!;
  };
  const docRef = (name: string, id: string) => ({
    id,
    get: async () => ({ exists: col(name).has(id), data: () => col(name).get(id) }),
    delete: async () => {
      col(name).delete(id);
    },
  });
  const db = {
    collection: (name: string) => ({
      doc: (id: string) => docRef(name, id),
      where: (field: string, _op: string, value: unknown) => ({
        get: async () => {
          const docs = [...col(name).entries()]
            .filter(([, d]) => d[field] === value)
            .map(([id, d]) => ({ id, data: () => d, ref: docRef(name, id) }));
          return { docs, size: docs.length };
        },
      }),
    }),
  };
  return { db: db as unknown as Firestore, data };
}

const storage = {
  bucket: () => ({ getFiles: async () => [[]] }),
} as unknown as Storage;

function fakeAuth() {
  return { deleteUser: vi.fn(async () => undefined) };
}

function seedFirm() {
  return fakeDb({
    users: {
      firm1: {
        email: "firm@example.com",
        firstName: "Dana",
        role: "firm",
        stripeCustomerId: "cus_123",
      },
    },
    push_tokens: {
      a: { uid: "firm1", token: "tok-a" },
      b: { uid: "firm1", token: "tok-b" },
      c: { uid: "someone-else", token: "tok-c" },
    },
    appearance_requests: {
      done: { firmId: "firm1", status: "completed" },
    },
  });
}

describe("deleteUserAccount", () => {
  beforeEach(() => {
    stripe.customers.del.mockReset().mockResolvedValue({ deleted: true });
    stripe.accounts.del.mockReset().mockResolvedValue({ deleted: true });
  });

  it("deletes the Stripe customer and only this user's push tokens", async () => {
    const { db, data } = seedFirm();
    const auth = fakeAuth();

    await deleteUserAccount({ db, auth: auth as unknown as Auth, storage, uid: "firm1" });

    expect(stripe.customers.del).toHaveBeenCalledWith("cus_123");
    expect([...data.get("push_tokens")!.keys()]).toEqual(["c"]);
    expect(data.get("users")!.has("firm1")).toBe(false);
    expect(auth.deleteUser).toHaveBeenCalledWith("firm1");
    // Completed request records are retained.
    expect(data.get("appearance_requests")!.has("done")).toBe(true);
  });

  it("still deletes the account when Stripe fails, and logs it", async () => {
    const { db, data } = seedFirm();
    const auth = fakeAuth();
    stripe.customers.del.mockRejectedValue(new Error("Stripe is down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await deleteUserAccount({ db, auth: auth as unknown as Auth, storage, uid: "firm1" });

    expect(auth.deleteUser).toHaveBeenCalledWith("firm1");
    expect(data.get("users")!.has("firm1")).toBe(false);
    expect(data.get("push_tokens")!.size).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Stripe customer delete failed for uid=firm1"),
      expect.any(Error)
    );
    warn.mockRestore();
  });

  it("skips Stripe customer deletion for users without one", async () => {
    const { db } = fakeDb({ users: { att1: { email: "a@example.com", role: "attorney" } } });

    await deleteUserAccount({ db, auth: fakeAuth() as unknown as Auth, storage, uid: "att1" });

    expect(stripe.customers.del).not.toHaveBeenCalled();
  });

  it("refuses while a request is still open", async () => {
    const { db } = fakeDb({
      users: { firm1: { email: "firm@example.com", stripeCustomerId: "cus_123" } },
      appearance_requests: { r1: { firmId: "firm1", status: "open" } },
    });
    const auth = fakeAuth();

    await expect(
      deleteUserAccount({ db, auth: auth as unknown as Auth, storage, uid: "firm1" })
    ).rejects.toThrow(/Cannot delete account/);
    expect(stripe.customers.del).not.toHaveBeenCalled();
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });
});
