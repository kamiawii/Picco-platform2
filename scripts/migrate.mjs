import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("DATABASE_URL missing; skipping database migration during this build.");
  process.exit(0);
}

const sql = neon(url);
const migrations = ["0002_social_features.sql", "0003_registration_rate_limits.sql"];
for (const file of migrations) {
  const source = await readFile(new URL(`../drizzle/${file}`, import.meta.url), "utf8");
  const statements = source.split(";").map((part) => part.trim()).filter(Boolean);
  for (const statement of statements) await sql.query(statement);
  console.log(`PICCO database migration applied: ${file} (${statements.length} statements).`);
}
