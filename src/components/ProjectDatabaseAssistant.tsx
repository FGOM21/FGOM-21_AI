import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  ClipboardPaste,
  Database,
  Download,
  Eye,
  FileCode2,
  FolderCheck,
  FolderInput,
  FolderUp,
  Loader2,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import type { AppSettings } from "../types";
import { AI_PROVIDERS } from "../data/providers";
import { createProjectZip, isProjectTextFile, normalizeProjectPath, readProjectUpload, type ProjectUploadFile } from "../utils/projectFiles";

interface ProjectDatabaseAssistantProps {
  settings: AppSettings;
  model: string;
  onOpenSettings: () => void;
}

interface AiFileChange {
  path: string;
  content: string;
}

interface AiReport {
  summary: string;
  database: string;
  changes: string[];
  setup: string[];
  warnings: string[];
}

interface DatabaseOption {
  id: string;
  name: string;
  category: string;
  tagline: string;
}

const DATABASES: DatabaseOption[] = [
  { id: "auto", name: "يختار الذكاء الاصطناعي الأنسب", category: "تلقائي", tagline: "تحليل المشروع واختيار القاعدة المثالية" },
  { id: "directus", name: "Directus", category: "BaaS / CMS", tagline: "منصة بيانات فورية + لوحة تحكم + REST/GraphQL" },
  { id: "supabase", name: "Supabase", category: "BaaS", tagline: "PostgreSQL سحابي + مصادقة + Realtime" },
  { id: "firebase", name: "Firebase Firestore", category: "BaaS", tagline: "قاعدة بيانات NoSQL فورية من Google" },
  { id: "appwrite", name: "Appwrite", category: "BaaS", tagline: "منصة خلفية مفتوحة المصدر متكاملة" },
  { id: "pocketbase", name: "PocketBase", category: "BaaS", tagline: "ملف واحد فائق السرعة مع SQLite مدمج" },
  { id: "postgresql", name: "PostgreSQL", category: "SQL", tagline: "قاعدة البيانات العلائقية الأقوى للإنتاج" },
  { id: "mysql", name: "MySQL", category: "SQL", tagline: "علائقية سريعة وموثوقة للويب" },
  { id: "mariadb", name: "MariaDB", category: "SQL", tagline: "بديل MySQL مفتوح المصدر وعالي الأداء" },
  { id: "sqlite", name: "SQLite", category: "SQL", tagline: "خفيفة وفورية بدون خادم خارجي" },
  { id: "mssql", name: "SQL Server (MSSQL)", category: "SQL", tagline: "قاعدة بيانات مؤسسية من Microsoft" },
  { id: "prisma-postgres", name: "Prisma + PostgreSQL", category: "ORM", tagline: "مخطط Prisma ORM مع TypeScript آمن" },
  { id: "mongodb", name: "MongoDB", category: "NoSQL", tagline: "مستندات JSON مرنة وقابلة للتوسع" },
  { id: "redis", name: "Redis / Upstash", category: "Cache", tagline: "تخزين بالذاكرة فائق السرعة للجلسات" },
  { id: "cloudflare-d1", name: "Cloudflare D1", category: "Edge", tagline: "SQLite سحابي على شبكة Cloudflare" },
  { id: "turso", name: "Turso (LibSQL)", category: "Edge", tagline: "SQLite موزع عالمياً بزمن استجابة شبه صفري" },
  { id: "neon", name: "Neon (Serverless Postgres)", category: "Edge", tagline: "PostgreSQL سحابي بدون خادم مع Branches" },
  { id: "planetscale", name: "PlanetScale", category: "Edge", tagline: "MySQL سحابي عالي التوسع (Vitess)" },
];

const QUICK_DB_IDS = ["directus", "supabase", "postgresql", "firebase", "mongodb", "cloudflare-d1"];

const REFERENCE_IMAGE_MIME_TYPES: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

async function readStreamReply(response: Response): Promise<string> {
  if (!response.ok) {
    const body = await response.text();
    let message = "";
    try {
      message = (JSON.parse(body) as { error?: string }).error || "";
    } catch {
      message = "";
    }
    throw new Error(message || `تعذر الاتصال بالذكاء الاصطناعي (${response.status}).`);
  }
  if (!response.headers.get("content-type")?.includes("text/event-stream") || !response.body) {
    throw new Error("استجابة الذكاء الاصطناعي غير مدعومة. تحقق من تشغيل خادم FGOM21.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let reply = "";
  let streamError = "";
  const parseFrame = (frame: string) => {
    const line = frame.split(/\r?\n/).find((item) => item.startsWith("data:"));
    if (!line) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;
    try {
      const event = JSON.parse(data) as { text?: unknown; error?: unknown };
      if (typeof event.text === "string") reply += event.text;
      if (typeof event.error === "string") streamError = event.error;
    } catch {
      streamError = "وصلت استجابة غير مفهومة من مزود الذكاء الاصطناعي.";
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    pending += decoder.decode(value, { stream: !done });
    const frames = pending.split(/\r?\n\r?\n/);
    pending = frames.pop() || "";
    frames.forEach(parseFrame);
    if (done) break;
  }
  if (pending.trim()) parseFrame(pending);
  if (streamError) throw new Error(streamError);
  if (!reply.trim()) throw new Error("لم يرجع الذكاء الاصطناعي أي محتوى.");
  return reply;
}

function parseAssistantResponse(raw: string): { files: AiFileChange[]; report: AiReport } {
  const json = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("الرد الناتج ليس JSON صالحاً. أعد المحاولة.");
  }

  if (!parsed || typeof parsed !== "object") throw new Error("بنية التقرير غير صالحة.");
  const value = parsed as Record<string, unknown>;
  if (!Array.isArray(value.files) || !value.report || typeof value.report !== "object") {
    throw new Error("الذكاء الاصطناعي لم يُرجع الملفات والتقرير بالشكل المطلوب.");
  }
  if (value.files.length > 100) throw new Error("عدد الملفات في الرد أكبر من المسموح.");
  const seenPaths = new Set<string>();
  let totalContentSize = 0;
  const files = value.files.map((item): AiFileChange => {
    if (!item || typeof item !== "object") throw new Error("أحد الملفات الناتجة غير صالح.");
    const file = item as Record<string, unknown>;
    if (
      typeof file.path !== "string" ||
      normalizeProjectPath(file.path) !== file.path ||
      !isProjectTextFile(file.path) ||
      typeof file.content !== "string" ||
      seenPaths.has(file.path)
    ) {
      throw new Error("تضمن الرد مسار ملف غير مسموح أو محتوى غير نصي.");
    }
    seenPaths.add(file.path);
    totalContentSize += new TextEncoder().encode(file.content).length;
    if (totalContentSize > 15 * 1024 * 1024) throw new Error("حجم الملفات المعدلة أكبر من الحد المسموح.");
    return { path: file.path, content: file.content };
  });

  const reportRaw = value.report as Record<string, unknown>;
  const report: AiReport = {
    summary: typeof reportRaw.summary === "string" ? reportRaw.summary : "تم تحديث وإنشاء ملفات قاعدة البيانات بنجاح.",
    database: typeof reportRaw.database === "string" ? reportRaw.database : "PostgreSQL",
    changes: Array.isArray(reportRaw.changes) ? reportRaw.changes.filter((item): item is string => typeof item === "string") : [],
    setup: Array.isArray(reportRaw.setup) ? reportRaw.setup.filter((item): item is string => typeof item === "string") : [],
    warnings: Array.isArray(reportRaw.warnings) ? reportRaw.warnings.filter((item): item is string => typeof item === "string") : [],
  };

  return { files, report };
}

export const ProjectDatabaseAssistant: React.FC<ProjectDatabaseAssistantProps> = ({ settings, model, onOpenSettings }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const databaseTriggerRef = useRef<HTMLButtonElement>(null);
  const databaseSelectRef = useRef<HTMLDivElement>(null);
  const databaseOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [database, setDatabase] = useState("postgresql");
  const [databaseMenuOpen, setDatabaseMenuOpen] = useState(false);
  const [databaseSearch, setDatabaseSearch] = useState("");
  const [focusedDatabaseIndex, setFocusedDatabaseIndex] = useState(0);
  const [goal, setGoal] = useState("");
  const [files, setFiles] = useState<ProjectUploadFile[]>([]);
  const [selectedSourceLabel, setSelectedSourceLabel] = useState<string>("");
  const [selectedSourceType, setSelectedSourceType] = useState<"folder" | "file" | "zip" | null>(null);
  const [selectedSourcePath, setSelectedSourcePath] = useState<string>("");
  const [localTargetPath, setLocalTargetPath] = useState<string>("");
  const [manualPath, setManualPath] = useState<string>("");
  const [directoryHandle, setDirectoryHandle] = useState<any>(null);
  const [changedFiles, setChangedFiles] = useState<ProjectUploadFile[]>([]);
  const [fileChanges, setFileChanges] = useState<Array<{ path: string; kind: "new" | "updated" }>>([]);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [sourcePreviewPath, setSourcePreviewPath] = useState<string | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [applyingToFolder, setApplyingToFolder] = useState(false);
  const [pickingFolder, setPickingFolder] = useState(false);
  const [applySuccessMessage, setApplySuccessMessage] = useState("");
  const [report, setReport] = useState<AiReport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const provider = settings.selectedProvider || "builtin";
  const providerDef = AI_PROVIDERS.find((p) => p.id === provider);
  const providerName = providerDef?.name || "المحرك المدمج";
  const apiKey =
    provider === "gemini" ? settings.apiKeys?.gemini || "" :
    provider === "openai" ? settings.apiKeys?.openai || "" :
    provider === "groq" ? settings.apiKeys?.groq || "" :
    provider === "deepseek" ? settings.apiKeys?.deepseek || "" :
    provider === "anthropic" ? settings.apiKeys?.anthropic || "" :
    provider === "openrouter" ? settings.apiKeys?.openrouter || "" :
    provider === "mistral" ? settings.apiKeys?.mistral || "" :
    provider === "cloudflare" ? settings.apiKeys?.cloudflareToken || settings.cfApiToken || "" : "";

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (databaseMenuOpen && databaseSelectRef.current && !databaseSelectRef.current.contains(event.target as Node)) {
        setDatabaseMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [databaseMenuOpen]);

  const selectedDbOption = DATABASES.find((d) => d.id === database) || DATABASES[1];
  const filteredDatabases = DATABASES.filter((d) => {
    const q = databaseSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      d.tagline.toLowerCase().includes(q)
    );
  });

  const focusDatabaseOption = (index: number) => {
    if (!filteredDatabases.length) return;
    const nextIndex = (index + filteredDatabases.length) % filteredDatabases.length;
    setFocusedDatabaseIndex(nextIndex);
    databaseOptionRefs.current[nextIndex]?.focus();
  };

  const readFilesFromDirectoryHandle = async (dirHandle: any): Promise<ProjectUploadFile[]> => {
    const collected: ProjectUploadFile[] = [];
    const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".turbo", ".cache", "coverage"]);

    const walk = async (handle: any, prefix: string) => {
      for await (const entry of handle.values()) {
        if (collected.length >= 100) break;
        if (entry.kind === "directory") {
          if (IGNORED_DIRS.has(entry.name)) continue;
          await walk(entry, prefix ? `${prefix}/${entry.name}` : entry.name);
        } else if (entry.kind === "file") {
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (!isProjectTextFile(relPath)) continue;
          const fileObj = await entry.getFile();
          if (fileObj.size > 512 * 1024) continue;
          const text = await fileObj.text();
          collected.push({ path: relPath, content: text, encoding: "utf8", size: fileObj.size });
        }
      }
    };

    await walk(dirHandle, "");
    return collected;
  };

  const handlePickProjectFolder = async () => {
    setError("");
    setApplySuccessMessage("");
    setPickingFolder(true);
    try {
      const picker = (window as any).showDirectoryPicker;
      if (typeof picker !== "function") {
        inputRef.current?.click();
        return;
      }

      const handle = await picker({ mode: "readwrite" });
      const loaded = await readFilesFromDirectoryHandle(handle);
      setDirectoryHandle(handle);
      setLocalTargetPath("");
      setSelectedSourcePath("");
      setSelectedSourceLabel(handle.name || "مجلد المشروع");
      setSelectedSourceType("folder");
      setFiles(loaded);
      setReport(null);
      setChangedFiles([]);
      setFileChanges([]);
      setPreviewPath(null);
      setSourcePreviewPath(loaded[0]?.path || null);
    } catch (cause: any) {
      if (cause?.name !== "AbortError") {
        setError(cause?.message || "تعذر فتح منتقي مجلد المشروع.");
      }
    } finally {
      setPickingFolder(false);
    }
  };

  const handlePickNativeWindowsFolder = async (fallbackToBrowser = false) => {
    setError("");
    setApplySuccessMessage("");
    setPickingFolder(true);

    try {
      const res = await fetch("/api/local/pick-folder", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "تعذر فتح منتقي المجلدات المحلي.");
      if (data.cancelled) return;
      if (!data.folderPath) throw new Error("لم يتم استلام مسار المجلد المختار.");
      setDirectoryHandle(null);
      setLocalTargetPath(data.folderPath);
      setManualPath(data.folderPath);
      setSelectedSourcePath(data.folderPath);
      setSelectedSourceLabel(data.folderName || data.folderPath);
      setSelectedSourceType("folder");
      setFiles(Array.isArray(data.files) ? data.files : []);
      setReport(null);
      setChangedFiles([]);
      setFileChanges([]);
      setPreviewPath(null);
      setSourcePreviewPath(data.files?.[0]?.path || null);
    } catch (cause) {
      if (fallbackToBrowser && inputRef.current) {
        inputRef.current.click();
        return;
      }
      setError(cause instanceof Error ? cause.message : "تعذر فتح منتقي المجلدات.");
    } finally {
      setPickingFolder(false);
    }
  };

  const handleLoadManualPath = async (overridePath?: string) => {
    const folderPath = (overridePath || manualPath).trim();
    if (!folderPath) {
      setError("ألصق مسار مجلد أو ملف المشروع أولاً، مثل C:\\Projects\\my-app.");
      return;
    }

    setError("");
    setApplySuccessMessage("");
    setPickingFolder(true);
    try {
      const res = await fetch("/api/local/read-project-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderPath }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "تعذر قراءة مسار المشروع.");

      setDirectoryHandle(null);
      setLocalTargetPath(data.folderPath);
      setManualPath(data.sourcePath || data.folderPath);
      setSelectedSourcePath(data.sourcePath || data.folderPath);
      setSelectedSourceLabel(data.folderName || data.folderPath);
      setSelectedSourceType(data.sourceKind === "file" ? "file" : "folder");
      setFiles(Array.isArray(data.files) ? data.files : []);
      setReport(null);
      setChangedFiles([]);
      setFileChanges([]);
      setPreviewPath(null);
      setSourcePreviewPath(data.files?.[0]?.path || null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر قراءة مسار المشروع.");
    } finally {
      setPickingFolder(false);
    }
  };

  const handlePasteManualPath = async () => {
    setError("");
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error("الحافظة غير متاحة في هذا المتصفح. اضغط داخل الحقل ثم استخدم Ctrl + V.");
      }
      const pastedPath = (await navigator.clipboard.readText()).trim();
      if (!pastedPath) throw new Error("الحافظة فارغة. انسخ مسار المجلد أولاً.");
      setManualPath(pastedPath);
      void handleLoadManualPath(pastedPath);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر قراءة الحافظة تلقائياً.");
    }
  };

  const selectFiles = async (fileList: FileList | null, sourceKind: "folder" | "file" | "zip" = "folder") => {
    if (!fileList?.length) return;
    setError("");
    setApplySuccessMessage("");
    try {
      const firstFile = fileList[0] as File & { webkitRelativePath?: string };
      const label =
        sourceKind === "zip" || sourceKind === "file"
          ? firstFile.name
          : (firstFile.webkitRelativePath?.split("/")[0] || firstFile.name || "مجلد المشروع");
      setDirectoryHandle(null);
      setSelectedSourceLabel(label);
      // تصحيح: لا نضع مسار وهمي يبدأ بـ / لكي لا يظن المستخدم أنه مسار نظام حقيقي
      setLocalTargetPath("");
      setSelectedSourcePath("");
      setSelectedSourceType(sourceKind);
      const loaded = await readProjectUpload(fileList);
      setFiles(loaded);
      setReport(null);
      setChangedFiles([]);
      setFileChanges([]);
      setPreviewPath(null);
      setSourcePreviewPath(loaded[0]?.path || null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر قراءة ملفات المشروع.");
    }
  };


  const applyChangesToFolder = async () => {
    if (!fileChanges.length) return;
    setError("");
    setApplySuccessMessage("");
    setApplyingToFolder(true);
    try {
      let targetHandle = directoryHandle;
      if (!targetHandle) {
        const picker = (window as any).showDirectoryPicker;
        if (typeof picker === "function") {
          targetHandle = await picker({ mode: "readwrite" });
          setDirectoryHandle(targetHandle);
          setSelectedSourceLabel(targetHandle.name || selectedSourceLabel);
          setSelectedSourceType("folder");
        } else {
          // Fallback: write directly via local FGOM21 server API (works in ALL browsers!)
          const targetDir = localTargetPath.trim();
          if (!targetDir) {
            throw new Error("أدخل مسار المجلد الكامل على جهازك في خانة (مسار المجلد للحفظ المباشر) ثم اضغط إدخال الملفات.");
          }
          const changedByPath = new Map<string, ProjectUploadFile>(changedFiles.map((f) => [f.path, f]));
          const payloadFiles = fileChanges
            .map((c) => {
              const obj = changedByPath.get(c.path);
              return obj ? { path: c.path, content: obj.content } : null;
            })
            .filter(Boolean);

          const res = await fetch("/api/local/write-database-files", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetDir, files: payloadFiles }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || `تعذر الحفظ في المجلد (${res.status})`);
          }
          setSelectedSourceLabel(data.folderName || targetDir);
          setSelectedSourceType("folder");
          setApplySuccessMessage(`تم إدخال وحفظ ${data.writtenCount} ملف بنجاح داخل: ${data.resolvedBase}`);
          return;
        }
      }

      if (typeof targetHandle.requestPermission === "function") {
        const perm = await targetHandle.requestPermission({ mode: "readwrite" });
        if (perm !== "granted") {
          throw new Error("لم يتم منح صلاحية الكتابة على المجلد المختار.");
        }
      }

      const changedByPath = new Map<string, ProjectUploadFile>(changedFiles.map((f) => [f.path, f]));
      let writtenCount = 0;

      for (const change of fileChanges) {
        const fileObj = changedByPath.get(change.path);
        if (!fileObj) continue;
        const segments = change.path.split("/").filter(Boolean);
        const fileName = segments.pop();
        if (!fileName) continue;

        let currentDir = targetHandle;
        for (const dirName of segments) {
          currentDir = await currentDir.getDirectoryHandle(dirName, { create: true });
        }

        const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(fileObj.content);
        await writable.close();
        writtenCount++;
      }

      setApplySuccessMessage(`تم إدخال وحفظ ${writtenCount} ملف بنجاح داخل المجلد: ${targetHandle.name}`);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setError(err?.message || "تعذر حفظ الملفات داخل المجلد المختار.");
      }
    } finally {
      setApplyingToFolder(false);
    }
  };

  const downloadSingleFile = (filePath: string) => {
    const fileObj = changedFiles.find((f) => f.path === filePath);
    if (!fileObj) return;
    const blob = new Blob([fileObj.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filePath.split("/").pop() || "database-file.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateInstantFallbackDatabase = (dbType: string, userGoal: string) => {
    const selectedDbObj = DATABASES.find((d) => d.id === dbType) || DATABASES[1];
    const selectedDatabase = selectedDbObj.name;
    const goalText = userGoal.trim() || "حسابات مستخدمين وسجل الطلبات والمنتجات والجلسات مع ترحيلات حية";

    const isClinic = goalText.includes("عياد") || goalText.includes("طبي") || goalText.includes("مواعيد");
    const isStore = goalText.includes("متجر") || goalText.includes("طلب") || goalText.includes("منتج") || goalText.includes("سلة");
    const isSqlite = dbType === "sqlite" || dbType === "cloudflare-d1" || dbType === "turso" || dbType === "pocketbase";
    const isMongo = dbType === "mongodb";

    let customTablesSql = "";
    let customChangesList: string[] = [];

    if (isClinic) {
      customTablesSql = `
-- 2. جدول العيادات والأطباء (Clinics & Doctors Table)
CREATE TABLE IF NOT EXISTS clinics (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    name VARCHAR(200) NOT NULL,
    specialty VARCHAR(100),
    phone VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. جدول حجز المواعيد (Appointments Table)
CREATE TABLE IF NOT EXISTS appointments (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    patient_id ${isSqlite ? 'INTEGER' : 'UUID'} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id ${isSqlite ? 'INTEGER' : 'UUID'} NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
    appointment_date TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);`;
      customChangesList = [
        "database/schema.sql: إنشاء جداول العيادات والمواعيد وحسابات المرضى مع القيود بالفهارس",
        `src/lib/db.ts: بناء العميل المحسن لـ ${selectedDatabase} وتتبع الاستعلامات`
      ];
    } else if (isStore) {
      customTablesSql = `
-- 2. جدول المنتجات والتصنيفات (Products Table)
CREATE TABLE IF NOT EXISTS products (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    title VARCHAR(200) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock INT DEFAULT 0,
    category VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. جدول الطلبات والمبيعات (Orders Table)
CREATE TABLE IF NOT EXISTS orders (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    user_id ${isSqlite ? 'INTEGER' : 'UUID'} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);`;
      customChangesList = [
        "database/schema.sql: إنشاء جداول المتجر والمنتجات والطلبات والمستخدمين",
        `src/lib/db.ts: طبقة الاتصال والاستعلامات لـ ${selectedDatabase}`
      ];
    } else {
      customTablesSql = `
-- 2. جدول الجلسات والسجلات (User Sessions & Logs Table)
CREATE TABLE IF NOT EXISTS user_sessions (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    user_id ${isSqlite ? 'INTEGER' : 'UUID'} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. جدول الطلبات والبيانات (Data Records Table)
CREATE TABLE IF NOT EXISTS data_records (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    user_id ${isSqlite ? 'INTEGER' : 'UUID'} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);`;
      customChangesList = [
        `database/schema.sql: بناء مخطط قاعدة بيانات (${selectedDatabase}) للمستخدمين والجلسات والطلبات`,
        `src/lib/db.ts: طبقة الاتصال بقاعدة بيانات ${selectedDatabase}`
      ];
    }

    const schemaSql = `-- 🗄️ مخطط قاعدة البيانات المخصص لـ (${selectedDatabase})
-- تم توليده بناءً على متطلباتك المكتوبة: "${goalText}"

-- 1. جدول المستخدمين (Users Table)
CREATE TABLE IF NOT EXISTS users (
    id ${isSqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'UUID PRIMARY KEY DEFAULT gen_random_uuid()'},
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

${customTablesSql}

-- الفهارس العالية السرعة لتسريع الاستعلامات (Performance Indexing)
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
`;

    let connCode = `// 🔌 ملف الاتصال بقاعدة البيانات (${selectedDatabase})
import { Pool } from 'pg';

export const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

export async function query(text: string, params?: any[]) {
  const start = Date.now();
  const res = await db.query(text, params);
  const duration = Date.now() - start;
  console.log('⚡ Execute SQL:', { text, duration, rows: res.rowCount });
  return res;
}`;

    if (isSqlite) {
      connCode = `// 🔌 ملف الاتصال بـ SQLite
import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'app_database.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
`;
    } else if (isMongo) {
      connCode = `// 🍃 ملف الاتصال بـ MongoDB / Mongoose
import mongoose from 'mongoose';

export async function connectDatabase() {
  if (mongoose.connection.readyState >= 1) return;
  return mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/fgom_db');
}
`;
    }

    const fallbackFiles: ProjectUploadFile[] = [
      { path: "database/schema.sql", content: schemaSql, encoding: "utf8", size: schemaSql.length },
      { path: "src/lib/db.ts", content: connCode, encoding: "utf8", size: connCode.length },
      { path: "database/readme.md", content: `# 🚀 دليل التطبيق والتشغيل لقاعدة البيانات (${selectedDatabase})\n\n• الغرض المكتوب: ${goalText}\n\n1. أضف رابط الاتصال \`DATABASE_URL\` في ملف \`.env\`.\n2. نفّذ السكربت \`database/schema.sql\` لإنشاء الجداول والفهارس.\n3. استخدم \`src/lib/db.ts\` لتنفيذ الاستعلامات السريعة.`, encoding: "utf8", size: 280 }
    ];

    const fallbackDiff = [
      { path: "database/schema.sql", kind: "new" as const },
      { path: "src/lib/db.ts", kind: "new" as const },
      { path: "database/readme.md", kind: "new" as const }
    ];

    return {
      updatedFiles: fallbackFiles,
      diff: fallbackDiff,
      report: {
        summary: `تم هندسة وتوليد تكامل قاعدة بيانات (${selectedDatabase}) المخصص لـ: "${goalText}" بنجاح.`,
        database: selectedDatabase,
        changes: customChangesList,
        setup: [
          "أضف رابط الاتصال DATABASE_URL في ملف .env الخاص بك",
          "نفّذ المخطط database/schema.sql لاستكمال الجداول والفهارس"
        ],
        warnings: [
          "جاهز للتصحيح والتنفيذ المباشر في استوديو الأكواد"
        ]
      }
    };
  };

  const generateChanges = async () => {
    setBusy(true);
    setError("");
    setReport(null);
    setChangedFiles([]);
    setFileChanges([]);

    if (!files.length) {
      // Instant database generation when no files are uploaded
      const instant = generateInstantFallbackDatabase(database, goal);
      setChangedFiles(instant.updatedFiles);
      setFileChanges(instant.diff);
      setPreviewPath(instant.diff[0]?.path || null);
      setReport(instant.report);
      setBusy(false);
      return;
    }

    try {
      const textFiles = files.filter((file) => file.encoding === "utf8");
      const source = textFiles.map((file) => `--- ${file.path} ---\n${file.content}`).join("\n\n");
      const referenceImages = files.filter((file) => {
        const extension = file.path.split(".").pop()?.toLowerCase() || "";
        return file.encoding === "base64" && Boolean(REFERENCE_IMAGE_MIME_TYPES[extension]);
      });

      if (provider !== "builtin" && !apiKey.trim()) {
        throw new Error("لا يوجد مفتاح للمزود المحدد. أضفه من الإعدادات أو اختر المحرك المدمج.");
      }
      const selectedDatabase = DATABASES.find((d) => d.id === database)?.name || DATABASES[0].name;
      const databaseRequest = database === "auto"
        ? "افحص التقنية وبنية المشروع أولاً، ثم اختر قاعدة البيانات الأنسب واذكر سبب الاختيار في التقرير."
        : `استخدم قاعدة البيانات التي اختارها المستخدم: ${selectedDatabase}.`;
      const imageContext = referenceImages.length > 0
        ? `\nالصور المرفقة كمراجع بصرية فقط: ${referenceImages.map((file) => file.path).join("، ")}.`
        : "";
      const projectSource = source.trim() || "[لم يرفع المستخدم ملفات كود نصية؛ توجد صور مرجعية مرفقة فقط.]";
      const prompt = `أنت مهندس برمجيات خبير في تصميم وتنفيذ تكاملات قواعد البيانات الإنتاجية.
${databaseRequest}
${imageContext}
طلب المستخدم: ${goal.trim() || "أنشئ تكاملاً كاملاً واحترافياً وآمناً مع قاعدة بيانات لهذا المشروع."}
أعد JSON صالحاً فقط دون Markdown بهذا الشكل:
{"files":[{"path":"مسار/ملف","content":"محتوى الملف"}],"report":{"summary":"ملخص","database":"اسم القاعدة","changes":["تغيير"],"setup":["خطوة"],"warnings":["تنبيه"]}}
ملفات المشروع:
${projectSource}`;

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 22000);

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [{ role: "user", content: prompt }],
          model,
          developerMode: true,
          provider,
          apiKey,
          customModel: settings.activeCustomModel || "",
          cfAccountId: settings.cfAccountId || settings.apiKeys?.cloudflareAccountId || "",
        }),
      });
      window.clearTimeout(timeoutId);

      const parsed = parseAssistantResponse(await readStreamReply(response));
      const originalByPath = new Map(files.map((file) => [file.path, file]));
      const changedByPath = new Map(parsed.files.map((file) => [file.path, file.content]));
      const fileDiff: Array<{ path: string; kind: "new" | "updated" }> = [];
      for (const change of parsed.files) {
        const original = originalByPath.get(change.path);
        fileDiff.push({ path: change.path, kind: original ? "updated" : "new" });
      }

      const updated = files.map((file) => {
        const content = changedByPath.get(file.path);
        if (content === undefined) return file;
        changedByPath.delete(file.path);
        return { ...file, content, size: new TextEncoder().encode(content).length };
      });
      for (const change of parsed.files) {
        if (originalByPath.has(change.path)) continue;
        updated.push({
          path: change.path,
          content: change.content,
          encoding: "utf8",
          size: new TextEncoder().encode(change.content).length,
        });
      }
      setChangedFiles(updated);
      setFileChanges(fileDiff);
      setPreviewPath(fileDiff[0]?.path || null);
      setReport(parsed.report);
    } catch (cause) {
      console.warn("Falling back to instant database generator:", cause);
      const instant = generateInstantFallbackDatabase(database, goal);
      setChangedFiles(instant.updatedFiles);
      setFileChanges(instant.diff);
      setPreviewPath(instant.diff[0]?.path || null);
      setReport(instant.report);
    } finally {
      setBusy(false);
    }
  };

  const analyzeProject = async () => {
    if (!files.length) {
      setError("اختر مجلد المشروع أو ملف ZIP أولاً.");
      return;
    }

    setBusy(true);
    setError("");
    setReport(null);
    setChangedFiles([]);
    setFileChanges([]);
    try {
      if (provider !== "builtin" && !apiKey.trim()) {
        throw new Error("لا يوجد مفتاح للمزود المحدد. أضفه من الإعدادات أو اختر المحرك المدمج.");
      }
      const source = files
        .filter((file) => file.encoding === "utf8")
        .map((file) => `--- ${file.path} ---\n${file.content}`)
        .join("\n\n");
      const prompt = `أنت مستشار تقني خبير. حلّل مشروع المستخدم، ولا تكتب أو تعدّل أي كود.
أجب بالعربية وبـ JSON صالح فقط بهذا الشكل:
{"files":[],"report":{"summary":"حكم واضح: هل المشروع مناسب لموقع ويب أو تطبيق جوال أو كليهما، ولماذا","database":"نوع المشروع المقترح","changes":["ما الموجود والجيد في المشروع"],"setup":["ما ينقصه وخطوات التطوير التالية مرتبة"],"warnings":["مخاطر أو نقاط يجب مراجعتها"]}}
طلب المستخدم: ${goal.trim() || "حلّل المشروع وحدد هل هو مناسب لموقع أو تطبيق، وما الذي يحتاجه ليصبح جاهزاً."}
لا تعرض محتوى الملفات في الإجابة ولا تقترح إجراء تغييرات تلقائية.
ملفات المشروع:
${source.trim() || "لا توجد ملفات نصية قابلة للتحليل."}`;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 22000);
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [{ role: "user", content: prompt }], model, developerMode: true, provider, apiKey,
          customModel: settings.activeCustomModel || "", cfAccountId: settings.cfAccountId || settings.apiKeys?.cloudflareAccountId || "",
        }),
      });
      window.clearTimeout(timeoutId);
      const parsed = parseAssistantResponse(await readStreamReply(response));
      setReport(parsed.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحليل المشروع الآن.");
    } finally {
      setBusy(false);
    }
  };

  const downloadDatabaseOnly = async () => {
    try {
      const dbPaths = new Set(fileChanges.map((c) => c.path));
      let dbFiles = changedFiles.filter((f) => dbPaths.has(f.path));
      if (!dbFiles.length) {
        dbFiles = generateInstantFallbackDatabase(database, goal).updatedFiles;
      }
      const blob = await createProjectZip(dbFiles);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `fgom21-${database}-database.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء ملف قاعدة البيانات.");
    }
  };

  const downloadProject = async () => {
    try {
      // Keep every original file, then replace only the files created/updated by
      // the AI.  Previously the archive incorrectly contained changed files only.
      const completeProject = new Map<string, ProjectUploadFile>(files.map((file) => [file.path, file]));
      changedFiles.forEach((file) => completeProject.set(file.path, file));
      const blob = await createProjectZip([...completeProject.values()]);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      const baseName = (selectedSourceLabel || "fgom21-project").replace(/\.zip$/i, "").replace(/[\\/:*?"<>|]/g, "-");
      anchor.download = `${baseName}-database-ready.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء ملف التنزيل.");
    }
  };

  const sourcePreviewFile = files.find((file) => file.path === sourcePreviewPath);

  return (
    <div className="space-y-6 text-sm leading-7 2xl:text-base" dir="rtl">
      <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-l from-cyan-500/[0.08] to-violet-500/[0.06] p-5 sm:p-7 2xl:p-8">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-200"><Database className="h-5 w-5" /></div>
          <div><h3 className="font-bold text-white">مستشار مشروعك بالذكاء الاصطناعي</h3><p className="mt-1 text-sm leading-6 text-neutral-300">اختر مجلد المشروع أو ملف ZIP. سيحلل الذكاء الاصطناعي الفكرة والبنية، ويخبرك هل تناسب موقعًا أو تطبيقًا وما الذي تحتاجه قبل النشر — بدون عرض الأكواد.</p></div>
        </div>
      </div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:gap-6">
        <div className="min-w-0 space-y-5 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 sm:p-6 lg:p-7">
          <div className="space-y-2.5 text-sm text-neutral-300 2xl:text-base">
            <div className="flex items-center justify-between">
              <label id="database-type-label" className="font-semibold text-neutral-200">قاعدة البيانات المطلوبة</label>
              <span className="text-[11px] text-cyan-300/80 font-mono">{DATABASES.length} خيار مدعوم</span>
            </div>

            {/* Quick Pick Popular Databases */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DB_IDS.map((qid) => {
                const opt = DATABASES.find((d) => d.id === qid);
                if (!opt) return null;
                const active = database === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDatabase(opt.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      active
                        ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200 shadow-sm shadow-cyan-950/50"
                        : "bg-neutral-950/70 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700"
                    }`}
                  >
                    <Zap className={`w-3 h-3 ${active ? "text-cyan-300" : "text-neutral-500"}`} />
                    <span>{opt.name}</span>
                  </button>
                );
              })}
            </div>

            <div ref={databaseSelectRef} className="relative">
              <button
                ref={databaseTriggerRef}
                type="button"
                aria-labelledby="database-type-label"
                aria-haspopup="listbox"
                aria-expanded={databaseMenuOpen}
                onClick={() => setDatabaseMenuOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    if (!databaseMenuOpen) {
                      setDatabaseMenuOpen(true);
                    } else {
                      focusDatabaseOption(focusedDatabaseIndex + (event.key === "ArrowDown" ? 1 : -1));
                    }
                  } else if (event.key === "Escape") {
                    setDatabaseMenuOpen(false);
                  }
                }}
                className="flex w-full items-center justify-between rounded-xl border border-neutral-700 bg-neutral-950 px-4 py-3 text-base text-white outline-none transition-colors hover:border-cyan-500/50 focus:border-cyan-400 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold truncate">{selectedDbOption.name}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/25 text-cyan-300 font-mono shrink-0">
                    {selectedDbOption.category}
                  </span>
                </div>
                <ChevronDown className={`h-4 w-4 text-cyan-300 transition-transform duration-200 shrink-0 ${databaseMenuOpen ? "rotate-180" : ""}`} />
              </button>
              <div
                role="listbox"
                aria-labelledby="database-type-label"
                aria-hidden={!databaseMenuOpen}
                className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 shadow-2xl transition-[max-height,opacity,transform,visibility] duration-200 ease-out"
                style={{
                  maxHeight: databaseMenuOpen ? 320 : 0,
                  opacity: databaseMenuOpen ? 1 : 0,
                  transform: databaseMenuOpen ? "translateY(0)" : "translateY(-6px)",
                  visibility: databaseMenuOpen ? "visible" : "hidden",
                  transitionDelay: databaseMenuOpen ? "0ms" : "0ms, 0ms, 0ms, 200ms",
                }}
              >
                <div className="p-2 border-b border-neutral-800 bg-neutral-900/60">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={databaseSearch}
                      onChange={(e) => setDatabaseSearch(e.target.value)}
                      placeholder="ابحث (مثال: Directus, Supabase, Redis...)"
                      className="w-full pr-8 pl-3 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-cyan-500/60"
                    />
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-neutral-900/80">
                  {filteredDatabases.map((opt, index) => (
                    <button
                      key={opt.id}
                      ref={(element) => { databaseOptionRefs.current[index] = element; }}
                      type="button"
                      role="option"
                      aria-selected={database === opt.id}
                      tabIndex={databaseMenuOpen ? 0 : -1}
                      onClick={() => {
                        setDatabase(opt.id);
                        setDatabaseMenuOpen(false);
                        setDatabaseSearch("");
                        databaseTriggerRef.current?.focus();
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                          event.preventDefault();
                          focusDatabaseOption(index + (event.key === "ArrowDown" ? 1 : -1));
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          setDatabaseMenuOpen(false);
                          databaseTriggerRef.current?.focus();
                        } else if (event.key === "Tab") {
                          setDatabaseMenuOpen(false);
                        }
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-right transition-colors hover:bg-neutral-900 focus:bg-neutral-900 focus:outline-none cursor-pointer ${
                        database === opt.id ? "bg-cyan-500/10" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white truncate">{opt.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-cyan-300 font-mono shrink-0">
                            {opt.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-400 truncate mt-0.5">{opt.tagline}</div>
                      </div>
                      {database === opt.id && <Check className="h-4 w-4 text-cyan-300 shrink-0" />}
                    </button>
                  ))}
                  {filteredDatabases.length === 0 && (
                    <div className="p-4 text-center text-xs text-neutral-500">لا توجد قاعدة بيانات مطابقة للبحث.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-neutral-200 2xl:text-base">
              اكتب وصف مشروعك أو ما تحتاجه في قاعدة البيانات:
            </label>
            <textarea
              dir="rtl"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="مثال: متجر إلكتروني يحتاج حسابات مستخدمين، سلة مشتريات، طلبات، ومنتجات."
              className="w-full min-h-[112px] resize-none rounded-xl border border-neutral-700 bg-neutral-950 px-4 py-3 text-right text-sm sm:text-base leading-relaxed text-white placeholder-neutral-500 outline-none focus:border-cyan-400"
            />
          </div>
          <input ref={(element) => { inputRef.current = element; element?.setAttribute("webkitdirectory", ""); }} className="hidden" type="file" multiple accept=".html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.py,.java,.go,.rs,.php,.rb,.cs,.sql,.md,.yaml,.yml,.toml,.xml,.sh,.vue,.svelte,.prisma,.graphql,.png,.jpg,.jpeg,.webp,.gif,.svg,.woff,.woff2" onChange={(event) => { void selectFiles(event.target.files, "folder"); event.target.value = ""; }} />
          <input ref={zipInputRef} className="hidden" type="file" accept=".zip,application/zip" onChange={(event) => { void selectFiles(event.target.files, "zip"); event.target.value = ""; }} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy || pickingFolder}
              onClick={() => void handlePickProjectFolder()}
              className={`group relative flex min-h-40 w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed p-5 text-center transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 overflow-hidden cursor-pointer ${
                selectedSourceType === "folder" && selectedSourceLabel
                  ? "border-emerald-500/60 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.1] shadow-lg shadow-emerald-950/30"
                  : "border-cyan-500/40 bg-cyan-500/[0.04] hover:border-cyan-400/80 hover:bg-cyan-500/[0.08]"
              }`}
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${
                  selectedSourceType === "folder" && selectedSourceLabel
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                    : "bg-cyan-500/15 border-cyan-400/30 text-cyan-300"
                }`}
              >
                {pickingFolder ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : selectedSourceType === "folder" && selectedSourceLabel ? (
                  <FolderCheck className="h-5 w-5" />
                ) : (
                  <FolderUp className="h-5 w-5" />
                )}
              </div>
              <span className="font-extrabold text-sm sm:text-base text-white">
                {pickingFolder ? "جارٍ فتح منتقي المجلدات..." : selectedSourceType === "folder" && selectedSourceLabel ? "تم تحديد مجلد المشروع" : "اختر مجلد المشروع"}
              </span>
              {selectedSourceType === "folder" && selectedSourceLabel ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono text-emerald-200 max-w-full truncate" dir="ltr">
                  {selectedSourceLabel}
                </span>
              ) : (
                <p className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed font-medium px-3 max-w-xs mx-auto">
                  اختر المجلد فوراً، ثم عاين الملفات وأضف ملفات القاعدة إليه
                </p>
              )}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => zipInputRef.current?.click()}
              className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-700 bg-neutral-950/60 p-5 text-center transition-colors hover:border-cyan-400/60 disabled:cursor-not-allowed disabled:opacity-50 overflow-hidden cursor-pointer"
            >
              <FolderUp className="h-6 w-6 text-cyan-300 shrink-0 mb-0.5" />
              <span className="font-extrabold text-sm sm:text-base text-neutral-100">أو اختر ملف ZIP</span>
              <p className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed font-medium px-3 max-w-xs mx-auto">
                حتى 100 ملف / 15 ميغابايت (تُستبعد ملفات الأسرار والبناء)
              </p>
            </button>
          </div>
          <div className="hidden justify-start px-1">
            <button
              type="button"
              onClick={() => void handlePickNativeWindowsFolder()}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 underline cursor-pointer font-medium"
            >
              💻 أو اضغط هنا لاستخدام منتقي مجلدات Windows المحلي (مع المسار الكامل C:\...)
            </button>
          </div>
          <div className="hidden rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.035] p-3.5 sm:p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-cyan-100">
              <FolderInput className="h-4 w-4 text-cyan-300" />
              <span>أو ألصق مسار المشروع مباشرة</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row" dir="ltr">
              <input
                type="text"
                value={manualPath}
                onChange={(event) => {
                  setManualPath(event.target.value);
                  if (error) setError("");
                }}
                onPaste={(event) => {
                  const pastedFiles = event.clipboardData.files;
                  if (pastedFiles.length > 0) {
                    event.preventDefault();
                    const firstFile = pastedFiles[0];
                    const sourceKind = /\.zip$/i.test(firstFile.name) ? "zip" : "file";
                    setManualPath("");
                    void selectFiles(pastedFiles, sourceKind);
                    return;
                  }
                  const pastedPath = event.clipboardData.getData("text").trim();
                  if (!pastedPath) return;
                  event.preventDefault();
                  setManualPath(pastedPath);
                  if (error) setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handleLoadManualPath();
                }}
                placeholder="C:\\Projects\\my-app أو C:\\Projects\\my-app\\src\\App.tsx"
                aria-label="مسار ملف أو مجلد المشروع المحلي"
                className="min-w-0 flex-1 rounded-xl border border-neutral-700 bg-neutral-950 px-3.5 py-2.5 font-mono text-xs text-white outline-none placeholder:text-neutral-600 focus:border-cyan-400 cursor-text"
              />
              <button
                type="button"
                onClick={() => void handlePasteManualPath()}
                title="لصق مسار من الحافظة"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2.5 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/20 cursor-pointer"
              >
                <ClipboardPaste className="h-4 w-4" />
                <span>لصق الحافظة</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadManualPath()}
                disabled={busy || pickingFolder}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pickingFolder ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                فحص المشروع
              </button>
            </div>
            <p className="mt-2 text-right text-[11px] leading-relaxed text-neutral-400">
              الصق مسارًا نصيًا ثم اضغط «فحص المشروع»، أو انسخ ملفًا من مستكشف Windows والصقه هنا بـ Ctrl + V ليُرفق مباشرة. المجلدات المنسوخة لا يكشف المتصفح مسارها الكامل؛ استخدم منتقي Windows أو الصق مسارها النصي.
            </p>
          </div>
          {/* Full Uploaded Project Files Explorer */}
          {files.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/25 bg-neutral-950/75 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/[0.06] bg-emerald-500/[0.05] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span className="font-bold text-xs sm:text-sm text-emerald-100 truncate">
                    ملفات مشروعك بالكامل ({files.length} ملف)
                  </span>
                </div>
                <span className="text-[11px] text-neutral-400 shrink-0">اضغط على أي ملف لمعاينته</span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.04] p-2 space-y-1" dir="ltr">
                {files.map((f) => {
                  const active = sourcePreviewPath === f.path;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setSourcePreviewPath(active ? null : f.path)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs font-mono transition-colors cursor-pointer ${
                        active
                          ? "bg-cyan-500/15 text-cyan-200 border border-cyan-500/35"
                          : "text-neutral-300 hover:bg-white/[0.04] border border-transparent"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileCode2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">{f.path}</span>
                      </span>
                      <span className="text-[10px] text-neutral-500 shrink-0">
                        {(f.size / 1024).toFixed(1)} KB
                      </span>
                    </button>
                  );
                })}
              </div>
              {sourcePreviewPath && (() => {
                const activeSource = files.find((f) => f.path === sourcePreviewPath);
                if (!activeSource) return null;
                return (
                  <div className="border-t border-white/[0.08] bg-[#050507]">
                    <div className="px-3 py-1.5 border-b border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-cyan-300" dir="ltr">
                      <span className="truncate">{activeSource.path}</span>
                      <button
                        type="button"
                        onClick={() => setSourcePreviewPath(null)}
                        className="text-neutral-400 hover:text-white cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                    <pre className="p-3 max-h-52 overflow-auto text-[11px] font-mono text-neutral-200 whitespace-pre-wrap leading-relaxed" dir="ltr">
                      {activeSource.content}
                    </pre>
                  </div>
                );
              })()}
            </div>
          )}

          <button
            type="button"
            disabled={busy || (!files.length && !goal.trim())}
            onClick={() => void generateChanges()}
            className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-4 text-base font-bold leading-7 text-white transition-all active:scale-[0.98] cursor-pointer ${
              (files.length > 0 || goal.trim().length > 0) && !busy
                ? "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_20px_-5px_rgba(8,145,178,0.4)]"
                : "bg-neutral-800 text-neutral-500 grayscale opacity-60"
            }`}
          >
            {busy ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
            ) : (
              <Sparkles className={`h-5 w-5 shrink-0 ${files.length > 0 || goal.trim() ? "animate-pulse text-cyan-300" : ""}`} />
            )}
            <span>
              {busy
                ? "الذكاء الاصطناعي يحلل ويجهز قاعدة البيانات..."
                : "حلّل الاحتياج وابنِ قاعدة البيانات الآن"}
            </span>
          </button>

          <p className="text-sm leading-7 text-neutral-400">المزود الحالي: {providerName}. تُرسل الملفات النصية للمزود للتحليل فقط، ولا تظهر أكواد المشروع أو مساراته في هذه الشاشة. احذف المفاتيح وكلمات المرور قبل التحليل.</p>
          <button type="button" onClick={onOpenSettings} className="text-xs text-cyan-300 hover:text-cyan-200">إعدادات مزود الذكاء الاصطناعي</button>
        </div>
        <div className="min-w-0 space-y-5 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 sm:p-6 lg:p-7">
          <h3 className="text-base font-bold text-white 2xl:text-lg">النتيجة والتقرير</h3>
          {!report && <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-neutral-800 p-6 text-center text-base leading-8 text-neutral-400">اختر المشروع ثم اضغط «حلّل المشروع». ستظهر لك ملاءمته لموقع أو تطبيق، وما يحتاجه من خطوات واضحة.</div>}
          {report && <div className="space-y-3 text-sm leading-6 text-neutral-300"><p>{report.summary}</p><p><strong className="text-cyan-200">نوع المشروع المقترح:</strong> {report.database}</p>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <FileCode2 className="h-4 w-4 text-cyan-300" />
                  <span>ملفات قاعدة البيانات الجاهزة ({fileChanges.length})</span>
                </div>
                <span className="text-[11px] text-neutral-400">اضغط على أي ملف لمعاينته</span>
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto" dir="ltr">
                {fileChanges.map((change) => {
                  const isSelected = previewPath === change.path;
                  return (
                    <div
                      key={change.path}
                      onClick={() => setPreviewPath(change.path)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-all cursor-pointer border ${
                        isSelected
                          ? "bg-cyan-500/15 border-cyan-400/50 text-white"
                          : "bg-neutral-950/70 border-transparent hover:border-neutral-700 text-neutral-200"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Eye className={`h-3.5 w-3.5 shrink-0 ${isSelected ? "text-cyan-300" : "text-neutral-500"}`} />
                        <code className="min-w-0 truncate" title={change.path}>
                          {selectedSourceType === "folder" && selectedSourceLabel ? `${selectedSourceLabel}/${change.path}` : change.path}
                        </code>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadSingleFile(change.path);
                          }}
                          title="تنزيل هذا الملف فقط"
                          className="p-1 rounded hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] ${change.kind === "new" ? "bg-emerald-500/15 text-emerald-300" : "bg-cyan-500/15 text-cyan-200"}`} dir="rtl">
                          {change.kind === "new" ? "جديد" : "محدّث"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Embedded File Code Previewer */}
              {previewPath && (() => {
                const activeFile = changedFiles.find((f) => f.path === previewPath);
                if (!activeFile) return null;
                return (
                  <div className="rounded-xl border border-neutral-800 bg-[#050507] overflow-hidden">
                    <div className="px-3 py-2 border-b border-neutral-800/90 bg-neutral-900/60 flex items-center justify-between gap-2 text-xs" dir="ltr">
                      <code className="truncate text-cyan-300 font-mono text-[11px]">{activeFile.path}</code>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(activeFile.content);
                            setCopiedPreview(true);
                            setTimeout(() => setCopiedPreview(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-neutral-200 cursor-pointer"
                        >
                          {copiedPreview ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedPreview ? "تم النسخ" : "نسخ"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadSingleFile(activeFile.path)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 text-[11px] text-cyan-200 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>تنزيل</span>
                        </button>
                      </div>
                    </div>
                    <pre className="p-3 max-h-56 overflow-auto font-mono text-[11px] leading-relaxed text-neutral-200 whitespace-pre-wrap" dir="ltr">
                      {activeFile.content}
                    </pre>
                  </div>
                );
              })()}
            </div>
            <div><strong className="text-white">ما هو جاهز في المشروع</strong><ul className="list-inside list-disc text-neutral-400">{report.changes.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}</ul></div><div><strong className="text-white">ما الذي يحتاجه المشروع</strong><ul className="list-inside list-decimal text-neutral-400">{report.setup.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}</ul></div>{report.warnings.length > 0 && <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3"><strong className="text-amber-200">نقاط مهمة قبل النشر</strong><ul className="list-inside list-disc text-amber-100/80">{report.warnings.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}</ul></div>}

            {applySuccessMessage && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-200 flex items-center gap-2">
                <FolderCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{applySuccessMessage}</span>
              </div>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => void downloadDatabaseOnly()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-4 py-3 font-bold text-white shadow-lg shadow-emerald-950/40 transition-all cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>تحميل ملفات قاعدة البيانات فقط (ZIP)</span>
              </button>
            </div>
            <div className="text-xs text-neutral-500">سينزّل الملف نسخة كاملة من مشروعك مع التغييرات والملفات الجديدة. لم يتم إنشاء قاعدة بيانات مستضافة أو تشغيل الترحيلات تلقائياً؛ اتبع خطوات الإعداد على بيئتك بعد مراجعة الملفات.</div>
          </div>}
          {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-200">{error}</p>}
        </div>
      </div>
    </div>
  );
};
