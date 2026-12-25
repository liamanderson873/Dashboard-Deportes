import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
const dir = process.argv[2];
const db = await PGlite.create();
for (const file of (await readdir(dir)).filter(f => f.endsWith(".bin"))) {
  const name = file.slice(0, -4);
  if (!/^[a-z_]+$/.test(name)) throw Error("Invalid table");
  await db.exec(await readFile(join(dir, name + ".sql"), "utf8"));
  const blob = new Blob([await readFile(join(dir, file))]);
  await db.query(`COPY "${name}" FROM '/dev/blob' (FORMAT binary)`, [], {blob});
  const indexes = await readFile(join(dir, name + ".idx"), "utf8");
  if (indexes) await db.exec(indexes);
}
await db.exec("ANALYZE");
const result = await db.dumpDataDir("gzip");
await writeFile(join(dir, "snapshot.tar.gz"), new Uint8Array(await result.arrayBuffer()));
console.log("Demo comprimida:", result.size, "bytes");
await db.close();
