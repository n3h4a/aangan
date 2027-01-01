import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("../", import.meta.url);
const migrations = (await readdir(new URL("migrations/", root)))
  .filter((name) => name.endsWith(".sql"))
  .sort();
const sql = (path: string) => readFile(new URL(path, root), "utf8");

for (const attempt of [1, 2]) {
  test(`empty database ${attempt} · migrations, family seed and integrity checks`, async () => {
    const db = new PGlite();
    try {
      await db.exec(await sql("checks/auth.sql"));
      for (const migration of migrations) {
        await db.exec(await sql("migrations/" + migration));
      }
      await db.exec(await sql("seed.sql"));
      await db.exec(await sql("checks/schema.sql"));
      await db.exec(await sql("checks/access.sql"));
      await db.exec(await sql("checks/privacy.sql"));
      await db.exec(await sql("checks/days.sql"));
      await db.exec(await sql("checks/book.sql"));
      const { rows } = await db.query(
        'select name from aangan.households order by name collate "C"',
      );
      assert.deepEqual(rows, [
        { name: "Mango House" },
        { name: "The courtyard" },
      ]);
    } finally {
      await db.close();
    }
  });
}
