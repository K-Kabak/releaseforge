import pg from "pg";
if (!process.env.DATABASE_URL) process.loadEnvFile();
const db = new pg.Client({
  connectionString: process.env.MIGRATION_URL || process.env.DATABASE_URL,
});
await db.connect();
try {
  await db.query("SELECT forge.cleanup()");
} finally {
  await db.end();
}
