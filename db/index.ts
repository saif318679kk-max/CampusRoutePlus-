import * as schema from "./schema";

// MOCKED — Drizzle Cloudflare D1 binding replaced with safe fallback for Node.js runtime
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any;
try {
  throw new Error("Cloudflare D1 binding unavailable in Node.js runtime");
} catch {
  console.warn("[AI Studio] Database not connected — using mock");
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d: { data?: unknown }) => d?.data ?? {},
    update: async (d: { data?: unknown }) => d?.data ?? {},
    delete: async () => ({}),
  };
  db = new Proxy(
    {},
    {
      get: (_, prop) =>
        prop === "query"
          ? new Proxy({}, { get: () => noOp })
          : async () => [],
    },
  );
}

export { db, schema };

export function getDb() {
  return db;
}
