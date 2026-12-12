import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

export const database = new pg.Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Applies every .sql file in src/migrations that has not run yet, in file-name order.
 * Each file runs in its own transaction, so a failing migration leaves no half-applied schema.
 * An advisory lock stops the API and the worker from migrating at the same time.
 */
export async function runMigrations() {
  const client = await database.connect();
  try {
    await client.query("select pg_advisory_lock(42)");
    await client.query(
      "create table if not exists schema_migrations (file_name text primary key, applied_at timestamptz not null default now())"
    );
    const applied = await client.query("select file_name from schema_migrations");
    const appliedNames = new Set(applied.rows.map((row) => row.file_name));

    const migrationsFolder = new URL("./migrations/", import.meta.url);
    const fileNames = (await readdir(migrationsFolder)).filter((name) => name.endsWith(".sql")).sort();

    for (const fileName of fileNames) {
      if (appliedNames.has(fileName)) continue;
      const sql = await readFile(new URL(fileName, migrationsFolder), "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations (file_name) values ($1)", [fileName]);
        await client.query("commit");
        console.log(`migration applied: ${fileName}`);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.query("select pg_advisory_unlock(42)");
    client.release();
  }
}
