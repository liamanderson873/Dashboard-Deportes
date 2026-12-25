import { expect, test } from "vitest";
import postgres from "postgres";
import { demoSql, memoizeReads } from "./demo";

test("shares concurrent reads, expires results and retries failures", async () => {
  let calls = 0;
  let now = 0;
  const read = memoizeReads(async () => {
    if (++calls === 1) throw Error("offline");
    return [{ n: calls }];
  }, () => now);
  await expect(read("select", [])).rejects.toThrow();
  await Promise.all([read("select", []), read("select", [])]);
  expect(calls).toBe(2);
  await read("select", [1]);
  now += 3600001;
  await read("select", []);
  expect(calls).toBe(4);
});
test("preserves nested fragments and bound parameters", async () => {
  const sql = demoSql(postgres(), async (text, args) => [{text,args}]);
  const arg = "1' OR true";
  const where = sql`WHERE id=${arg}`;
  expect(await sql`SELECT 1 ${where}`).toEqual([{text:"SELECT 1 WHERE id=$1",args:[arg]}]);
});
