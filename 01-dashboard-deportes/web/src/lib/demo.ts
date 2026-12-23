import type { Sql } from "postgres";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

type Rows = Record<string, unknown>[];
type Read = (text: string, args: unknown[], original: () => Promise<Rows>) => Promise<Rows>;

// Per server process. Only shared, read-only sports queries go through here.
export function memoizeReads(read: Read, now = Date.now) {
  const cache = new Map<string, { expires: number; result: Promise<Rows>; bytes: number }>();
  let size = 0;
  function drop(key: string) {
    size -= cache.get(key)?.bytes ?? 0;
    cache.delete(key);
  }
  return (text: string, args: unknown[], original = async (): Promise<Rows> => []) => {
    if (!/^\s*(select|with)\b/i.test(text) || /\bas ready\b/i.test(text))
      return read(text, args, original);
    const key = JSON.stringify([text, args]);
    const hit = cache.get(key);
    if (hit && hit.expires > now()) return hit.result;
    drop(key);
    const result = read(text, args, original);
    const entry = { expires: now() + 300_000, result, bytes: 0 };
    cache.set(key, entry);
    result.then(rows => {
      if (cache.get(key) !== entry) return;
      entry.bytes = Buffer.byteLength(JSON.stringify(rows));
      size += entry.bytes;
      while (size > 16 * 1024 * 1024 || cache.size > 256)
        drop(cache.keys().next().value!);
    }).catch(() => { if (cache.get(key) === entry) drop(key); });
    return result;
  };
}

// Keep postgres.js responsible for SQL composition (including nested fragments).
// Defer execution until await, when the final query and bound parameters are known.
export function demoSql(sql: Sql, read: Read): Sql {
  return new Proxy(sql, {
    apply(target, self, params) {
      const query = Reflect.apply(target, self, params);
      if (!query?.then) return query;
      const run = query.then.bind(query);
      Object.defineProperty(query, "then", {
        value(ok: (rows: Rows) => unknown, fail: (err: unknown) => unknown) {
          return read(query.text, query.parameters,
            () => new Promise<Rows>((resolve, reject) => run(resolve, reject))).then(ok, fail);
        },
      });
      return query;
    },
  });
}

async function openSnapshot() {
  const { PGlite } = await import("@electric-sql/pglite");
  const file = await readFile(join(process.cwd(), "demo-data", "snapshot.tar.gz"));
  const db = await PGlite.create({ loadDataDir: new Blob([file]) });
  await db.exec("SET default_transaction_read_only = on");
  return db;
}

export function snapshotReader(): Read {
  let db: ReturnType<typeof openSnapshot> | undefined;
  return async (text, args) => {
    db ??= openSnapshot().catch(error => { db = undefined; throw error; });
    const instance = await db;
    const values = args.map((item, index) =>
      Array.isArray(item) && new RegExp("\\$" + (index + 1) + "::jsonb").test(text)
        ? JSON.stringify(item) : item);
    return (await instance.query<Record<string, unknown>>(text, values)).rows;
  };
}
