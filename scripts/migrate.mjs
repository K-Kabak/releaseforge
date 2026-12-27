import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
if (!process.env.DATABASE_URL) process.loadEnvFile();
const client = new pg.Client({
  connectionString: process.env.MIGRATION_URL || process.env.DATABASE_URL,
});
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(185691)");
  await client.query(
    "CREATE TABLE IF NOT EXISTS public.forge_migrations (name text primary key)",
  );
  for (const name of (await readdir("migrations"))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      (
        await client.query(
          "SELECT name FROM public.forge_migrations WHERE name=$1",
          [name],
        )
      ).rowCount
    )
      continue;
    await client.query(await readFile("migrations/" + name, "utf8"));
    await client.query("INSERT INTO public.forge_migrations VALUES ($1)", [
      name,
    ]);
    console.log("Applied", name);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
