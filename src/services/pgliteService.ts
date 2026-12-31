import type { AppBuilderTable } from "../types";

// Real PostgreSQL WASM Engine (via @electric-sql/pglite) with IndexedDB persistence
// Falls back cleanly to in-memory SQL execution if WASM cannot initialize.

let pgliteCache = new Map<string, any>();

export interface SqlExecutionResult {
  ok: boolean;
  engine: "pglite-postgres" | "fgom21-sql";
  message: string;
  columns?: string[];
  rows?: Array<Record<string, any>>;
  tables?: AppBuilderTable[];
}

export async function getOrInitPglite(projectId: string, schemaSql?: string, seedTables?: AppBuilderTable[]): Promise<any | null> {
  if (typeof window === "undefined") return null;
  if (pgliteCache.has(projectId)) return pgliteCache.get(projectId);

  try {
    const mod: any = await import("@electric-sql/pglite");
    const PGlite = mod.PGlite || mod.default;
    if (!PGlite) return null;

    const safeDbName = projectId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32) || "default";
    const db = new PGlite(`idb://fgom21_pg_${safeDbName}`);
    await db.waitReady;

    // Bootstrap schema + seed rows if tables don't exist yet
    if (schemaSql && schemaSql.trim()) {
      try {
        await db.exec(schemaSql);
      } catch (_) {}
    }

    if (Array.isArray(seedTables)) {
      for (const tbl of seedTables) {
        const safeName = tbl.name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
        if (!safeName || !tbl.columns.length) continue;
        try {
          const colsSql = tbl.columns
            .map((c, i) => `"${c.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}" TEXT${i === 0 ? " PRIMARY KEY" : ""}`)
            .join(", ");
          await db.exec(`CREATE TABLE IF NOT EXISTS "${safeName}" (${colsSql});`);
          const countRes = await db.query(`SELECT COUNT(*)::int AS cnt FROM "${safeName}";`);
          const existingCount = Number(countRes?.rows?.[0]?.cnt || 0);
          if (existingCount === 0 && tbl.rows.length > 0) {
            for (const row of tbl.rows) {
              const colNames = tbl.columns.map((c) => `"${c.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}"`).join(", ");
              const placeholders = tbl.columns.map((_, idx) => `$${idx + 1}`).join(", ");
              const vals = tbl.columns.map((c) => String(row[c] ?? ""));
              await db.query(
                `INSERT INTO "${safeName}" (${colNames}) VALUES (${placeholders}) ON CONFLICT DO NOTHING;`,
                vals
              );
            }
          }
        } catch (_) {}
      }
    }

    pgliteCache.set(projectId, db);
    return db;
  } catch (_) {
    return null;
  }
}

export async function listPgliteTables(db: any): Promise<AppBuilderTable[]> {
  if (!db) return [];
  try {
    const tRes = await db.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;`
    );
    const out: AppBuilderTable[] = [];
    for (const row of tRes.rows || []) {
      const name = String(row.table_name);
      const colRes = await db.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position;`,
        [name]
      );
      const columns = (colRes.rows || []).map((c: any) => String(c.column_name));
      const dataRes = await db.query(`SELECT * FROM "${name}" LIMIT 100;`);
      out.push({
        name,
        columns,
        rows: dataRes.rows || [],
      });
    }
    return out;
  } catch (_) {
    return [];
  }
}

export async function runRealSqlQuery(
  projectId: string,
  sql: string,
  fallbackTables: AppBuilderTable[],
  schemaSql?: string
): Promise<SqlExecutionResult> {
  const q = sql.trim();
  if (!q) {
    return { ok: false, engine: "fgom21-sql", message: "اكتب أمر SQL لتنفيذه." };
  }

  // Try real PostgreSQL WASM (PGlite) first!
  const db = await getOrInitPglite(projectId, schemaSql, fallbackTables);
  if (db) {
    try {
      const res = await db.query(q);
      const refreshedTables = await listPgliteTables(db);
      const cols = res.fields?.map((f: any) => f.name) || (res.rows?.[0] ? Object.keys(res.rows[0]) : []);
      return {
        ok: true,
        engine: "pglite-postgres",
        message: `PostgreSQL WASM: ${res.rows?.length ?? res.affectedRows ?? 0} row(s)`,
        columns: cols,
        rows: res.rows || [],
        tables: refreshedTables.length > 0 ? refreshedTables : fallbackTables,
      };
    } catch (pgErr: any) {
      return {
        ok: false,
        engine: "pglite-postgres",
        message: `PostgreSQL Error: ${pgErr?.message || String(pgErr)}`,
      };
    }
  }

  // Fallback lightweight in-memory SQL engine
  const tables = [...fallbackTables];
  const selMatch = q.match(/^SELECT\s+\*\s+FROM\s+([a-zA-Z0-9_]+)/i);
  if (selMatch) {
    const tbl = tables.find((t) => t.name.toLowerCase() === selMatch[1].toLowerCase());
    if (!tbl) return { ok: false, engine: "fgom21-sql", message: `Table "${selMatch[1]}" not found.` };
    return { ok: true, engine: "fgom21-sql", message: `${tbl.rows.length} rows returned`, columns: tbl.columns, rows: tbl.rows, tables };
  }

  const delMatch = q.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+([a-zA-Z0-9_]+)\s*=\s*['"]?([^'";]+)['"]?)?/i);
  if (delMatch) {
    const tIdx = tables.findIndex((t) => t.name.toLowerCase() === delMatch[1].toLowerCase());
    if (tIdx === -1) return { ok: false, engine: "fgom21-sql", message: `Table "${delMatch[1]}" not found.` };
    const before = tables[tIdx].rows.length;
    tables[tIdx] = {
      ...tables[tIdx],
      rows: delMatch[2] && delMatch[3]
        ? tables[tIdx].rows.filter((r) => String(r[delMatch[2]]) !== delMatch[3].trim())
        : [],
    };
    return { ok: true, engine: "fgom21-sql", message: `Deleted ${before - tables[tIdx].rows.length} row(s)`, tables };
  }

  const insMatch = q.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
  if (insMatch) {
    const tIdx = tables.findIndex((t) => t.name.toLowerCase() === insMatch[1].toLowerCase());
    if (tIdx === -1) return { ok: false, engine: "fgom21-sql", message: `Table "${insMatch[1]}" not found.` };
    const cols = insMatch[2].split(",").map((c) => c.trim());
    const vals = insMatch[3].split(",").map((v) => v.trim().replace(/^['"]|['"]$/g, ""));
    const row: Record<string, string> = { id: String(Date.now()).slice(-4) };
    cols.forEach((c, idx) => { row[c] = vals[idx] ?? ""; });
    tables[tIdx] = { ...tables[tIdx], rows: [row, ...tables[tIdx].rows] };
    return { ok: true, engine: "fgom21-sql", message: `Inserted 1 row into ${tables[tIdx].name}`, tables };
  }

  return {
    ok: false,
    engine: "fgom21-sql",
    message: "Supported: SELECT * FROM <table> | INSERT INTO <table> (...) VALUES (...) | DELETE FROM <table> WHERE id='...'",
  };
}
