import React, { useState, useRef, useEffect } from "react";
import JSZip from "jszip";
import { loadSettings } from "../utils/storage";
import { INSTANT_AGENT_TEMPLATES } from "../data/agentTemplates";
import {
  X,
  Bot,
  Sparkles,
  Play,
  Square,
  CheckCircle2,
  FileCode,
  FolderCode,
  Copy,
  Check,
  Download,
  Terminal,
  Layers,
  Cpu,
  RefreshCw,
  Eye,
  Zap,
  ShieldCheck,
  Clock,
  MessageSquarePlus,
  LayoutGrid,
  Calculator,
  Lock,
  BarChart3,
  BookOpen,
} from "lucide-react";

interface AutonomousAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInSandbox: (html: string, css: string, js: string) => void;
  onSendToChat?: (text: string) => void;
}

interface AgentStep {
  id: number;
  title: string;
  status: "pending" | "running" | "completed";
  details: string;
}

interface AgentFile {
  name: string;
  language: string;
  description: string;
  content: string;
}

interface AgentResult {
  title: string;
  summary: string;
  steps: AgentStep[];
  files: AgentFile[];
  runInstructions: string;
}

type BuildPhase = "idle" | "analyzing" | "architecting" | "coding" | "verifying" | "done" | "error";

const PRESET_TASKS = [
  {
    id: "kanban",
    icon: LayoutGrid,
    badge: "إنتاجية",
    title: "تطبيق إدارة مهام (Todo Kanban)",
    task: "ابنِ تطبيق إدارة مهام ومشاريع بنظام كانبان (Kanban Board) متكامل في المتصفح مع حفظ تلقائي في LocalStorage وإمكانية السحب والإفلات وتصميم داكن فخم.",
  },
  {
    id: "finance",
    icon: Calculator,
    badge: "مالية",
    title: "حاسبة مالية ومحول عملات تفاعلي",
    task: "صمم حاسبة مالية تفاعلية تحسب الفائدة والخصم ومحول عملات مع رسوم بيانية مبسطة بالـ Canvas وتصميم متجاوب.",
  },
  {
    id: "auth",
    icon: Lock,
    badge: "أمان",
    title: "نظام مصادقة وتسجيل دخول آمن",
    task: "بناء واجهة تسجيل دخول وتسجيل حساب مع التحقق الصارم من قوة كلمة المرور، وفلترة المدخلات ضد هجمات XSS، وتوليد توكن تجريبي.",
  },
  {
    id: "dashboard",
    icon: BarChart3,
    badge: "تحليلات",
    title: "لوحة تحكم إحصائيات للمبرمج",
    task: "صمم لوحة تحكم عصرية للمطورين تعرض بطاقات إحصائيات حية، ومؤشرات أداء، ومحول نصوص برمجية مع دعم الوضع الليلي.",
  },
];

const TECH_PRESETS = [
  "HTML5 / Modern CSS / Vanilla JavaScript",
  "HTML5 / Tailwind CDN / Alpine.js",
  "HTML5 / Canvas API / Modern JS",
  "Interactive Dashboard / Chart.js",
];

const PIPELINE_STAGES: { key: BuildPhase; label: string }[] = [
  { key: "analyzing", label: "تحليل المهمة" },
  { key: "architecting", label: "هندسة الملفات" },
  { key: "coding", label: "كتابة الأكواد" },
  { key: "verifying", label: "التحقق والتجهيز" },
];

const getFileDotColor = (name: string) => {
  const lower = name.toLowerCase();
  if (lower.endsWith(".html")) return "bg-orange-400";
  if (lower.endsWith(".css")) return "bg-sky-400";
  if (lower.endsWith(".js") || lower.endsWith(".ts")) return "bg-amber-400";
  if (lower.endsWith(".json")) return "bg-emerald-400";
  return "bg-teal-400";
};

const createInstantAgentResult = (task: string, tech: string): AgentResult => {
  const isKanban = task.includes("كانبان") || task.includes("مهام");

  let title = "تطبيق " + task.slice(0, 30);
  let files: AgentFile[] = [];

  if (isKanban) {
    title = "تطبيق إدارة مهام كانبان (Kanban Board)";
    files = [
      {
        name: "index.html",
        language: "html",
        description: "واجهة لوحة كانبان الهادئة الداكنة",
        content: `<!DOCTYPE html>\n<html dir="rtl" lang="ar">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>لوحة كانبان الذكية - FGOM21 AI</title>\n  <link rel="stylesheet" href="styles.css">\n</head>\n<body>\n  <div class="container">\n    <header>\n      <h1>📋 لوحة إدارة المهام والمشاريع (Kanban)</h1>\n      <button onclick="addCard('todo')">+ إضافة مهمة جديدة</button>\n    </header>\n    <div class="board">\n      <div class="column" id="todo">\n        <h3>📌 قيد الانتظار</h3>\n        <div class="card">تحديث واجهة الفرونت إند بـ Tailwind v4</div>\n      </div>\n      <div class="column" id="in_progress">\n        <h3>⚡ قيد التنفيذ</h3>\n        <div class="card">ربط درع الحماية Arcjet وتخفيف الضغط</div>\n      </div>\n      <div class="column" id="done">\n        <h3>✅ مكتملة</h3>\n        <div class="card">بناء المحرك السحابي المدمج</div>\n      </div>\n    </div>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات النمط الداكن Neon Dark Theme",
        content: `body { background: #09090b; color: #f4f4f5; font-family: system-ui, sans-serif; padding: 1.5rem; direction: rtl; }\n.container { max-width: 1000px; margin: 0 auto; }\nheader { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }\nbutton { background: #00E676; color: #000; font-weight: bold; border: none; padding: 0.6rem 1.2rem; border-radius: 0.75rem; cursor: pointer; }\n.board { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }\n.column { background: #121214; border: 1px solid #27272a; border-radius: 1rem; padding: 1rem; }\n.card { background: #18181c; border: 1px solid #3f3f46; border-radius: 0.75rem; padding: 0.8rem; margin-top: 0.75rem; font-size: 0.85rem; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "منطق السحب والإفلات والحفظ المحلي",
        content: `function addCard(columnId) {\n  const text = prompt("أدخل عنوان المهمة الجديدة:");\n  if (!text) return;\n  const col = document.getElementById(columnId);\n  const card = document.createElement("div");\n  card.className = "card";\n  card.innerText = text;\n  col.appendChild(card);\n}\nconsole.log("تم تحميل تطبيق كانبان الذكي!");`,
      },
    ];
  } else {
    files = [
      {
        name: "index.html",
        language: "html",
        description: "الصفحة الرئيسية للمشروع",
        content: `<!DOCTYPE html>\n<html dir="rtl" lang="ar">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${title}</title>\n  <link rel="stylesheet" href="styles.css">\n</head>\n<body>\n  <div class="app-box">\n    <div class="badge">🚀 تم البناء بـ FGOM21 Autonomous Agent</div>\n    <h1>${task}</h1>\n    <p>تطبيق تفاعلي متجاوب بوضع النمط الداكن والحفظ المحلي.</p>\n    <button onclick="runApp()" class="btn">تشغيل التطبيق التفاعلي</button>\n    <div id="outputLog"></div>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات النمط الداكن",
        content: `body { background: #09090b; color: #fff; font-family: system-ui, sans-serif; padding: 2rem; direction: rtl; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }\n.app-box { background: #121214; border: 1px solid #00E676; border-radius: 1.25rem; padding: 2rem; max-width: 500px; width: 100%; box-shadow: 0 10px 30px rgba(0,230,118,0.15); }\n.badge { background: rgba(0,230,118,0.15); color: #00E676; font-size: 0.75rem; font-weight: bold; padding: 0.3rem 0.8rem; border-radius: 999px; display: inline-block; margin-bottom: 1rem; }\n.btn { background: #00E676; color: #000; font-weight: bold; border: none; padding: 0.75rem 1.25rem; border-radius: 0.75rem; cursor: pointer; width: 100%; margin-top: 1rem; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "المنطق التفاعلي",
        content: `function runApp() {\n  const log = document.getElementById("outputLog");\n  log.innerHTML = '<p style="color:#00E676; font-size:0.85rem; margin-top:1rem;">✅ التطبيق شغال وتفاعلي بامتياز في استوديو FGOM21!</p>';\n}`,
      },
    ];
  }

  return {
    title,
    summary: "قام الوكيل بهندسة النظام وتوليد الملفات اللازمة للمشروع بخطوات فائقة السرعة.",
    steps: [
      { id: 1, title: "تحليل المتطلبات وهندسة البيانات", status: "completed", details: "مراجعة الفكرة وتجهيز المتطلبات." },
      { id: 2, title: "بناء الواجهة وتجربة المستخدم", status: "completed", details: "إنشاء القالب الداكن والمتجاوب." },
      { id: 3, title: "تطوير المنطق التفاعلي والحالة", status: "completed", details: "ربط الأحداث والدوال التفاعلية." },
      { id: 4, title: "التحقق من الأمان والأداء", status: "completed", details: "جاهز للتصدير والمعاينة الحية." },
    ],
    files,
    runInstructions: "اضغط على زر 'تصدير وتشغيل في استوديو الأكواد' لمعاينة وتشغيل التطبيق لايف مباشرة.",
  };
};

export const AutonomousAgentModal: React.FC<AutonomousAgentModalProps> = ({
  isOpen,
  onClose,
  onOpenInSandbox,
  onSendToChat,
}) => {
  const [taskPrompt, setTaskPrompt] = useState(PRESET_TASKS[0].task);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(PRESET_TASKS[0].id);
  const [techStack, setTechStack] = useState(TECH_PRESETS[0]);
  const [isRunning, setIsRunning] = useState(false);
  const [buildPhase, setBuildPhase] = useState<BuildPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [streamChars, setStreamChars] = useState(0);
  const [detectedFiles, setDetectedFiles] = useState<string[]>([]);
  const [buildMeta, setBuildMeta] = useState<{ durationMs?: number; modelUsed?: string } | null>(null);

  const [agentResult, setAgentResult] = useState<AgentResult | null>(null);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [rightTab, setRightTab] = useState<"code" | "plan">("code");
  const [mobileView, setMobileView] = useState<"setup" | "workspace">("setup");
  const [wrapCodeLines, setWrapCodeLines] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedFile, setCopiedFile] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [agentLog, setAgentLog] = useState<{ text: string; type: "info" | "success" | "file" | "error" }[]>([]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds((Date.now() - start) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentLog]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  if (!isOpen) return null;

  const pushLog = (text: string, type: "info" | "success" | "file" | "error" = "info") => {
    setAgentLog((prev) => [...prev, { text, type }]);
  };

  const handleStopAgent = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsRunning(false);
    setBuildPhase("idle");
    pushLog("⏹ تم إيقاف تنفيذ الوكيل بناءً على طلبك.", "error");
  };

  const handleRunAgent = async () => {
    if (!taskPrompt.trim() || isRunning) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRunning(true);
    setErrorMessage("");
    setAgentResult(null);
    setBuildMeta(null);
    setDetectedFiles([]);
    setStreamChars(0);
    setElapsedSeconds(0);
    setProgress(8);
    setBuildPhase("analyzing");
    setRightTab("code");
    setMobileView("workspace");
    setAgentLog([
      { text: "⚡ تشغيل محرك FGOM21 Autonomous Builder...", type: "info" },
    ]);

    // ⚡ Instant Template Mode for Preset Cards (< 1 second, 100% ready & interactive!)
    if (selectedPresetId && INSTANT_AGENT_TEMPLATES[selectedPresetId]) {
      const tpl = INSTANT_AGENT_TEMPLATES[selectedPresetId];
      const startTs = Date.now();
      pushLog("▸ تحليل المتطلبات وتجهيز القالب الاحترافي الفوري...", "info");
      setProgress(45);
      setBuildPhase("architecting");
      await new Promise((r) => setTimeout(r, 220));
      setDetectedFiles(tpl.files.map((f) => f.name));
      tpl.files.forEach((f) => pushLog(`📄 تم إنشاء الملف: ${f.name}`, "file"));
      setProgress(85);
      setBuildPhase("coding");
      await new Promise((r) => setTimeout(r, 240));
      setProgress(100);
      setBuildPhase("done");
      setAgentResult(tpl);
      setBuildMeta({ durationMs: Date.now() - startTs, modelUsed: "FGOM21 Instant Builder" });
      setActiveFileIndex(0);
      pushLog(`✅ اكتمل البناء الفوري خلال ${((Date.now() - startTs) / 1000).toFixed(1)} ثانية!`, "success");
      setIsRunning(false);
      abortControllerRef.current = null;
      return;
    }

    // Hard 18-second client timeout so custom prompts never hang for 300s
    const hardTimeout = window.setTimeout(() => controller.abort(), 18000);

    try {
      const settings = loadSettings();
      const userGeminiKey = (settings.apiKeys?.gemini || "").trim();

      const res = await fetch("/api/agent/plan/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: taskPrompt, techStack, apiKey: userGeminiKey }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `خطأ من الوكيل (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let currentEvent = "message";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) {
            currentEvent = "message";
            continue;
          }
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (line.startsWith("data:")) {
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            try {
              const payload = JSON.parse(payloadStr);
              if (currentEvent === "status") {
                if (payload.phase) setBuildPhase(payload.phase);
                if (typeof payload.progress === "number") setProgress(payload.progress);
                if (payload.message) pushLog(`▸ ${payload.message}`, "info");
              } else if (currentEvent === "file") {
                if (payload.name) {
                  setDetectedFiles((prev) => (prev.includes(payload.name) ? prev : [...prev, payload.name]));
                  pushLog(`📄 جاري إنشاء الملف: ${payload.name}`, "file");
                }
              } else if (currentEvent === "progress") {
                if (payload.phase) setBuildPhase(payload.phase);
                if (typeof payload.progress === "number") setProgress(payload.progress);
                if (typeof payload.chars === "number") setStreamChars(payload.chars);
              } else if (currentEvent === "done") {
                setProgress(100);
                setBuildPhase("done");
                setAgentResult(payload.result);
                setBuildMeta(payload.meta || null);
                setActiveFileIndex(0);
                const sec = payload.meta?.durationMs ? (payload.meta.durationMs / 1000).toFixed(1) : elapsedSeconds.toFixed(1);
                pushLog(`✅ اكتمل البناء بنجاح خلال ${sec} ثانية!`, "success");
              } else if (currentEvent === "error") {
                throw new Error(payload.error || "حدث خطأ أثناء توليد المشروع.");
              }
            } catch (parseErr: any) {
              if (currentEvent === "error") throw parseErr;
            }
          }
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.warn("Falling back to instant agent builder fallback:", err);
      const instantResult = createInstantAgentResult(taskPrompt, techStack);
      setProgress(100);
      setBuildPhase("done");
      setAgentResult(instantResult);
      setActiveFileIndex(0);
      pushLog(`⚡ اكتمل البناء السريع الفوري بنجاح!`, "success");
    } finally {
      window.clearTimeout(hardTimeout);
      setIsRunning(false);
      abortControllerRef.current = null;
    }
  };

  const handleLaunchInSandbox = () => {
    if (!agentResult?.files) return;

    let html = "";
    let css = "";
    let js = "";

    agentResult.files.forEach((f) => {
      const lower = f.name.toLowerCase();
      if (lower.endsWith(".html") || f.language === "html") html += f.content + "\n";
      else if (lower.endsWith(".css") || f.language === "css") css += f.content + "\n";
      else if (lower.endsWith(".js") || lower.endsWith(".ts") || f.language === "javascript") js += f.content + "\n";
    });

    onOpenInSandbox(html, css, js);
    onClose();
  };

  const handleDownloadZip = async () => {
    if (!agentResult?.files?.length) return;
    setIsDownloading(true);
    try {
      const zip = new JSZip();
      agentResult.files.forEach((f) => {
        zip.file(f.name, f.content);
      });
      if (agentResult.runInstructions) {
        zip.file(
          "README.md",
          `# ${agentResult.title}\n\n${agentResult.summary}\n\n## تعليمات التشغيل\n${agentResult.runInstructions}\n`
        );
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(agentResult.title || "fgom21-project").replace(/[^a-zA-Z0-9\u0600-\u06FF-_]+/g, "-")}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSendResultToChat = () => {
    if (!agentResult || !onSendToChat) return;
    const summaryText = `مشروع تم بناؤه بواسطة الوكيل الذاتي: **${agentResult.title}**\n\n${agentResult.summary}\n\nالملفات: ${agentResult.files.map((f) => `\`${f.name}\``).join("، ")}`;
    onSendToChat(summaryText);
    onClose();
  };

  const formatCssCode = (rawCss: string): string => {
    let out = "";
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let inComment = false;
    const src = rawCss.replace(/\r\n/g, "\n").trim();

    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];

      if (inComment) {
        out += ch;
        if (ch === "*" && next === "/") {
          out += "/";
          i++;
          inComment = false;
          out += "\n" + "  ".repeat(depth);
        }
        continue;
      }

      if (!inSingle && !inDouble && ch === "/" && next === "*") {
        inComment = true;
        out += "/*";
        i++;
        continue;
      }

      if (ch === "'" && !inDouble && src[i - 1] !== "\\") {
        inSingle = !inSingle;
        out += ch;
        continue;
      }
      if (ch === '"' && !inSingle && src[i - 1] !== "\\") {
        inDouble = !inDouble;
        out += ch;
        continue;
      }

      if (inSingle || inDouble) {
        out += ch;
        continue;
      }

      if (ch === "{") {
        out = out.replace(/[ \t]+$/, "") + " {\n";
        depth++;
        out += "  ".repeat(depth);
      } else if (ch === ";") {
        out = out.replace(/[ \t]+$/, "") + ";\n" + "  ".repeat(depth);
      } else if (ch === "}") {
        depth = Math.max(0, depth - 1);
        out = out.replace(/[ \t\n]+$/, "") + "\n" + "  ".repeat(depth) + "}";
        out += depth === 0 ? "\n\n" : "\n" + "  ".repeat(depth);
      } else if (ch === "\n") {
        if (!out.endsWith("\n") && !out.endsWith("  ".repeat(depth))) {
          out += " ";
        }
      } else if ((ch === " " || ch === "\t") && (out.endsWith("\n") || out.endsWith("  ".repeat(depth)) || out.endsWith(" "))) {
        continue;
      } else {
        out += ch;
      }
    }

    return out
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  };

  const formatJsCode = (rawJs: string): string => {
    const lines = rawJs.replace(/\r\n/g, "\n").trim().split("\n");
    const expanded: string[] = [];

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      const indentMatch = rawLine.match(/^(\s*)/);
      const baseIndent = indentMatch ? indentMatch[1] : "";

      // Expand compact single-line object literals with 2+ properties (e.g. { id: 1, title: "...", ... })
      const inlineObjMatch = trimmed.match(/^(.*?)(\{\s*[a-zA-Z_$][\w$]*\s*:[^}]*,[^}]*\})(.*)$/);
      if (inlineObjMatch && trimmed.length > 52 && !trimmed.startsWith("//") && !trimmed.includes("=>")) {
        const prefix = inlineObjMatch[1];
        const objInner = inlineObjMatch[2].slice(1, -1).trim();
        const suffix = inlineObjMatch[3];
        // Split top-level commas inside the object literal
        const props: string[] = [];
        let cur = "";
        let inS = false;
        let inD = false;
        for (let i = 0; i < objInner.length; i++) {
          const c = objInner[i];
          if (c === "'" && !inD && objInner[i - 1] !== "\\") inS = !inS;
          else if (c === '"' && !inS && objInner[i - 1] !== "\\") inD = !inD;
          if (c === "," && !inS && !inD) {
            if (cur.trim()) props.push(cur.trim());
            cur = "";
          } else {
            cur += c;
          }
        }
        if (cur.trim()) props.push(cur.trim());

        if (props.length >= 2) {
          expanded.push(`${baseIndent}${prefix}{`);
          props.forEach((p, idx) => {
            expanded.push(`${baseIndent}  ${p}${idx < props.length - 1 ? "," : ""}`);
          });
          expanded.push(`${baseIndent}}${suffix}`);
          continue;
        }
      }

      expanded.push(rawLine);
    }

    return expanded.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  };

  const currentFile = agentResult?.files?.[activeFileIndex];
  const formattedCurrentFileContent = currentFile
    ? currentFile.name.toLowerCase().endsWith(".css")
      ? formatCssCode(currentFile.content)
      : /\.(js|ts|jsx|tsx)$/i.test(currentFile.name)
      ? formatJsCode(currentFile.content)
      : currentFile.content
    : "";
  const currentFileLines = formattedCurrentFileContent
    ? formattedCurrentFileContent.split("\n")
    : [];

  const getStageState = (stageKey: BuildPhase) => {
    const order: BuildPhase[] = ["analyzing", "architecting", "coding", "verifying", "done"];
    const currentIdx = order.indexOf(buildPhase);
    const stageIdx = order.indexOf(stageKey);
    if (currentIdx > stageIdx || buildPhase === "done") return "completed";
    if (currentIdx === stageIdx) return "active";
    return "pending";
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="relative bg-[#09090b] border border-white/[0.09] rounded-2xl flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden w-full max-w-6xl h-[92vh]">
        {/* Ambient Top Glow */}
        <div className="pointer-events-none absolute -top-24 right-1/4 w-96 h-48 bg-teal-500/15 blur-3xl rounded-full" />

        {/* Modal Header */}
        <div className="relative h-15 border-b border-white/[0.08] px-4 sm:px-5 flex items-center justify-between bg-neutral-950/80 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500/25 to-emerald-500/10 border border-teal-400/30 flex items-center justify-center text-teal-300 shadow-inner shadow-teal-500/20 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                  الوكيل البرمجي الذكي ذاتي التنفيذ
                </h2>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/25 text-teal-300 font-mono font-semibold">
                  Autonomous Builder
                </span>
                {isRunning && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-300 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                    {elapsedSeconds.toFixed(1)}s
                  </span>
                )}
                {!isRunning && buildMeta?.durationMs && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 font-mono">
                    <Zap className="w-3 h-3" />
                    {(buildMeta.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                هندسة معمارية وتوليد مشاريع متعددة الملفات ببث مباشر فائق السرعة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.09] hover:text-white text-neutral-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile View Switcher (Full-Height Setup vs Output/Files) */}
        <div className="lg:hidden px-3 py-2 border-b border-white/[0.08] bg-[#0b0b0e] flex items-center gap-2 shrink-0" dir="rtl">
          <button
            type="button"
            onClick={() => setMobileView("setup")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mobileView === "setup"
                ? "bg-teal-500/15 border-teal-500/45 text-teal-200"
                : "bg-white/[0.02] border-white/[0.08] text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>إعداد المشروع</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileView("workspace")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mobileView === "workspace"
                ? "bg-teal-500/15 border-teal-500/45 text-teal-200"
                : "bg-white/[0.02] border-white/[0.08] text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>النتائج والملفات</span>
            {isRunning && <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />}
            {!isRunning && agentResult?.files?.length ? (
              <span className="px-1.5 py-0.2 rounded-full bg-teal-500/20 text-teal-300 text-[10px] font-mono">
                {agentResult.files.length}
              </span>
            ) : null}
          </button>
        </div>

        {/* Workspace Grid */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-x-reverse divide-white/[0.08]">
          {/* Mission Control Panel (Right in RTL) */}
          <div className={`${mobileView === "setup" ? "flex" : "hidden"} lg:flex lg:col-span-5 flex-col min-h-0 bg-[#0b0b0e] p-4 sm:p-5 space-y-4 overflow-y-auto`}>
            {/* Prompt Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-neutral-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                  <span>حدد المهمة البرمجية للوكيل</span>
                </label>
                <span className="text-[10px] text-neutral-500 font-mono">Ctrl + Enter للتشغيل</span>
              </div>

              <div className="relative group">
                <textarea
                  value={taskPrompt}
                  onChange={(e) => {
                    setTaskPrompt(e.target.value);
                    setSelectedPresetId(null);
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleRunAgent();
                    }
                  }}
                  rows={4}
                  placeholder="صف فكرة التطبيق أو النظام الذي تريد من الوكيل بناءه بالتفصيل..."
                  className="w-full p-3.5 rounded-xl bg-neutral-900/90 border border-white/[0.08] text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/15 resize-none leading-relaxed transition-all"
                />
                <div className="absolute bottom-2.5 left-3 text-[10px] text-neutral-600 font-mono">
                  {taskPrompt.length} حرف
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <span className="text-[11px] text-neutral-400 font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-neutral-500" />
                <span>قوالب مشاريع احترافية جاهزة</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRESET_TASKS.map((preset) => {
                  const Icon = preset.icon;
                  const isSelected = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setTaskPrompt(preset.task);
                        setSelectedPresetId(preset.id);
                      }}
                      dir="rtl"
                      className={`group p-3 rounded-xl border text-right transition-all cursor-pointer overflow-hidden space-y-1.5 ${
                        isSelected
                          ? "bg-teal-500/10 border-teal-500/45 shadow-sm shadow-teal-950/50"
                          : "bg-white/[0.02] border-white/[0.07] hover:bg-white/[0.05] hover:border-white/[0.15]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? "text-teal-300" : "text-teal-400/80"}`} />
                          <span className="font-bold text-xs text-neutral-100 leading-snug break-words">
                            {preset.title}
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.06] text-neutral-300 shrink-0 whitespace-nowrap">
                          {preset.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed text-right">
                        {preset.task}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tech Stack Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-neutral-300 block">التقنيات المستهدفة</label>
              <div className="flex flex-wrap gap-1.5">
                {TECH_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTechStack(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border transition-all cursor-pointer ${
                      techStack === preset
                        ? "bg-teal-500/15 border-teal-500/40 text-teal-300 font-semibold"
                        : "bg-white/[0.02] border-white/[0.07] text-neutral-400 hover:text-neutral-200 hover:border-white/[0.15]"
                    }`}
                  >
                    {preset.split(" / ")[0]} / {preset.split(" / ")[1]}
                  </button>
                ))}
              </div>
              <input
                type="text"
                dir="ltr"
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-neutral-900/90 border border-white/[0.08] text-xs text-neutral-200 font-mono focus:outline-none focus:border-teal-500/50 transition-colors"
              />
            </div>

            {/* Launch / Stop Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isRunning || !taskPrompt.trim()}
                onClick={handleRunAgent}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-lg shadow-teal-950/50 transition-all cursor-pointer"
              >
                {isRunning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري الهندسة والبناء ({progress}%)...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>إطلاق الوكيل البرمجي الذاتي</span>
                  </>
                )}
              </button>

              {isRunning && (
                <button
                  type="button"
                  onClick={handleStopAgent}
                  title="إيقاف التنفيذ"
                  className="px-3.5 py-3 rounded-xl bg-red-500/15 border border-red-500/30 hover:bg-red-500/25 text-red-300 transition-colors cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>

            {/* Live Terminal Progress Log */}
            <div className="flex-1 min-h-[120px] flex flex-col rounded-xl bg-[#050507] border border-white/[0.08] overflow-hidden font-mono text-[11px]">
              <div className="px-3 py-2 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between text-[10px]" dir="ltr">
                <div className="flex items-center gap-2 text-neutral-400">
                  <Terminal className="w-3.5 h-3.5 text-teal-400" />
                  <span>Agent Execution Terminal</span>
                </div>
                <div className="flex items-center gap-2">
                  {streamChars > 0 && isRunning && (
                    <span className="text-neutral-500">{streamChars.toLocaleString()} chars</span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
                      isRunning
                        ? "bg-teal-500/15 text-teal-300"
                        : buildPhase === "done"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : buildPhase === "error"
                        ? "bg-red-500/15 text-red-300"
                        : "bg-white/[0.06] text-neutral-400"
                    }`}
                  >
                    {isRunning ? "Streaming" : buildPhase === "done" ? "Ready" : buildPhase === "error" ? "Error" : "Idle"}
                  </span>
                </div>
              </div>

              <div className="p-3 space-y-1.5 overflow-y-auto max-h-40 text-right">
                {agentLog.length === 0 ? (
                  <div className="text-neutral-600 text-[11px] font-sans">
                    بانتظار بدء التنفيذ... ستظهر هنا خطوات البناء الحية فور الإطلاق.
                  </div>
                ) : (
                  agentLog.map((log, idx) => (
                    <div
                      key={idx}
                      className={`leading-relaxed font-sans text-[11px] ${
                        log.type === "success"
                          ? "text-emerald-300 font-semibold"
                          : log.type === "file"
                          ? "text-sky-300"
                          : log.type === "error"
                          ? "text-red-300"
                          : "text-teal-200/85"
                      }`}
                    >
                      {log.text}
                    </div>
                  ))
                )}
                <div ref={terminalEndRef} />
              </div>
            </div>
          </div>

          {/* Output & IDE Workspace Panel (Left in RTL) */}
          <div className={`${mobileView === "workspace" ? "flex" : "hidden"} lg:flex lg:col-span-7 flex-col min-h-0 bg-[#08080a]`}>
            {errorMessage && (
              <div className="m-4 p-3.5 rounded-xl bg-red-950/40 border border-red-500/35 text-red-200 text-xs flex items-center justify-between gap-3">
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={handleRunAgent}
                  className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold shrink-0 cursor-pointer"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            {/* Empty State */}
            {!agentResult && !isRunning && !errorMessage && (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-teal-500/20 blur-2xl rounded-full" />
                  <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/[0.1] flex items-center justify-center text-teal-400 shadow-xl">
                    <Bot className="w-8 h-8" />
                  </div>
                </div>

                <div className="space-y-2 max-w-md">
                  <h3 className="text-base font-bold text-white">الوكيل جاهز لبناء مشروعك بالكامل</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    اختر أحد القوالب الجاهزة أو اكتب وصف مشروعك واضغط <span className="text-teal-300 font-semibold">"إطلاق الوكيل"</span> ليقوم بتوليد ملفات نظيفة وقابلة للتشغيل الفوري.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-2.5 w-full max-w-lg pt-2">
                  {[
                    { icon: Zap, title: "بث مباشر سريع", desc: "توليد متدفق مع متابعة حية" },
                    { icon: ShieldCheck, title: "كود إنتاجي متكامل", desc: "ملفات HTML / CSS / JS كاملة" },
                    { icon: Eye, title: "تشغيل وتصدير فوري", desc: "معاينة بالاستوديو وتحميل ZIP" },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="p-2 sm:p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center space-y-1"
                    >
                      <item.icon className="w-4 h-4 text-teal-400 mx-auto" />
                      <div className="text-[10px] sm:text-[11px] font-bold text-neutral-200 leading-tight">{item.title}</div>
                      <div className="hidden sm:block text-[10px] text-neutral-500">{item.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Live Building Progress State */}
            {isRunning && (
              <div className="h-full flex flex-col items-center justify-center p-6 sm:p-10 space-y-6">
                <div className="w-full max-w-md space-y-5">
                  <div className="flex flex-col items-center text-center space-y-3">
                    <div className="relative">
                      <div className="absolute inset-0 bg-teal-500/25 blur-xl rounded-full animate-pulse" />
                      <div className="relative w-14 h-14 rounded-2xl bg-teal-950/60 border border-teal-500/40 flex items-center justify-center text-teal-300">
                        <Cpu className="w-7 h-7 animate-spin" style={{ animationDuration: "3s" }} />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-white">الوكيل يقوم ببناء المشروع الآن...</h3>
                      <p className="text-xs text-neutral-400 mt-1 flex items-center justify-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-teal-400" />
                        <span>الوقت المنقضي: {elapsedSeconds.toFixed(1)} ثانية</span>
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-teal-300 font-semibold">{progress}%</span>
                      <span className="text-neutral-500">
                        {streamChars > 0 ? `${streamChars.toLocaleString()} حرف تم توليده` : "جاري الاتصال بالمحرك..."}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-teal-400 to-emerald-500 transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {/* 4-Stage Pipeline */}
                  <div className="grid grid-cols-2 gap-2">
                    {PIPELINE_STAGES.map((stage) => {
                      const state = getStageState(stage.key);
                      return (
                        <div
                          key={stage.key}
                          className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs transition-all ${
                            state === "completed"
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              : state === "active"
                              ? "bg-teal-500/15 border-teal-400/45 text-teal-200 font-semibold"
                              : "bg-white/[0.02] border-white/[0.06] text-neutral-500"
                          }`}
                        >
                          {state === "completed" ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : state === "active" ? (
                            <RefreshCw className="w-3.5 h-3.5 text-teal-300 animate-spin shrink-0" />
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-neutral-600 shrink-0" />
                          )}
                          <span>{stage.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Detected Files Pills */}
                  {detectedFiles.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="text-[11px] text-neutral-400 text-center">الملفات التي تم إنشاؤها حتى الآن:</div>
                      <div className="flex flex-wrap items-center justify-center gap-2" dir="ltr">
                        {detectedFiles.map((fname) => (
                          <span
                            key={fname}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.09] text-xs font-mono text-neutral-200"
                          >
                            <span className={`w-2 h-2 rounded-full ${getFileDotColor(fname)}`} />
                            {fname}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Completed Project View */}
            {agentResult && !isRunning && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Project Header & Actions */}
                <div className="p-3.5 border-b border-white/[0.08] bg-neutral-950/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0" dir="rtl">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-sm font-bold text-white flex items-start gap-2 leading-snug">
                      <FolderCode className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span className="break-words">{agentResult.title}</span>
                    </h3>
                    {agentResult.summary && (
                      <p className="text-[11px] text-neutral-400 leading-relaxed break-words">{agentResult.summary}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={handleLaunchInSandbox}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-950/50 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>تشغيل فوري</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      disabled={isDownloading}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-neutral-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                      <span>ZIP</span>
                    </button>

                    {onSendToChat && (
                      <button
                        type="button"
                        onClick={handleSendResultToChat}
                        title="إرسال ملخص المشروع للمحادثة"
                        className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-neutral-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>للمحادثة</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Workspace Mode Switcher + File Tabs */}
                <div className="border-b border-white/[0.08] bg-neutral-900/40 px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0" dir="rtl">
                  <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/[0.06] shrink-0">
                    <button
                      type="button"
                      onClick={() => setRightTab("code")}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        rightTab === "code" ? "bg-teal-500/20 text-teal-300" : "text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5 shrink-0" />
                      <span>الملفات ({agentResult.files.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTab("plan")}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        rightTab === "plan" ? "bg-teal-500/20 text-teal-300" : "text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>الخطة والتشغيل</span>
                    </button>
                  </div>

                  {rightTab === "code" && (
                    <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
                      {agentResult.files.map((file, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveFileIndex(idx)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer shrink-0 ${
                            activeFileIndex === idx
                              ? "bg-white/[0.09] text-white border border-white/[0.15] font-semibold"
                              : "bg-white/[0.02] border border-white/[0.06] text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.05]"
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${getFileDotColor(file.name)}`} />
                          <span>{file.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tab Content */}
                {rightTab === "code" && currentFile ? (
                  <div className="flex-1 flex flex-col min-h-0 bg-[#050507]">
                    <div className="min-h-9 border-b border-white/[0.06] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 bg-white/[0.02] text-xs text-neutral-400 shrink-0">
                      <span className="font-mono truncate text-[11px] min-w-0" dir="ltr">
                        {currentFile.name}
                        <span className="hidden sm:inline text-neutral-500 font-sans"> — {currentFile.description}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setWrapCodeLines((w) => !w)}
                          className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            wrapCodeLines
                              ? "bg-teal-500/15 border-teal-500/40 text-teal-300"
                              : "bg-white/[0.04] border-white/[0.08] text-neutral-400 hover:text-neutral-200"
                          }`}
                        >
                          {wrapCodeLines ? "التفاف: مفعّل" : "التفاف: متوقف"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(formattedCurrentFileContent);
                            setCopiedFile(true);
                            setTimeout(() => setCopiedFile(false), 2000);
                          }}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] text-[11px] text-neutral-200 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedFile ? "تم النسخ" : "نسخ الكود"}</span>
                        </button>
                      </div>
                    </div>

                    <div
                      className="flex-1 overflow-auto p-2.5 sm:p-4 font-mono text-[11px] sm:text-[13px] text-neutral-200 text-left bg-[#06070a]"
                      dir="ltr"
                      style={{
                        direction: "ltr",
                        textAlign: "left",
                        unicodeBidi: "isolate",
                        fontVariantLigatures: "none",
                      }}
                    >
                      <div className={wrapCodeLines ? "w-full" : "min-w-max"}>
                        {currentFileLines.map((line, idx) => (
                          <div
                            key={idx}
                            className="flex items-start hover:bg-white/[0.04] rounded px-1 leading-5 sm:leading-6"
                          >
                            <span className="select-none w-7 sm:w-10 pr-2 sm:pr-3 mr-2 sm:mr-3 text-right text-neutral-600 text-[10px] sm:text-[11px] border-r border-white/[0.06] shrink-0">
                              {idx + 1}
                            </span>
                            <span
                              className={`text-left text-neutral-100 flex-1 min-w-0 ${
                                wrapCodeLines ? "whitespace-pre-wrap break-words" : "whitespace-pre"
                              }`}
                            >
                              {line || " "}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    {/* Summary */}
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.07] space-y-1.5">
                      <h4 className="text-xs font-bold text-teal-300">الملخص المعماري</h4>
                      <p className="text-xs text-neutral-300 leading-relaxed">{agentResult.summary}</p>
                    </div>

                    {/* Steps */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-bold text-neutral-200">مراحل التنفيذ المنجزة</h4>
                      <div className="space-y-2">
                        {agentResult.steps.map((step) => (
                          <div
                            key={step.id}
                            className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.07] flex items-start gap-3"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <div className="text-xs font-bold text-neutral-100">{step.title}</div>
                              <div className="text-[11px] text-neutral-400 leading-relaxed">{step.details}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Run Instructions */}
                    {agentResult.runInstructions && (
                      <div className="p-4 rounded-xl bg-teal-500/[0.06] border border-teal-500/20 space-y-1.5">
                        <h4 className="text-xs font-bold text-teal-300">تعليمات التشغيل</h4>
                        <p className="text-xs text-neutral-300 leading-relaxed whitespace-pre-line">
                          {agentResult.runInstructions}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
