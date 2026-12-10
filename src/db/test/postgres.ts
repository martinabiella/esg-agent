import type { TestContext } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

export async function postgresDiProva(t: TestContext) {
  const postgres = new PGlite();
  t.after(() => postgres.close());
  await migrate(drizzle(postgres), { migrationsFolder: "drizzle" });

  const url = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
  const { db } = await import("../index").finally(() => {
    if (url === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = url;
  });
  // Esegue le query di produzione in una transazione Postgres in memoria.
  // Le query del query builder restituiscono le righe grezze; quelle di db.execute,
  // come nel driver reale, un oggetto { rows }.
  type Istruzione = { toSQL(): { sql: string; params: unknown[] } } | { getQuery(): { sql: string; params: unknown[] } };
  t.mock.method(db, "batch", (query: readonly Istruzione[]) =>
    postgres.transaction(async (tx) => {
      const risultati = [];
      for (const istruzione of query) {
        const { sql, params } = "toSQL" in istruzione ? istruzione.toSQL() : istruzione.getQuery();
        const { rows } = await tx.query(sql, params);
        risultati.push("toSQL" in istruzione ? rows : { rows });
      }
      return risultati;
    }),
  );
  return postgres;
}
