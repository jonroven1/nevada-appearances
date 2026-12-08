/**
 * Minimal in-memory stand-in for the firebase-admin Firestore surface used by
 * payout code (doc get/update/set + serialized transactions). Pair with
 * `fakeFirestoreModule()` mocked over "firebase-admin/firestore".
 */

type Doc = Record<string, unknown>;

type Sentinel =
  | { __op: "serverTimestamp" }
  | { __op: "increment"; n: number }
  | { __op: "delete" };

export class FakeTimestamp {
  constructor(private readonly ms: number) {}
  static fromMillis(ms: number) {
    return new FakeTimestamp(ms);
  }
  static now() {
    return new FakeTimestamp(Date.now());
  }
  toMillis() {
    return this.ms;
  }
  toDate() {
    return new Date(this.ms);
  }
}

export function fakeFirestoreModule() {
  return {
    FieldValue: {
      serverTimestamp: (): Sentinel => ({ __op: "serverTimestamp" }),
      increment: (n: number): Sentinel => ({ __op: "increment", n }),
      delete: (): Sentinel => ({ __op: "delete" }),
    },
    Timestamp: FakeTimestamp,
  };
}

function isSentinel(value: unknown): value is Sentinel {
  return typeof value === "object" && value !== null && "__op" in value;
}

function applyPatch(target: Doc, patch: Doc, now: () => number) {
  for (const [path, value] of Object.entries(patch)) {
    const parts = path.split(".");
    let node = target;
    for (const part of parts.slice(0, -1)) {
      if (typeof node[part] !== "object" || node[part] === null) node[part] = {};
      node = node[part] as Doc;
    }
    const key = parts[parts.length - 1];
    node[key] = resolve(node[key], value, now);
    if (isSentinel(value) && value.__op === "delete") delete node[key];
  }
}

function resolve(existing: unknown, value: unknown, now: () => number): unknown {
  if (isSentinel(value)) {
    if (value.__op === "serverTimestamp") return new FakeTimestamp(now());
    if (value.__op === "increment") return Number(existing ?? 0) + value.n;
    return undefined;
  }
  if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof FakeTimestamp)) {
    const out: Doc = {};
    applyPatch(out, value as Doc, now);
    return out;
  }
  return value;
}

class FakeSnapshot {
  constructor(
    readonly ref: FakeDocRef,
    private readonly value: Doc | undefined
  ) {}
  get exists() {
    return this.value !== undefined;
  }
  data() {
    return this.value ? structuredCloneDoc(this.value) : undefined;
  }
}

function structuredCloneDoc(doc: Doc): Doc {
  const out: Doc = {};
  for (const [k, v] of Object.entries(doc)) {
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && !(v instanceof FakeTimestamp)
        ? structuredCloneDoc(v as Doc)
        : Array.isArray(v)
          ? [...v]
          : v;
  }
  return out;
}

export class FakeDocRef {
  constructor(
    private readonly db: FakeFirestore,
    readonly path: string
  ) {}
  get id() {
    return this.path.split("/").pop()!;
  }
  async get() {
    return new FakeSnapshot(this, this.db.docs.get(this.path));
  }
  async update(patch: Doc) {
    this.db.applyUpdate(this.path, patch);
  }
  async set(data: Doc, options?: { merge?: boolean }) {
    this.db.applySet(this.path, data, options);
  }
}

type Filter = { field: string; op: "==" | "<=" | "in"; value: unknown };

function comparable(value: unknown): unknown {
  return value instanceof FakeTimestamp ? value.toMillis() : value;
}

/** Collection reference + simple queries (==, <=, in; limit). */
class FakeQuery {
  constructor(
    private readonly db: FakeFirestore,
    private readonly name: string,
    private readonly filters: Filter[],
    private readonly max: number
  ) {}
  doc(id: string) {
    return new FakeDocRef(this.db, `${this.name}/${id}`);
  }
  async add(data: Doc) {
    const ref = new FakeDocRef(this.db, `${this.name}/auto${++this.db.autoId}`);
    await ref.set(data);
    return ref;
  }
  where(field: string, op: Filter["op"], value: unknown) {
    return new FakeQuery(this.db, this.name, [...this.filters, { field, op, value }], this.max);
  }
  limit(n: number) {
    return new FakeQuery(this.db, this.name, this.filters, n);
  }
  async get() {
    const prefix = `${this.name}/`;
    const docs = [...this.db.docs.entries()]
      .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
      .filter(([, data]) =>
        this.filters.every(({ field, op, value }) => {
          const actual = comparable(data[field]);
          if (op === "==") return actual === comparable(value);
          if (op === "in") return (value as unknown[]).includes(actual);
          return actual != null && (actual as number) <= (comparable(value) as number);
        })
      )
      .slice(0, this.max)
      .map(([path]) => new FakeDocRef(this.db, path));
    const snaps = await Promise.all(docs.map((ref) => ref.get()));
    return { docs: snaps.map((snap) => Object.assign(snap, { id: snap.ref.id })), empty: snaps.length === 0 };
  }
}

class FakeTransaction {
  private readonly writes: Array<() => void> = [];
  constructor(private readonly db: FakeFirestore) {}
  async get(ref: FakeDocRef) {
    return ref.get();
  }
  update(ref: FakeDocRef, patch: Doc) {
    if (!this.db.docs.has(ref.path)) throw new Error(`No document: ${ref.path}`);
    this.writes.push(() => this.db.applyUpdate(ref.path, patch));
    return this;
  }
  set(ref: FakeDocRef, data: Doc, options?: { merge?: boolean }) {
    this.writes.push(() => this.db.applySet(ref.path, data, options));
    return this;
  }
  commit() {
    for (const write of this.writes) write();
  }
}

export class FakeFirestore {
  readonly docs = new Map<string, Doc>();
  autoId = 0;
  private chain: Promise<unknown> = Promise.resolve();
  now: () => number = () => Date.now();

  collection(name: string) {
    return new FakeQuery(this, name, [], Infinity);
  }

  seed(path: string, data: Doc) {
    this.docs.set(path, structuredCloneDoc(data));
  }

  read(path: string): Doc | undefined {
    return this.docs.get(path);
  }

  list(collection: string): Doc[] {
    const prefix = `${collection}/`;
    return [...this.docs.entries()]
      .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
      .map(([, doc]) => doc);
  }

  applyUpdate(path: string, patch: Doc) {
    const doc = this.docs.get(path);
    if (!doc) throw new Error(`No document: ${path}`);
    applyPatch(doc, patch, this.now);
  }

  applySet(path: string, data: Doc, options?: { merge?: boolean }) {
    const base = options?.merge ? (this.docs.get(path) ?? {}) : {};
    applyPatch(base, data, this.now);
    this.docs.set(path, base);
  }

  /** Transactions run one at a time, like Firestore's serializable isolation. */
  runTransaction<T>(fn: (tx: FakeTransaction) => Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      const tx = new FakeTransaction(this);
      const result = await fn(tx);
      tx.commit();
      return result;
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
}
