import React, { useState, useEffect } from "react";
import {
  Database,
  Plus,
  Trash2,
  Download,
  Copy,
  Check,
  Play,
  Table2,
  GitBranch,
  Terminal,
  Sparkles,
} from "lucide-react";
import { AppBuilderTable } from "../../types";
import { getOrInitPglite, runRealSqlQuery, SqlExecutionResult } from "../../services/pgliteService";

interface DatabaseStudioProps {
  projectId: string;
  title: string;
  isEn?: boolean;
  sqlSchema: string;
  tables: AppBuilderTable[];
  onChangeDatabase: (nextSql: string, nextTables: AppBuilderTable[]) => void;
}

export const DatabaseStudio: React.FC<DatabaseStudioProps> = ({
  projectId,
  title,
  isEn = false,
  sqlSchema,
  tables,
  onChangeDatabase,
}) => {
  const [subTab, setSubTab] = useState<"tables" | "sql" | "erd">("tables");
  const [pgReady, setPgReady] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});
  const [newTableName, setNewTableName] = useState("");
  const [newTableCols, setNewTableCols] = useState("id, title, status");
  const [sqlInput, setSqlInput] = useState("");
  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [runningSql, setRunningSql] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getOrInitPglite(projectId, sqlSchema, tables).then((db) => {
      if (alive && db) setPgReady(true);
    });
    return () => {
      alive = false;
    };
  }, [projectId]);

  const handleAddRow = async (tIdx: number) => {
    const nextTables = [...tables];
    const table = nextTables[tIdx];
    if (!table) return;
    const row: Record<string, string> = {};
    table.columns.forEach((col, i) => {
      row[col] = newRowDraft[`${tIdx}_${col}`]?.trim() || (i === 0 ? String(Date.now()).slice(-4) : "—");
    });
    nextTables[tIdx] = { ...table, rows: [row, ...table.rows] };
    onChangeDatabase(sqlSchema, nextTables);
    setNewRowDraft({});

    // Mirror insert into real PGlite PostgreSQL if active
    try {
      const db = await getOrInitPglite(projectId, sqlSchema, nextTables);
      if (db) {
        const cols = table.columns.map((c) => `"${c.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}"`).join(", ");
        const placeholders = table.columns.map((_, i) => `$${i + 1}`).join(", ");
        const vals = table.columns.map((c) => String(row[c] ?? ""));
        await db.query(
          `INSERT INTO "${table.name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}" (${cols}) VALUES (${placeholders}) ON CONFLICT DO NOTHING;`,
          vals
        );
      }
    } catch (_) {}
  };

  const handleDeleteRow = async (tIdx: number, rIdx: number) => {
    const nextTables = [...tables];
    const table = nextTables[tIdx];
    if (!table) return;
    const removed = table.rows[rIdx];
    nextTables[tIdx] = { ...table, rows: table.rows.filter((_, idx) => idx !== rIdx) };
    onChangeDatabase(sqlSchema, nextTables);

    try {
      const db = await getOrInitPglite(projectId, sqlSchema, nextTables);
      if (db && removed && table.columns[0]) {
        const pk = table.columns[0].replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
        await db.query(
          `DELETE FROM "${table.name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}" WHERE "${pk}" = $1;`,
          [String(removed[table.columns[0]] ?? "")]
        );
      }
    } catch (_) {}
  };

  const handleCreateTable = async () => {
    const cleanName = newTableName.trim().replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
    if (!cleanName) return;
    const cols = newTableCols
      .split(",")
      .map((c) => c.trim().replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase())
      .filter(Boolean);
    if (!cols.length) return;
    const ddl = `CREATE TABLE IF NOT EXISTS ${cleanName} (\n${cols.map((c, i) => `  ${c} TEXT${i === 0 ? " PRIMARY KEY" : ""}`).join(",\n")}\n);`;
    const nextSql = `${sqlSchema}\n\n${ddl}`.trim();
    const nextTables = [...tables, { name: cleanName, columns: cols, rows: [] }];
    onChangeDatabase(nextSql, nextTables);
    setNewTableName("");
    try {
      const db = await getOrInitPglite(projectId, nextSql, nextTables);
      if (db) await db.exec(ddl);
    } catch (_) {}
  };

  const handleRunSql = async () => {
    if (!sqlInput.trim() || runningSql) return;
    setRunningSql(true);
    try {
      const result = await runRealSqlQuery(projectId, sqlInput, tables, sqlSchema);
      setSqlResult(result);
      if (result.ok && result.tables) {
        onChangeDatabase(sqlSchema, result.tables);
      }
    } finally {
      setRunningSql(false);
    }
  };

  const exportFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1600);
  };

  const safeSlug = title.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, "-").slice(0, 28) || "fgom21";

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#07090b]">
      {/* Database Sub-Toolbar */}
      <div className="px-4 py-3 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 bg-[#0a0d12]">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-neutral-900 border border-neutral-800 p-1">
            {(
              [
                { id: "tables", icon: Table2, label: isEn ? `Tables (${tables.length})` : `الجداول (${tables.length})` },
                { id: "sql", icon: Terminal, label: isEn ? "SQL Console" : "محرر SQL" },
                { id: "erd", icon: GitBranch, label: isEn ? "Visual ERD" : "مخطط ERD" },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  subTab === id
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                    : "text-neutral-400 hover:text-neutral-100 border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              pgReady
                ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-300"
                : "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${pgReady ? "bg-emerald-400 animate-pulse" : "bg-cyan-400"}`} />
            {pgReady ? "PostgreSQL WASM (PGlite · IndexedDB)" : "FGOM21 Live DB"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => exportFile(`${safeSlug}-schema.sql`, sqlSchema, "text/sql")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[11px] font-bold text-neutral-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>SQL</span>
          </button>
          <button
            type="button"
            onClick={() => exportFile(`${safeSlug}-database.json`, JSON.stringify({ tables }, null, 2), "application/json")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[11px] font-bold text-neutral-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {subTab === "tables" && (
          <>
            {/* Create New Table Bar */}
            <div className="rounded-2xl border border-neutral-800 bg-[#0c1017] p-3.5 flex flex-wrap items-center gap-2">
              <input
                dir="ltr"
                type="text"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder={isEn ? "New table name (e.g. orders)" : "اسم جدول جديد (مثال: orders)"}
                className="px-3 py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs font-mono text-white outline-none focus:border-emerald-500 flex-1 min-w-[150px]"
              />
              <input
                dir="ltr"
                type="text"
                value={newTableCols}
                onChange={(e) => setNewTableCols(e.target.value)}
                placeholder="id, title, status"
                className="px-3 py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-300 outline-none focus:border-emerald-500 flex-1 min-w-[170px]"
              />
              <button
                type="button"
                onClick={handleCreateTable}
                disabled={!newTableName.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? "Create Table" : "إنشاء جدول"}</span>
              </button>
            </div>

            {tables.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-800 p-8 text-center text-xs text-neutral-400">
                {isEn ? "No tables yet. Create a table above or ask the AI builder to add one." : "لا توجد جداول بعد. أنشئ جدولاً بالأعلى أو اطلب من الباني إضافة قاعدة بيانات."}
              </div>
            ) : (
              tables.map((table, tIdx) => (
                <div key={table.name} className="rounded-2xl border border-neutral-800 bg-[#0c1017] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center justify-between bg-[#0f141d]">
                    <div className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-mono text-xs font-extrabold text-emerald-300" dir="ltr">
                        public.{table.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-400">
                      {table.rows.length} {isEn ? "rows" : "سجل"}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-neutral-950/70 text-neutral-400 font-mono">
                        <tr>
                          {table.columns.map((col) => (
                            <th key={col} className="px-3 py-2 text-start font-bold border-b border-neutral-800">
                              {col}
                            </th>
                          ))}
                          <th className="px-3 py-2 w-10 border-b border-neutral-800" />
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-neutral-800/60 hover:bg-white/[0.02]">
                            {table.columns.map((col) => (
                              <td key={col} className="px-3 py-2 text-neutral-200">
                                {String(row[col] ?? "")}
                              </td>
                            ))}
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(tIdx, rIdx)}
                                className="p-1 rounded-md hover:bg-red-500/20 text-neutral-500 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-neutral-950/60">
                          {table.columns.map((col) => (
                            <td key={col} className="px-2 py-1.5">
                              <input
                                type="text"
                                value={newRowDraft[`${tIdx}_${col}`] || ""}
                                onChange={(e) =>
                                  setNewRowDraft((prev) => ({ ...prev, [`${tIdx}_${col}`]: e.target.value }))
                                }
                                placeholder={col}
                                className="w-full px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-100 outline-none focus:border-emerald-500"
                              />
                            </td>
                          ))}
                          <td className="px-2 py-1.5">
                            <button
                              type="button"
                              onClick={() => handleAddRow(tIdx)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                              title={isEn ? "Add Row" : "إضافة صف"}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {subTab === "sql" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-[#0b0f17] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-300 font-mono flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  PostgreSQL WASM Query Runner
                </span>
                <button
                  type="button"
                  onClick={() => setSqlInput(`SELECT * FROM ${tables[0]?.name || "records"};`)}
                  className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                >
                  {isEn ? "Sample SELECT" : "مثال SELECT"}
                </button>
              </div>
              <textarea
                dir="ltr"
                rows={4}
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                placeholder={`SELECT * FROM ${tables[0]?.name || "records"};`}
                className="w-full p-3 rounded-xl bg-[#06080c] border border-neutral-800 font-mono text-xs text-emerald-200 outline-none focus:border-emerald-500 resize-y"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRunSql}
                  disabled={runningSql || !sqlInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 text-xs font-extrabold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isEn ? "Execute SQL" : "تشغيل الاستعلام"}</span>
                </button>
              </div>
              {sqlResult && (
                <div
                  className={`rounded-xl p-3 text-xs font-mono border ${
                    sqlResult.ok
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                      : "bg-red-500/10 border-red-500/30 text-red-300"
                  }`}
                >
                  <div className="mb-1.5 font-bold">{sqlResult.message}</div>
                  {sqlResult.rows && sqlResult.columns && sqlResult.rows.length > 0 && (
                    <div className="overflow-x-auto max-h-52">
                      <table className="w-full text-[11px] text-start">
                        <thead>
                          <tr>
                            {sqlResult.columns.map((c) => (
                              <th key={c} className="pe-3 pb-1 text-neutral-400">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sqlResult.rows.slice(0, 20).map((r, i) => (
                            <tr key={i} className="border-t border-white/5">
                              {sqlResult.columns!.map((c) => (
                                <td key={c} className="pe-3 py-1 text-neutral-100">
                                  {String(r[c] ?? "")}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Generated Schema Viewer */}
            {sqlSchema && (
              <div className="rounded-2xl border border-neutral-800 bg-[#06080c] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-neutral-300">database/schema.sql</span>
                  <button
                    type="button"
                    onClick={() => copyText("schema", sqlSchema)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] font-bold text-neutral-200 cursor-pointer"
                  >
                    {copied === "schema" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copied === "schema" ? (isEn ? "Copied" : "تم النسخ") : (isEn ? "Copy" : "نسخ")}</span>
                  </button>
                </div>
                <pre dir="ltr" className="p-4 text-xs font-mono text-emerald-200/90 overflow-x-auto leading-6">
                  {sqlSchema}
                </pre>
              </div>
            )}
          </div>
        )}

        {subTab === "erd" && (
          <div className="rounded-2xl border border-neutral-800 bg-[#06080c] p-6 overflow-x-auto">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-white">
                  {isEn ? "Visual Entity-Relationship Diagram (ERD)" : "المخطط المرئي للجداول والعلاقات (Visual ERD)"}
                </h4>
                <p className="text-[11px] text-neutral-400">
                  {isEn ? "Auto-mapped from your live PostgreSQL schema" : "مُستخرج تلقائياً من جداول قاعدة البيانات الحية"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-6 py-4" dir="ltr">
              {tables.map((t, idx) => (
                <div key={t.name} className="relative flex items-center gap-6">
                  <div className="w-56 rounded-2xl border border-emerald-500/35 bg-[#0c111b] shadow-xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-emerald-500/15 border-b border-emerald-500/25 flex items-center justify-between">
                      <span className="font-mono text-xs font-extrabold text-emerald-300">{t.name}</span>
                      <span className="text-[10px] font-mono text-cyan-300">{t.rows.length} rows</span>
                    </div>
                    <div className="divide-y divide-white/5">
                      {t.columns.map((col, cIdx) => (
                        <div key={col} className="px-3.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
                          <span className={cIdx === 0 ? "text-amber-300 font-bold" : "text-neutral-200"}>
                            {cIdx === 0 ? "🔑 " : "• "}
                            {col}
                          </span>
                          <span className="text-[10px] text-neutral-500">{cIdx === 0 ? "PK · TEXT" : "TEXT"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {idx < tables.length - 1 && (
                    <div className="hidden md:flex items-center text-cyan-400/60 font-mono text-xs">
                      <span className="w-8 h-[2px] bg-gradient-to-r from-emerald-500/60 to-cyan-400/60" />
                      <span className="px-1 text-[10px]">1:N</span>
                      <span className="w-8 h-[2px] bg-gradient-to-r from-cyan-400/60 to-emerald-500/60" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
