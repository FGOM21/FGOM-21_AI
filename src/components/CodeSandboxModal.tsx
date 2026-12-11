import React, { useState, useEffect, useRef } from "react";
import JSZip from "jszip";
import {
  X,
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Download,
  Code2,
  Eye,
  Terminal,
  Sparkles,
  Layers,
  FileCode,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Bot,
  Send,
  Loader2,
  SplitSquareVertical,
  Wand2,
  FileText,
  FileJson,
  CheckCircle2,
  Lock,
  LayoutDashboard,
  Boxes,
  Package,
  Shield,
  Zap,
  Upload,
  FolderUp,
  GitBranch,
  Archive,
  AlertCircle,
} from "lucide-react";

import {
  POPULAR_NPM_PACKAGES,
  SANDBOX_TEMPLATES,
  ProjectTemplate,
} from "../data/sandboxTemplates";
import { AppSettings } from "../types";

interface CodeSandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHtml?: string;
  initialCss?: string;
  initialJs?: string;
  title?: string;
  settings?: AppSettings;
  activeModel?: string;
  onSendToChat?: (code: string) => void;
}

export interface SandboxFile {
  id: string;
  name: string;
  lang: "html" | "css" | "js" | "ts" | "py" | "json" | "md";
  content: string;
  icon: string;
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  files: SandboxFile[];
  activeFileId: string;
  installedPackages: string[];
  createdAt: number;
  updatedAt: number;
}

const STUDIO_PROJECTS_STORAGE_KEY = "fgom21_studio_saved_projects_v1";
const STUDIO_ACTIVE_PROJECT_KEY = "fgom21_studio_active_project_id_v1";

export type SuggestionItem = {
  label: string;
  insert: string;
  type: "tag" | "prop" | "keyword" | "function" | "snippet";
  doc: string;
};

// 💡 Intelligent VS Code Auto-complete Dictionary
const INTELLISENSE_DICT: Record<string, SuggestionItem[]> = {
  html: [
    { label: "div", insert: "<div>\n  $0\n</div>", type: "tag", doc: "عنصر حاوية عامة (Division)" },
    { label: "button", insert: "<button class=\"btn\">$0</button>", type: "tag", doc: "زر تفاعلي قابل للنقر" },
    { label: "input", insert: "<input type=\"text\" placeholder=\"$0\" />", type: "tag", doc: "حقل إدخال نصوص" },
    { label: "span", insert: "<span>$0</span>", type: "tag", doc: "نص مضمن (Inline)" },
    { label: "p", insert: "<p>$0</p>", type: "tag", doc: "فقرة نصية (Paragraph)" },
    { label: "h1", insert: "<h1>$0</h1>", type: "tag", doc: "عنوان رئيسي كبير" },
    { label: "form", insert: "<form onsubmit=\"$0\">\n  \n</form>", type: "tag", doc: "نموذج إرسال بيانات" },
    { label: "canvas", insert: "<canvas id=\"canvas\" width=\"800\" height=\"600\"></canvas>", type: "tag", doc: "لوحة رسم تفاعلية (HTML5 Canvas)" },
  ],
  css: [
    { label: "display: flex", insert: "display: flex;\njustify-content: center;\nalign-items: center;", type: "snippet", doc: "صندوق مرن وتوسيط العناصر" },
    { label: "display: grid", insert: "display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(240px, 1fr));\ngap: 1rem;", type: "snippet", doc: "شبكة متجاوبة" },
    { label: "background", insert: "background: #09090b;", type: "prop", doc: "لون الخلفية" },
    { label: "color", insert: "color: #10b981;", type: "prop", doc: "لون النصوص" },
    { label: "border-radius", insert: "border-radius: 12px;", type: "prop", doc: "استدارة الحواف" },
  ],
  js: [
    { label: "function", insert: "function $0() {\n  \n}", type: "keyword", doc: "تعريف دالة برمجية" },
    { label: "const", insert: "const $0 = ;", type: "keyword", doc: "تعريف متغير ثابت" },
    { label: "console.log", insert: "console.log($0);", type: "function", doc: "طباعة مخرجات في لوحة الـ Console" },
    { label: "document.querySelector", insert: "document.querySelector(\"$0\")", type: "function", doc: "تحديد عنصر بمحدد CSS" },
    { label: "fetch", insert: "fetch(\"$0\")\n  .then(res => res.json())\n  .then(data => console.log(data));", type: "snippet", doc: "طلب بيانات من واجهة API" },
  ],
  py: [
    { label: "def function", insert: "def $0():\n    pass", type: "keyword", doc: "تعريف دالة في بايثون" },
    { label: "print", insert: "print($0)", type: "function", doc: "طباعة نص في بايثون" },
    { label: "for i in range", insert: "for i in range($0):\n    print(i)", type: "snippet", doc: "حلقة تكرار بايثون" },
    { label: "import pandas", insert: "import pandas as pd\nimport numpy as np", type: "snippet", doc: "استيراد مكتبات تحليل البيانات" },
  ],
};

// 🔐 Built-in Login Page Preset Project
const LOGIN_PRESET = {
  html: `<div class="login-container">
  <div class="login-box">
    <div class="brand">
      <div class="logo">⚡</div>
      <h2>تسجيل الدخول إلى FGOM21 AI</h2>
      <p>أدخل بياناتك للوصول إلى بيئة التطوير المتقدمة</p>
    </div>

    <form id="loginForm" onsubmit="handleLogin(event)">
      <div class="input-group">
        <label>البريد الإلكتروني:</label>
        <input type="email" id="email" required placeholder="user@domain.com" />
      </div>

      <div class="input-group">
        <label>كلمة المرور:</label>
        <div class="password-wrapper">
          <input type="password" id="password" required placeholder="••••••••" />
          <button type="button" onclick="togglePassword()" class="toggle-btn">👁️</button>
        </div>
      </div>

      <div class="form-actions">
        <label class="remember"><input type="checkbox" checked /> تذكرني</label>
        <a href="#" onclick="alert('تم إرسال رابط استعادة كلمة المرور إلى بريدك!')">نسيت كلمة المرور؟</a>
      </div>

      <button type="submit" class="submit-btn">دخول المنصة 🚀</button>
    </form>

    <div id="statusMessage" class="status-msg"></div>
  </div>
</div>`,
  css: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', system-ui, sans-serif; }
body { background: #09090b; color: #f4f4f5; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 1.5rem; direction: rtl; }
.login-container { width: 100%; max-width: 420px; }
.login-box { background: rgba(24, 24, 27, 0.85); border: 1px solid rgba(16, 185, 129, 0.3); backdrop-filter: blur(16px); padding: 2.5rem; border-radius: 24px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7); }
.brand { text-align: center; margin-bottom: 2rem; }
.logo { font-size: 2.5rem; margin-bottom: 0.5rem; }
h2 { font-size: 1.4rem; font-weight: 800; color: #fff; margin-bottom: 0.5rem; }
p { font-size: 0.85rem; color: #a1a1aa; }
.input-group { margin-bottom: 1.25rem; text-align: right; }
.input-group label { display: block; font-size: 0.8rem; font-weight: 700; color: #d4d4d8; margin-bottom: 0.4rem; }
.input-group input { width: 100%; background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 0.75rem 1rem; color: #fff; font-size: 0.9rem; outline: none; transition: border-color 0.2s; }
.input-group input:focus { border-color: #10b981; }
.password-wrapper { position: relative; }
.toggle-btn { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; font-size: 1rem; }
.form-actions { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; margin-bottom: 1.5rem; color: #a1a1aa; }
.form-actions a { color: #10b981; text-decoration: none; font-weight: 600; }
.submit-btn { width: 100%; padding: 0.85rem; background: #10b981; color: #000; font-weight: 800; font-size: 0.95rem; border: none; border-radius: 12px; cursor: pointer; transition: background 0.2s; }
.submit-btn:hover { background: #059669; }
.status-msg { margin-top: 1rem; text-align: center; font-size: 0.85rem; font-weight: bold; }`,
  js: `function togglePassword() {
  const pwd = document.getElementById('password');
  pwd.type = pwd.type === 'password' ? 'text' : 'password';
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('email').value;
  const status = document.getElementById('statusMessage');

  status.style.color = '#10b981';
  status.innerText = '⚡ جاري التحقق وتسجيل الدخول...';

  setTimeout(() => {
    status.innerText = '🎉 تم تسجيل الدخول بنجاح! مرحباً بك ' + email.split('@')[0];
    console.log('Login successful for:', email);
  }, 800);
}`,
};

const INITIAL_FILES: SandboxFile[] = [
  {
    id: "f-html",
    name: "index.html",
    lang: "html",
    icon: "🌐",
    content: `<div class="hero">
  <div class="badge">🚀 منصة FGOM21 AI</div>
  <h1>المستقبل يبدأ بكود نظيف ومحترف</h1>
  <p>استوديو VS Code المتقدم مع تشغيل مباشر ومساعد الذكاء الاصطناعي الحقيقي.</p>
  <div class="actions">
    <button onclick="showAlert()" class="btn primary">ابدأ التجربة الآن</button>
    <button class="btn secondary">استكشف الميزات</button>
  </div>
</div>`,
  },
  {
    id: "f-css",
    name: "styles.css",
    lang: "css",
    icon: "🎨",
    content: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, sans-serif; }
body { background: #09090b; color: #f4f4f5; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; direction: rtl; }
.hero { text-align: center; max-width: 600px; }
.badge { display: inline-block; padding: 6px 14px; background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; border-radius: 999px; color: #10b981; font-size: 13px; font-weight: bold; margin-bottom: 1.5rem; }
h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #fff, #9ca3af); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
p { color: #a1a1aa; line-height: 1.6; margin-bottom: 2rem; }
.actions { display: flex; gap: 1rem; justify-content: center; }
.btn { padding: 10px 24px; border-radius: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s; border: none; }
.btn.primary { background: #10b981; color: #000; }
.btn.primary:hover { background: #059669; }
.btn.secondary { background: #27272a; color: #fff; border: 1px solid #3f3f46; }
.btn.secondary:hover { background: #3f3f46; }`,
  },
  {
    id: "f-js",
    name: "script.js",
    lang: "js",
    icon: "⚡",
    content: `function showAlert() {
  console.log("تم تشغيل كود المبرمج بنجاح في استوديو FGOM21 AI!");
  alert("مرحباً بك في استوديو الأكواد الذكي FGOM21 Code Studio!");
}`,
  },
  {
    id: "f-py",
    name: "main.py",
    lang: "py",
    icon: "🐍",
    content: `# برنامج بايثون ذكي مع استوديو FGOM21 AI
def calculate_metrics(numbers):
    total = sum(numbers)
    avg = total / len(numbers) if numbers else 0
    return {"sum": total, "average": avg}

data = [10, 25, 40, 85, 100]
results = calculate_metrics(data)
print("📊 نتائج تحليل بيانات بايثون:")
print(f"المجموع: {results['sum']}")
print(f"المتوسط: {results['average']}")
`,
  },
];

export const CodeSandboxModal: React.FC<CodeSandboxModalProps> = ({
  isOpen,
  onClose,
  initialHtml,
  initialCss,
  initialJs,
  title = "محرر واستوديو VS Code المتكامل (FGOM21 Studio)",
  settings,
  activeModel,
  onSendToChat,
}) => {
  // 🗂️ Multi-Project Browser Auto-Save Workspace Manager
  const [projects, setProjects] = useState<StudioProject[]>(() => {
    try {
      const raw = localStorage.getItem(STUDIO_PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].files)) {
          return parsed;
        }
      }
    } catch {}
    const now = Date.now();
    return [
      {
        id: "proj-default",
        name: "مشروعي الأساسي",
        description: "تطبيق ويب تفاعلي مع سكريبت بايثون تجريبي",
        files: INITIAL_FILES,
        activeFileId: "f-html",
        installedPackages: ["canvas-confetti", "lucide-react", "crypto-js"],
        createdAt: now,
        updatedAt: now,
      },
    ];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const savedId = localStorage.getItem(STUDIO_ACTIVE_PROJECT_KEY);
      if (savedId) return savedId;
    } catch {}
    return "proj-default";
  });

  const currentProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  // 📂 Multi-file State Management (Initialized from Saved Active Project)
  const [files, setFiles] = useState<SandboxFile[]>(() => currentProject.files);
  const [activeFileId, setActiveFileId] = useState<string>(() => currentProject.activeFileId || currentProject.files[0]?.id || "f-html");

  // Projects Modal & Editor State
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [newProjStarter, setNewProjStarter] = useState<"web" | "python" | "empty">("web");
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [editProjName, setEditProjName] = useState("");
  const [editProjDesc, setEditProjDesc] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [isRunningPython, setIsRunningPython] = useState(false);

  // 🤖 Right AI Side Drawer State
  const [showAiDrawer, setShowAiDrawer] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : false
  );
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<Array<{
    role: "user" | "assistant";
    text: string;
    codeToInsert?: string;
    multiFilePayload?: { html?: string; css?: string; js?: string };
    fileUpdates?: Array<{ fileName: string; content: string }>;
  }>>([
    {
      role: "assistant",
      text: "مرحباً بك! أنا مساعد الذكاء الاصطناعي المدمج داخل استوديو FGOM21. أستطيع قراءة جميع ملفات مشروعك الحالي (ويب أو Python) وتعديلها أو بناء ميزات جديدة وتطبيقها فوراً!",
    },
  ]);
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  const [showPreviewPane, setShowPreviewPane] = useState(true);
  const [mobileStudioTab, setMobileStudioTab] = useState<"code" | "preview">("code");
  const [wordWrap, setWordWrap] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const lineGutterRef = useRef<HTMLDivElement>(null);
  const [consoleLogs, setConsoleLogs] = useState<Array<{ type: string; message: string; time: string }>>([]);
  const [showConsole, setShowConsole] = useState(false);
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalHistory, setTerminalHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isTerminalRunning, setIsTerminalRunning] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // 🚀 Push to GitHub Modal State
  const [showPushModal, setShowPushModal] = useState(false);
  const [pushRepoName, setPushRepoName] = useState("");
  const [pushBranch, setPushBranch] = useState("main");
  const [pushCommitMsg, setPushCommitMsg] = useState("Update project from FGOM21 AI Code Studio");
  const [pushCreateNew, setPushCreateNew] = useState(false);
  const [pushIsPrivate, setPushIsPrivate] = useState(false);
  const [isPushingGithub, setIsPushingGithub] = useState(false);
  const [pushStatus, setPushStatus] = useState<{ type: "success" | "error"; text: string; url?: string } | null>(null);

  const appendTerm = (message: string, type: "info" | "log" | "error" | "cmd" | "success" = "log") => {
    setConsoleLogs((prev) => [
      ...prev,
      { type, message, time: new Date().toLocaleTimeString("ar-SA") },
    ]);
  };

  useEffect(() => {
    if (showConsole) {
      terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [consoleLogs, showConsole]);

  const handlePushToGitHub = async (opts?: {
    repo?: string;
    branch?: string;
    message?: string;
    createIfMissing?: boolean;
    isPrivate?: boolean;
  }) => {
    const targetRepo = (opts?.repo ?? pushRepoName).trim();
    const targetBranch = (opts?.branch ?? pushBranch).trim() || "main";
    const targetMsg = (opts?.message ?? pushCommitMsg).trim() || "Update from FGOM21 Code Studio";
    const createMissing = opts?.createIfMissing ?? pushCreateNew;
    const makePrivate = opts?.isPrivate ?? pushIsPrivate;

    if (!githubToken) {
      const msg = "يرجى تسجيل الدخول بحساب GitHub أو ربط توكن PAT من زر «استيراد» أولاً حتى تتمكن من الرفع.";
      setPushStatus({ type: "error", text: msg });
      appendTerm(`❌ ${msg}`, "error");
      return;
    }
    if (!targetRepo) {
      const msg = "يرجى تحديد اسم المستودع (مثال: owner/repo أو اسم مستودع جديد).";
      setPushStatus({ type: "error", text: msg });
      appendTerm(`❌ ${msg}`, "error");
      return;
    }

    setIsPushingGithub(true);
    setPushStatus(null);
    appendTerm(`🚀 جاري رفع ${files.length} ملف إلى GitHub (${targetRepo} @ ${targetBranch})...`, "info");

    try {
      const res = await fetch("/api/github/push-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: githubToken,
          repoUrl: targetRepo,
          branch: targetBranch,
          commitMessage: targetMsg,
          files: files.map((f) => ({ name: f.name, content: f.content })),
          createIfMissing: createMissing,
          isPrivate: makePrivate,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "فشل رفع الملفات إلى GitHub.");
      }

      const okMsg = `تم رفع ${data.filesPushed} ملف بنجاح إلى ${data.fullName} (branch: ${data.branch}, commit: ${data.commitSha})`;
      setPushStatus({ type: "success", text: okMsg, url: data.commitUrl || data.repoUrl });
      appendTerm(`✅ ${okMsg}\n🔗 ${data.commitUrl || data.repoUrl}`, "success");
    } catch (err: any) {
      const errMsg = err?.message || "حدث خطأ أثناء الرفع إلى GitHub.";
      setPushStatus({ type: "error", text: errMsg });
      appendTerm(`❌ ${errMsg}`, "error");
    } finally {
      setIsPushingGithub(false);
    }
  };

  const executeTerminalCommand = async (rawCmd: string) => {
    const cmdLine = rawCmd.trim();
    if (!cmdLine) return;

    setTerminalHistory((prev) => [cmdLine, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);
    setTerminalInput("");
    appendTerm(`$ ${cmdLine}`, "cmd");

    const parts = cmdLine.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    const command = (parts[0] || "").toLowerCase();
    const args = parts.slice(1).map((a) => a.replace(/^"|"$/g, ""));

    setIsTerminalRunning(true);
    try {
      if (command === "clear" || command === "cls") {
        setConsoleLogs([]);
        return;
      }

      if (command === "help") {
        appendTerm(
          [
            "الأوامر المتاحة في تيرمنال FGOM21 Studio:",
            "  ls / dir                      عرض جميع ملفات المشروع",
            "  cat <file>                    طباعة محتوى ملف",
            "  touch <file>                  إنشاء ملف جديد وفتحه",
            "  rm <file>                     حذف ملف من المشروع",
            "  node <file.js> | node -e \"..\" تشغيل كود JavaScript مباشرة",
            "  npm install <pkg>             تثبيت حزمة NPM حقيقية",
            "  npm list                      عرض حزم NPM المثبتة",
            "  git status                    عرض حالة المشروع وحساب GitHub",
            "  git clone <owner/repo>        سحب مستودع كامل من GitHub",
            "  git push <repo> [branch] [--new] [--private]  رفع المشروع إلى GitHub",
            "  run                           تشغيل وتحديث المعاينة الحية",
            "  zip                           تحميل كامل المشروع كملف ZIP",
            "  clear                         مسح شاشة التيرمنال",
          ].join("\n"),
          "info"
        );
        return;
      }

      if (command === "pwd") {
        appendTerm("/workspace/fgom21-studio-project", "log");
        return;
      }

      if (command === "whoami") {
        appendTerm(githubUser ? `@${githubUser.login} (GitHub Connected)` : "fgom21-developer", "log");
        return;
      }

      if (command === "echo") {
        appendTerm(args.join(" "), "log");
        return;
      }

      if (command === "ls" || command === "dir") {
        const listing = files
          .map((f) => `${f.icon} ${f.name.padEnd(28, " ")} (${f.content.length} bytes)`)
          .join("\n");
        appendTerm(listing || "(لا توجد ملفات)", "log");
        return;
      }

      if (command === "cat") {
        const target = args[0];
        if (!target) {
          appendTerm("الاستخدام: cat <filename>", "error");
          return;
        }
        const found = files.find((f) => f.name === target || f.name.endsWith(`/${target}`));
        if (!found) {
          appendTerm(`الملف غير موجود: ${target}`, "error");
          return;
        }
        appendTerm(found.content, "log");
        return;
      }

      if (command === "touch") {
        const target = args[0];
        if (!target) {
          appendTerm("الاستخدام: touch <filename>", "error");
          return;
        }
        if (files.some((f) => f.name === target)) {
          appendTerm(`الملف موجود مسبقاً: ${target}`, "info");
          return;
        }
        const meta = detectFileMeta(target);
        const created: SandboxFile = {
          id: `f-${Date.now()}`,
          name: target,
          lang: meta.lang,
          icon: meta.icon,
          content: "",
        };
        setFiles((prev) => [...prev, created]);
        setActiveFileId(created.id);
        appendTerm(`✅ تم إنشاء الملف: ${target}`, "success");
        return;
      }

      if (command === "rm") {
        const target = args[0];
        if (!target) {
          appendTerm("الاستخدام: rm <filename>", "error");
          return;
        }
        const found = files.find((f) => f.name === target);
        if (!found) {
          appendTerm(`الملف غير موجود: ${target}`, "error");
          return;
        }
        if (files.length <= 1) {
          appendTerm("لا يمكن حذف آخر ملف متبقي في المشروع.", "error");
          return;
        }
        const next = files.filter((f) => f.id !== found.id);
        setFiles(next);
        if (activeFileId === found.id) setActiveFileId(next[0].id);
        appendTerm(`🗑️ تم حذف الملف: ${target}`, "info");
        return;
      }

      if (command === "run") {
        handleRun();
        appendTerm("⚡ تم تشغيل المشروع وتحديث المعاينة الحية.", "success");
        return;
      }

      if (command === "zip") {
        await handleDownloadProjectZip();
        appendTerm("📦 تم تجهيز وتنزيل ملف fgom21-studio-project.zip", "success");
        return;
      }

      if (command === "npm") {
        const sub = (args[0] || "").toLowerCase();
        if (sub === "install" || sub === "i" || sub === "add") {
          const pkg = args[1];
          if (!pkg) {
            appendTerm("الاستخدام: npm install <package-name>", "error");
            return;
          }
          handleAddPackage(pkg);
          appendTerm(`📦 added ${pkg} (ESM CDN Ready)`, "success");
          return;
        }
        if (sub === "uninstall" || sub === "rm" || sub === "remove") {
          const pkg = args[1];
          if (!pkg) {
            appendTerm("الاستخدام: npm uninstall <package-name>", "error");
            return;
          }
          handleRemovePackage(pkg);
          appendTerm(`🗑️ removed ${pkg}`, "info");
          return;
        }
        if (sub === "list" || sub === "ls") {
          appendTerm(
            installedPackages.length > 0
              ? `الحزم المثبتة (${installedPackages.length}):\n` + installedPackages.map((p) => `  ├── ${p}`).join("\n")
              : "لا توجد حزم NPM مثبتة حالياً.",
            "log"
          );
          return;
        }
        if (sub === "run") {
          handleRun();
          appendTerm(`▶ Running script "${args[1] || "dev"}" -> Live Preview Updated`, "success");
          return;
        }
        appendTerm("أوامر npm المدعومة: npm install <pkg>, npm uninstall <pkg>, npm list, npm run dev", "info");
        return;
      }

      if (command === "node") {
        let codeToRun = "";
        if (args[0] === "-e" || args[0] === "--eval") {
          codeToRun = args.slice(1).join(" ");
        } else {
          const target = args[0] || activeFile.name;
          const found = files.find((f) => f.name === target || f.name.endsWith(`/${target}`));
          if (!found) {
            appendTerm(`الملف غير موجود: ${target}`, "error");
            return;
          }
          codeToRun = found.content;
        }

        const captured: string[] = [];
        const safeConsole = {
          log: (...a: unknown[]) => captured.push(a.map((v) => (typeof v === "object" ? JSON.stringify(v, null, 2) : String(v))).join(" ")),
          info: (...a: unknown[]) => captured.push(a.map(String).join(" ")),
          warn: (...a: unknown[]) => captured.push("⚠️ " + a.map(String).join(" ")),
          error: (...a: unknown[]) => captured.push("❌ " + a.map(String).join(" ")),
        };

        try {
          const fn = new Function("console", `"use strict";\n${codeToRun}`);
          const result = fn(safeConsole);
          if (captured.length > 0) {
            appendTerm(captured.join("\n"), "log");
          }
          if (result !== undefined) {
            appendTerm(typeof result === "object" ? JSON.stringify(result, null, 2) : String(result), "success");
          } else if (captured.length === 0) {
            appendTerm("✓ تم تنفيذ الكود بنجاح (بدون مخرجات).", "success");
          }
        } catch (execErr: any) {
          appendTerm(`RuntimeError: ${execErr?.message || String(execErr)}`, "error");
        }
        return;
      }

      if (command === "python" || command === "python3") {
        const target = args[0] || (activeFile.lang === "py" ? activeFile.name : files.find((f) => f.lang === "py")?.name);
        if (!target) {
          appendTerm("لا يوجد ملف بايثون في المشروع. أنشئ ملفاً مثل main.py أولاً.", "error");
          return;
        }
        await handleRunPython(target);
        return;
      }

      if (command === "git") {
        const sub = (args[0] || "").toLowerCase();
        if (sub === "status") {
          appendTerm(
            [
              `On workspace: FGOM21 Code Studio`,
              `Files ready: ${files.length} (${files.map((f) => f.name).slice(0, 6).join(", ")}${files.length > 6 ? "..." : ""})`,
              `GitHub Auth: ${githubUser ? `Connected as @${githubUser.login}` : "Not connected (use «استيراد» or «رفع إلى GitHub» to sign in)"}`,
            ].join("\n"),
            "info"
          );
          return;
        }
        if (sub === "clone") {
          const url = args[1];
          if (!url) {
            appendTerm("الاستخدام: git clone <owner/repo>", "error");
            return;
          }
          appendTerm(`📥 جاري سحب المستودع ${url} من GitHub...`, "info");
          await handleImportFromGitHub(url, args[2]);
          return;
        }
        if (sub === "push") {
          const flags = new Set(args.filter((a) => a.startsWith("--")));
          const positional = args.slice(1).filter((a) => !a.startsWith("--"));
          const repoArg = positional[0] || pushRepoName;
          const branchArg = positional[1] || pushBranch || "main";
          if (!repoArg) {
            setShowPushModal(true);
            appendTerm("فتح نافذة الرفع إلى GitHub لاختيار المستودع...", "info");
            return;
          }
          await handlePushToGitHub({
            repo: repoArg,
            branch: branchArg,
            createIfMissing: flags.has("--new"),
            isPrivate: flags.has("--private"),
          });
          return;
        }
        appendTerm("أوامر git المدعومة: git status, git clone <owner/repo>, git push <owner/repo> [branch] [--new] [--private]", "info");
        return;
      }

      appendTerm(`الأمر غير معروف: "${command}". اكتب help لعرض جميع الأوامر المتاحة.`, "error");
    } finally {
      setIsTerminalRunning(false);
    }
  };
  const [isFullScreen, setIsFullScreen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [runKey, setRunKey] = useState(0);

  // 📥 Project Importer State (GitHub Repo / Local Files / Folder / ZIP)
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTab, setImportTab] = useState<"github" | "local">("github");
  const [importMode, setImportMode] = useState<"new_project" | "replace" | "append">("new_project");
  const [githubImportUrl, setGithubImportUrl] = useState("");
  const [githubImportBranch, setGithubImportBranch] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  // 🔐 GitHub Auth State (OAuth Popup + Instant PAT for Public & Private Repos)
  const [githubOAuthConfigured, setGithubOAuthConfigured] = useState(false);
  const [githubToken, setGithubToken] = useState<string>(() => {
    try {
      return localStorage.getItem("fgom21_github_studio_token") || "";
    } catch {
      return "";
    }
  });
  const [githubTokenInput, setGithubTokenInput] = useState("");
  const [showGithubTokenBox, setShowGithubTokenBox] = useState(false);
  const [githubUser, setGithubUser] = useState<{ login: string; name: string; avatarUrl: string } | null>(null);
  const [githubRepos, setGithubRepos] = useState<
    Array<{
      id: number;
      name: string;
      fullName: string;
      private: boolean;
      defaultBranch: string;
      language: string;
      htmlUrl: string;
    }>
  >([]);
  const [githubRepoSearch, setGithubRepoSearch] = useState("");
  const [isLoadingGithubRepos, setIsLoadingGithubRepos] = useState(false);

  const fetchGithubAccountRepos = async (tokenToUse: string) => {
    const clean = tokenToUse.trim();
    if (!clean) return;
    setIsLoadingGithubRepos(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/github/studio/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: clean }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "توكن GitHub غير صالح.");
      }
      setGithubToken(clean);
      try {
        localStorage.setItem("fgom21_github_studio_token", clean);
      } catch {}
      setGithubUser(data.user);
      setGithubRepos(data.repos || []);
      setShowGithubTokenBox(false);
      setGithubTokenInput("");
    } catch (err: any) {
      setImportStatus({
        type: "error",
        text: err?.message || "تعذر الاتصال بحساب GitHub.",
      });
    } finally {
      setIsLoadingGithubRepos(false);
    }
  };

  useEffect(() => {
    if (!showImportModal) return;
    fetch("/api/github/studio/oauth-status")
      .then((r) => r.json())
      .then((d) => setGithubOAuthConfigured(Boolean(d?.oauthConfigured)))
      .catch(() => setGithubOAuthConfigured(false));

    if (githubToken && !githubUser) {
      fetchGithubAccountRepos(githubToken);
    }
  }, [showImportModal]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "FGOM21_GITHUB_AUTH" && typeof event.data.token === "string") {
        fetchGithubAccountRepos(event.data.token);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const handleGithubOAuthLogin = () => {
    if (!githubOAuthConfigured) {
      setShowGithubTokenBox(true);
      setImportStatus({
        type: "error",
        text: "زر OAuth التلقائي يتطلب إضافة GITHUB_OAUTH_CLIENT_ID و GITHUB_OAUTH_CLIENT_SECRET في إعدادات الخادم. يمكنك الربط الفوري الآن عبر توكن GitHub بالأسفل!",
      });
      return;
    }
    const w = 540;
    const h = 680;
    const left = window.screenX + (window.outerWidth - w) / 2;
    const top = window.screenY + (window.outerHeight - h) / 2;
    window.open(
      "/api/github/studio/oauth/start",
      "fgom21_github_oauth",
      `width=${w},height=${h},left=${left},top=${top},noopener=no`
    );
  };

  const handleDisconnectGithub = () => {
    setGithubToken("");
    setGithubUser(null);
    setGithubRepos([]);
    setGithubRepoSearch("");
    try {
      localStorage.removeItem("fgom21_github_studio_token");
    } catch {}
  };

  const detectFileMeta = (fileName: string): { lang: SandboxFile["lang"]; icon: string } => {
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    if (ext === "html" || ext === "htm" || ext === "svg") return { lang: "html", icon: "🌐" };
    if (ext === "css" || ext === "scss" || ext === "sass" || ext === "less") return { lang: "css", icon: "🎨" };
    if (ext === "js" || ext === "jsx" || ext === "mjs" || ext === "cjs") return { lang: "js", icon: "⚡" };
    if (ext === "ts" || ext === "tsx") return { lang: "ts", icon: "📘" };
    if (ext === "py") return { lang: "py", icon: "🐍" };
    if (ext === "json" || ext === "yml" || ext === "yaml" || ext === "toml") return { lang: "json", icon: "📦" };
    return { lang: "md", icon: "📝" };
  };

  const applyImportedFiles = (
    incoming: Array<{ name: string; content: string }>,
    sourceLabel: string,
    suggestedMeta?: { name?: string; description?: string }
  ) => {
    if (incoming.length === 0) return;
    const timestamp = Date.now();
    const mapped: SandboxFile[] = incoming.map((item, idx) => {
      const meta = detectFileMeta(item.name);
      return {
        id: `imp-${timestamp}-${idx}`,
        name: item.name,
        lang: meta.lang,
        icon: meta.icon,
        content: item.content,
      };
    });

    if (importMode === "new_project") {
      const derivedFolder = incoming[0]?.name.includes("/")
        ? incoming[0].name.split("/")[0]
        : "";
      const projTitle =
        suggestedMeta?.name?.trim() ||
        derivedFolder ||
        `مشروع مستورد (${new Date().toLocaleDateString("ar-SA")})`;
      const hasPy = mapped.some((f) => f.lang === "py");
      const projDesc =
        suggestedMeta?.description?.trim() ||
        (hasPy
          ? `مشروع بايثون (${mapped.length} ملف) مستورد من ${sourceLabel}`
          : `مشروع برمجي (${mapped.length} ملف) مستورد من ${sourceLabel}`);
      const newProj: StudioProject = {
        id: `proj-${timestamp}`,
        name: projTitle,
        description: projDesc,
        files: mapped,
        activeFileId: mapped[0].id,
        installedPackages: ["canvas-confetti", "lucide-react", "crypto-js"],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setFiles(mapped);
      setActiveFileId(mapped[0].id);
    } else if (importMode === "replace") {
      setFiles(mapped);
      setActiveFileId(mapped[0].id);
    } else {
      setFiles((prev) => {
        const byName = new Map(prev.map((f) => [f.name, f]));
        mapped.forEach((f) => byName.set(f.name, f));
        return Array.from(byName.values());
      });
      setActiveFileId(mapped[0].id);
    }

    setRunKey((k) => k + 1);
    setConsoleLogs((prev) => [
      ...prev,
      {
        type: "info",
        message: `📥 تم استيراد وحفظ ${mapped.length} ملف في المتصفح بنجاح من ${sourceLabel}`,
        time: new Date().toLocaleTimeString("ar-SA"),
      },
    ]);
  };

  const handleImportFromGitHub = async (overrideUrl?: string, overrideBranch?: string) => {
    const cleanUrl = (overrideUrl ?? githubImportUrl).trim();
    const cleanBranch = (overrideBranch ?? githubImportBranch).trim();
    if (!cleanUrl) {
      setImportStatus({ type: "error", text: "يرجى إدخال رابط مستودع GitHub أولاً." });
      return;
    }

    setIsImporting(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/github/import-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl: cleanUrl,
          branch: cleanBranch || undefined,
          token: githubToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "تعذر سحب ملفات المستودع من GitHub.");
      }

      applyImportedFiles(
        data.files.map((f: any) => ({ name: f.path || f.name, content: f.content })),
        `GitHub (${data.repo?.fullName || cleanUrl})`,
        {
          name: data.repo?.name || cleanUrl.split("/").pop(),
          description: data.repo?.description || `مستودع GitHub: ${data.repo?.fullName || cleanUrl}`,
        }
      );
      setImportStatus({
        type: "success",
        text: `تم سحب ${data.files.length} ملف بنجاح من ${data.repo?.fullName || cleanUrl}!`,
      });
      setTimeout(() => {
        setShowImportModal(false);
        setImportStatus(null);
      }, 900);
    } catch (err: any) {
      setImportStatus({
        type: "error",
        text: err?.message || "حدث خطأ غير متوقع أثناء سحب المستودع.",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportLocalFiles = async (fileList: FileList | File[]) => {
    const list = Array.from(fileList);
    if (list.length === 0) return;

    setIsImporting(true);
    setImportStatus(null);
    const IGNORED_PATH = /(^|\/)(node_modules|\.git|dist|build|\.next|__pycache__|\.venv)\//i;
    const collected: Array<{ name: string; content: string }> = [];

    try {
      for (const file of list) {
        if (collected.length >= 60) break;

        // Automatically unpack .zip archives in-browser using JSZip
        if (file.name.toLowerCase().endsWith(".zip")) {
          const zip = await JSZip.loadAsync(file);
          const entries = Object.values(zip.files).filter((entry) => !entry.dir);
          for (const entry of entries) {
            if (collected.length >= 60) break;
            if (IGNORED_PATH.test(entry.name)) continue;
            // Strip top-level single wrapper folder if present
            const cleanPath = entry.name.replace(/^\/+/, "");
            try {
              const text = await entry.async("string");
              if (text.includes("\u0000") || text.length > 250_000) continue;
              collected.push({ name: cleanPath, content: text });
            } catch {
              continue;
            }
          }
          continue;
        }

        const relPath = (file as any).webkitRelativePath || file.name;
        if (IGNORED_PATH.test(relPath) || file.size > 250_000) continue;
        const text = await file.text();
        if (text.includes("\u0000")) continue;
        collected.push({ name: relPath, content: text });
      }

      if (collected.length === 0) {
        setImportStatus({
          type: "error",
          text: "لم يتم العثور على ملفات كود نصية صالحة داخل الملفات المحددة.",
        });
        return;
      }

      const firstZip = list.find((f) => f.name.toLowerCase().endsWith(".zip"));
      const suggestedLocalName = firstZip
        ? firstZip.name.replace(/\.zip$/i, "")
        : collected[0]?.name.includes("/")
          ? collected[0].name.split("/")[0]
          : undefined;

      applyImportedFiles(collected, "الجهاز المحلي", {
        name: suggestedLocalName,
        description: suggestedLocalName
          ? `مشروع "${suggestedLocalName}" مرفوع من الجهاز (${collected.length} ملف)`
          : undefined,
      });
      setImportStatus({
        type: "success",
        text: `تم تحميل ${collected.length} ملف داخل الاستوديو بنجاح!`,
      });
      setTimeout(() => {
        setShowImportModal(false);
        setImportStatus(null);
      }, 900);
    } catch (err: any) {
      setImportStatus({
        type: "error",
        text: err?.message || "حدث خطأ أثناء قراءة الملفات.",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadProjectZip = async () => {
    try {
      const zip = new JSZip();
      files.forEach((f) => {
        zip.file(f.name.replace(/^\/+/, ""), f.content);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fgom21-studio-project.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate project ZIP:", err);
      handleDownloadAllFiles();
    }
  };

  // New File Creator Modal State
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  // 📦 NPM Packages Manager State (Initialized from Saved Active Project)
  const [installedPackages, setInstalledPackages] = useState<string[]>(
    () => currentProject.installedPackages || ["canvas-confetti", "lucide-react", "crypto-js"]
  );
  const [showPackagesModal, setShowPackagesModal] = useState(false);
  const [customPackageName, setCustomPackageName] = useState("");
  const [packageNotice, setPackageNotice] = useState<string | null>(null);

  // 💾 Auto-Save Active Project & All Projects in Browser localStorage
  useEffect(() => {
    setProjects((prev) => {
      const updated = prev.map((p) =>
        p.id === activeProjectId
          ? {
              ...p,
              files,
              activeFileId,
              installedPackages,
              updatedAt: Date.now(),
            }
          : p
      );
      try {
        localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify(updated));
        localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, activeProjectId);
      } catch (e) {
        console.warn("Studio auto-save quota warning:", e);
      }
      return updated;
    });
  }, [files, activeFileId, installedPackages, activeProjectId]);

  const handleSwitchProject = (proj: StudioProject) => {
    setActiveProjectId(proj.id);
    setFiles(proj.files);
    setActiveFileId(proj.activeFileId || proj.files[0]?.id || "");
    setInstalledPackages(proj.installedPackages || []);
    setRunKey((k) => k + 1);
    setShowProjectsModal(false);
    try {
      localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, proj.id);
    } catch {}
  };

  const handleCreateNewProject = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProjName.trim();
    if (!cleanName) return;
    const now = Date.now();
    const starterFiles: SandboxFile[] =
      newProjStarter === "python"
        ? [
            {
              id: `py-${now}`,
              name: "main.py",
              lang: "py",
              icon: "🐍",
              content: `# مشروع بايثون: ${cleanName}\n# الوصف: ${newProjDesc.trim() || "تطبيق بايثون تفاعلي"}\n\ndef main():\n    print("🐍 مرحباً بك في محرك بايثون الحقيقي (Python 3.12) داخل FGOM21 Studio!")\n    items = ["الذكاء الاصطناعي", "الأمن السيبراني", "تطوير الأنظمة"]\n    for idx, item in enumerate(items, 1):\n        print(f"  {idx}. {item}")\n\nif __name__ == "__main__":\n    main()\n`,
            },
            {
              id: `readme-${now}`,
              name: "README.md",
              lang: "md",
              icon: "📝",
              content: `# ${cleanName}\n\n${newProjDesc.trim() || "مشروع بايثون محفوظ محلياً في المتصفح."}\n`,
            },
          ]
        : newProjStarter === "empty"
          ? [
              {
                id: `f-${now}`,
                name: "index.html",
                lang: "html",
                icon: "🌐",
                content: `<!-- ${cleanName} -->\n<div style="padding:2rem;font-family:sans-serif">\n  <h1>${cleanName}</h1>\n</div>`,
              },
            ]
          : INITIAL_FILES.map((f, i) => ({ ...f, id: `f-${now}-${i}` }));

    const createdProj: StudioProject = {
      id: `proj-${now}`,
      name: cleanName,
      description: newProjDesc.trim() || (newProjStarter === "python" ? "مشروع بايثون 3.12" : "مشروع تطوير ويب"),
      files: starterFiles,
      activeFileId: starterFiles[0].id,
      installedPackages: ["canvas-confetti", "lucide-react"],
      createdAt: now,
      updatedAt: now,
    };

    setProjects((prev) => {
      const next = [createdProj, ...prev];
      try {
        localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify(next));
        localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, createdProj.id);
      } catch {}
      return next;
    });
    setActiveProjectId(createdProj.id);
    setFiles(starterFiles);
    setActiveFileId(starterFiles[0].id);
    setInstalledPackages(createdProj.installedPackages);
    setNewProjName("");
    setNewProjDesc("");
    setShowProjectsModal(false);
    setRunKey((k) => k + 1);
  };

  const handleSaveProjectEdit = (projId: string) => {
    if (!editProjName.trim()) return;
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === projId
          ? { ...p, name: editProjName.trim(), description: editProjDesc.trim() || p.description, updatedAt: Date.now() }
          : p
      );
      try {
        localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setEditingProjId(null);
  };

  const makeFreshBlankProject = (): StudioProject => {
    const now = Date.now();
    const blankFile: SandboxFile = {
      id: `f-${now}`,
      name: "index.html",
      lang: "html",
      icon: "🌐",
      content: `<!-- مشروع جديد فارغ -->\n<div style="padding:2rem;font-family:sans-serif;color:#fff;background:#09090b;min-height:100vh">\n  <h1>مشروع جديد</h1>\n</div>`,
    };
    return {
      id: `proj-${now}`,
      name: "مشروع جديد",
      description: "مشروع فارغ جاهز للكتابة أو استيراد ملفاتك",
      files: [blankFile],
      activeFileId: blankFile.id,
      installedPackages: [],
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleDeleteSavedProject = (projId: string) => {
    const remaining = projects.filter((p) => p.id !== projId);
    if (remaining.length === 0) {
      const fresh = makeFreshBlankProject();
      setProjects([fresh]);
      setActiveProjectId(fresh.id);
      setFiles(fresh.files);
      setActiveFileId(fresh.activeFileId);
      setInstalledPackages([]);
      setRunKey((k) => k + 1);
      try {
        localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify([fresh]));
        localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, fresh.id);
      } catch {}
      return;
    }

    setProjects(remaining);
    try {
      localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify(remaining));
    } catch {}
    if (activeProjectId === projId) {
      const nextActive = remaining[0];
      setActiveProjectId(nextActive.id);
      setFiles(nextActive.files);
      setActiveFileId(nextActive.activeFileId || nextActive.files[0]?.id || "");
      setInstalledPackages(nextActive.installedPackages || []);
      setRunKey((k) => k + 1);
      try {
        localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, nextActive.id);
      } catch {}
    }
  };

  const handleClearAllSavedProjects = () => {
    const fresh = makeFreshBlankProject();
    setProjects([fresh]);
    setActiveProjectId(fresh.id);
    setFiles(fresh.files);
    setActiveFileId(fresh.activeFileId);
    setInstalledPackages([]);
    setRunKey((k) => k + 1);
    try {
      localStorage.setItem(STUDIO_PROJECTS_STORAGE_KEY, JSON.stringify([fresh]));
      localStorage.setItem(STUDIO_ACTIVE_PROJECT_KEY, fresh.id);
    } catch {}
  };

  // ⚡ Project Templates State
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);

  const handleAddPackage = (pkgName: string) => {
    const clean = pkgName.trim().toLowerCase();
    if (!clean) return;
    if (installedPackages.includes(clean)) {
      setPackageNotice(`الحزمة "${clean}" مضافة مسبقاً!`);
      setTimeout(() => setPackageNotice(null), 2500);
      return;
    }
    setInstalledPackages((prev) => [...prev, clean]);
    setCustomPackageName("");
    setPackageNotice(`تم تثبيت حزمة NPM "${clean}" وتفعيلها فوراً في المتصفح!`);
    setTimeout(() => setPackageNotice(null), 2500);
    setRunKey((k) => k + 1);
  };

  const handleRemovePackage = (pkgName: string) => {
    setInstalledPackages((prev) => prev.filter((p) => p !== pkgName));
    setPackageNotice(`تمت إزالة الحزمة "${pkgName}".`);
    setTimeout(() => setPackageNotice(null), 2500);
    setRunKey((k) => k + 1);
  };

  const handleApplyTemplate = (tmpl: ProjectTemplate) => {
    setFiles(tmpl.files);
    setActiveFileId(tmpl.files[0].id);
    setInstalledPackages(tmpl.packages);
    setShowTemplatesModal(false);
    setRunKey((k) => k + 1);
    setConsoleLogs([
      {
        type: "log",
        message: `تم تحميل قالب "${tmpl.name}" بنجاح!`,
        time: new Date().toLocaleTimeString("ar-SA"),
      },
    ]);
  };

  const handleDownloadAllFiles = () => {
    files.forEach((file) => {
      const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  // IntelliSense State
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionPos, setSuggestionPos] = useState({ top: 120, left: 160 });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const aiChatEndRef = useRef<HTMLDivElement>(null);

  // Sync initial props into files
  useEffect(() => {
    if (initialHtml !== undefined || initialCss !== undefined || initialJs !== undefined) {
      setFiles((prev) =>
        prev.map((f) => {
          if (f.id === "f-html" && initialHtml !== undefined) return { ...f, content: initialHtml };
          if (f.id === "f-css" && initialCss !== undefined) return { ...f, content: initialCss };
          if (f.id === "f-js" && initialJs !== undefined) return { ...f, content: initialJs };
          return f;
        })
      );
    }
  }, [initialHtml, initialCss, initialJs]);

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];

  const updateActiveFileContent = (newContent: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, content: newContent } : f))
    );
  };

  // Bulk Apply Multi-File Updates Across Any Project Structure (Works with Imported GitHub / ZIP / Python Projects!)
  const handleApplyFileUpdates = (updates: Array<{ fileName: string; content: string }>) => {
    if (!updates || updates.length === 0) return;
    let firstTargetId = activeFileId;

    setFiles((prev) => {
      const next = [...prev];
      updates.forEach((upd, idx) => {
        const cleanName = upd.fileName.trim().replace(/^\/+/, "");
        const baseName = cleanName.split("/").pop()?.toLowerCase() || "";
        let matchIndex = next.findIndex((f) => f.name.toLowerCase() === cleanName.toLowerCase());
        if (matchIndex === -1 && baseName) {
          matchIndex = next.findIndex((f) => f.name.split("/").pop()?.toLowerCase() === baseName);
        }
        if (matchIndex !== -1) {
          next[matchIndex] = { ...next[matchIndex], content: upd.content };
          if (idx === 0) firstTargetId = next[matchIndex].id;
        } else {
          const meta = detectFileMeta(cleanName);
          const created: SandboxFile = {
            id: `ai-${Date.now()}-${idx}`,
            name: cleanName,
            lang: meta.lang,
            icon: meta.icon,
            content: upd.content,
          };
          next.push(created);
          if (idx === 0) firstTargetId = created.id;
        }
      });
      return next;
    });

    if (firstTargetId) setActiveFileId(firstTargetId);
    setRunKey((k) => k + 1);
  };

  const handleApplyFullProject = (payload: { html?: string; css?: string; js?: string }) => {
    const updates: Array<{ fileName: string; content: string }> = [];
    const existingHtml = files.find((f) => f.lang === "html")?.name || "index.html";
    const existingCss = files.find((f) => f.lang === "css")?.name || "styles.css";
    const existingJs = files.find((f) => f.lang === "js")?.name || "script.js";
    if (payload.html !== undefined) updates.push({ fileName: existingHtml, content: payload.html });
    if (payload.css !== undefined) updates.push({ fileName: existingCss, content: payload.css });
    if (payload.js !== undefined) updates.push({ fileName: existingJs, content: payload.js });
    handleApplyFileUpdates(updates);
  };

  // Detect language & icon from extension
  const getFilePropsByName = (filename: string): { lang: SandboxFile["lang"]; icon: string } => {
    const ext = filename.split(".").pop()?.toLowerCase() || "";
    if (ext === "html" || ext === "htm") return { lang: "html", icon: "🌐" };
    if (ext === "css") return { lang: "css", icon: "🎨" };
    if (ext === "js" || ext === "jsx") return { lang: "js", icon: "⚡" };
    if (ext === "ts" || ext === "tsx") return { lang: "ts", icon: "📘" };
    if (ext === "py") return { lang: "py", icon: "🐍" };
    if (ext === "json") return { lang: "json", icon: "📊" };
    if (ext === "md") return { lang: "md", icon: "📝" };
    return { lang: "js", icon: "📄" };
  };

  // Add new dynamic file
  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    const name = newFileName.trim();
    const { lang, icon } = getFilePropsByName(name);
    const newFile: SandboxFile = {
      id: "f-" + Date.now(),
      name,
      lang,
      icon,
      content: lang === "html" ? `<!-- ${name} -->\n<div></div>` : lang === "py" ? `# ${name}\nprint("Hello World")` : `// ${name}\n`,
    };

    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
    setNewFileName("");
    setShowNewFileModal(false);
  };

  // Delete file
  const handleDeleteFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (files.length <= 1) return;
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (activeFileId === id) {
        setActiveFileId(next[0].id);
      }
      return next;
    });
  };

  // Generate full composite HTML for iframe preview (Supports multi-CSS/JS & Flask/Jinja HTML templates!)
  const generateSourceDoc = () => {
    const preferredHtml =
      (activeFile.lang === "html" ? activeFile : null) ||
      files.find((f) => /(^|\/)index\.html?$/i.test(f.name)) ||
      files.find((f) => f.lang === "html");
    const rawHtml = preferredHtml?.content || "";
    // Clean basic Jinja2 template tags so Flask/Django HTML templates render cleanly in Live Preview
    const htmlF = rawHtml
      .replace(/\{%[\s\S]*?%\}/g, "")
      .replace(/\{\{\s*url_for\([^)]*\)\s*\}\}/g, "#");
    const cssF = files
      .filter((f) => f.lang === "css")
      .map((f) => f.content)
      .join("\n\n");
    const jsFiles = files.filter((f) => f.lang === "js" || f.lang === "ts");
    const combinedJs = jsFiles.map((f) => f.content).join("\n\n");
    const needsModule = /(^|\n)\s*(?:import|export)\s/m.test(combinedJs);
    const needsBabel = jsFiles.some((file) => file.lang === "ts") ||
      /<\/?[A-Z][\w.]*[\s/>]/.test(combinedJs) ||
      /<>\s|<\/>/.test(combinedJs);

    const importsMap: Record<string, string> = {
      react: "https://esm.sh/react@19",
      "react/jsx-runtime": "https://esm.sh/react@19/jsx-runtime",
      "react-dom": "https://esm.sh/react-dom@19",
      "react-dom/client": "https://esm.sh/react-dom@19/client",
      "lucide-react": "https://esm.sh/lucide-react",
      "canvas-confetti": "https://esm.sh/canvas-confetti",
      "chart.js": "https://esm.sh/chart.js/auto",
      "chart.js/auto": "https://esm.sh/chart.js/auto",
      three: "https://esm.sh/three",
      axios: "https://esm.sh/axios",
      "framer-motion": "https://esm.sh/framer-motion",
      "crypto-js": "https://esm.sh/crypto-js",
      lodash: "https://esm.sh/lodash-es",
    };

    installedPackages.forEach((pkg) => {
      if (!importsMap[pkg]) {
        importsMap[pkg] = `https://esm.sh/${pkg}`;
      }
    });

    const safeJs = combinedJs.replace(/<\/script/gi, "<\\/script");
    const runtimeMonitor = `<script>
      (function(){
        ["log","warn","error"].forEach(function(type){
          var original = console[type].bind(console);
          console[type] = function(){
            try {
              var message = Array.from(arguments).map(function(value){
                if (value instanceof Error) return value.stack || value.message;
                if (typeof value === "string") return value;
                try { return JSON.stringify(value); } catch (_) { return String(value); }
              }).join(" ");
              window.parent.postMessage({source:"fgom21-sandbox",type:type,message:message},"*");
            } catch (_) {}
            original.apply(console, arguments);
          };
        });
        window.addEventListener("error",function(event){
          console.error(event.message || "تعذر تشغيل JavaScript", event.filename ? event.filename + ":" + event.lineno : "");
        });
        window.addEventListener("unhandledrejection",function(event){
          console.error("Unhandled promise rejection:",event.reason);
        });
      })();
    </script>`;
    const styleBlock = `<style>${cssF}</style>`;
    const scriptBlock = combinedJs.trim()
      ? needsBabel
        ? `<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script><script type="text/babel" data-presets="react,typescript"${needsModule ? ' data-type="module"' : ""}>try {\n${safeJs}\n} catch(error) { console.error(error); }</script>`
        : `<script>try {\n${safeJs}\n} catch(error) { console.error(error); }</script>`
      : "";
    const moduleSupport = needsModule
      ? `<script type="importmap">${JSON.stringify({ imports: importsMap })}</script>`
      : "";

    if (/<html(?:\s|>)/i.test(htmlF)) {
      let documentHtml = htmlF;
      if (!/<meta\s+charset=/i.test(documentHtml)) {
        documentHtml = documentHtml.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}<meta charset="UTF-8">`);
      }
      if (!/<meta[^>]+name=["']viewport["']/i.test(documentHtml)) {
        documentHtml = documentHtml.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}<meta name="viewport" content="width=device-width, initial-scale=1.0">`);
      }
      const headAdditions = `${moduleSupport}${runtimeMonitor}${styleBlock}`;
      if (/<\/head\s*>/i.test(documentHtml)) {
        documentHtml = documentHtml.replace(/<\/head\s*>/i, `${headAdditions}</head>`);
      } else {
        documentHtml = documentHtml.replace(/<html(?:\s[^>]*)?>/i, (htmlTag) => `${htmlTag}<head>${headAdditions}</head>`);
      }
      if (scriptBlock) {
        if (/<\/body\s*>/i.test(documentHtml)) {
          documentHtml = documentHtml.replace(/<\/body\s*>/i, `${scriptBlock}</body>`);
        } else {
          documentHtml += scriptBlock;
        }
      }
      return documentHtml;
    }

    return `<!DOCTYPE html>
<html lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${moduleSupport}
  ${runtimeMonitor}
  ${styleBlock}
</head>
<body>
  ${htmlF}
  ${scriptBlock}
</body>
</html>`;
  };

  // Listen to iframe console messages
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.source === "fgom21-sandbox") {
        setConsoleLogs((prev) => [
          ...prev.slice(-49),
          {
            type: e.data.type || "log",
            message: e.data.message || "",
            time: new Date().toLocaleTimeString("ar-SA"),
          },
        ]);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // 🐍 Real Python 3.12 WebAssembly Engine (Pyodide v0.27.2 — Zero Server RCE, Multi-File Virtual FS)
  const ensurePyodideLoaded = async (): Promise<any> => {
    const win = window as any;
    if (win.__fgom21PyodideInstance) return win.__fgom21PyodideInstance;
    if (win.__fgom21PyodidePromise) return win.__fgom21PyodidePromise;

    win.__fgom21PyodidePromise = (async () => {
      if (typeof win.loadPyodide !== "function") {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector('script[data-pyodide="true"]');
          if (existing) {
            existing.addEventListener("load", () => resolve());
            existing.addEventListener("error", () => reject(new Error("تعذر تحميل محرك Pyodide من الشبكة.")));
            return;
          }
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js";
          script.async = true;
          script.dataset.pyodide = "true";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("تعذر تحميل محرك Python WebAssembly (تحقق من الاتصال بالإنترنت)."));
          document.head.appendChild(script);
        });
      }
      const pyodide = await win.loadPyodide({
        indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/",
      });
      win.__fgom21PyodideInstance = pyodide;
      return pyodide;
    })();

    try {
      return await win.__fgom21PyodidePromise;
    } catch (err) {
      win.__fgom21PyodidePromise = null;
      throw err;
    }
  };

  const handleRunPython = async (targetFileName?: string) => {
    const pyTarget =
      (targetFileName
        ? files.find((f) => f.name === targetFileName || f.name.endsWith(`/${targetFileName}`))
        : null) ||
      (activeFile.lang === "py" ? activeFile : null) ||
      files.find((f) => /(^|\/)(main|app|run|index|search)\.py$/i.test(f.name)) ||
      files.find((f) => f.lang === "py");

    if (!pyTarget) {
      setShowConsole(true);
      appendTerm("❌ لا يوجد أي ملف بايثون (.py) في هذا المشروع لتشغيله.", "error");
      return;
    }

    setActiveFileId(pyTarget.id);
    setShowConsole(true);
    setIsRunningPython(true);

    // If the Python project also includes HTML templates (e.g. Flask templates/index.html), refresh Live Preview too!
    if (files.some((f) => f.lang === "html")) {
      setRunKey((k) => k + 1);
    }

    const isFirstLoad = !(window as any).__fgom21PyodideInstance;
    if (isFirstLoad) {
      appendTerm("🐍 جاري تهيئة محرك Python 3.12 الحقيقي (Pyodide WebAssembly) لأول مرة...", "info");
    } else {
      appendTerm(`🐍 python3 ${pyTarget.name}`, "cmd");
    }

    try {
      const pyodide = await ensurePyodideLoaded();

      // Mount ALL project files into Pyodide's virtual filesystem (/workspace)
      try {
        pyodide.FS.mkdirTree("/workspace");
      } catch {}

      const pythonDirs = new Set<string>(["/workspace"]);
      for (const f of files) {
        const cleanRel = f.name.replace(/^\/+/, "");
        const fullVirtualPath = `/workspace/${cleanRel}`;
        const slashIdx = fullVirtualPath.lastIndexOf("/");
        if (slashIdx > 0) {
          const dirPath = fullVirtualPath.slice(0, slashIdx);
          pythonDirs.add(dirPath);
          try {
            pyodide.FS.mkdirTree(dirPath);
          } catch {}
        }
        pyodide.FS.writeFile(fullVirtualPath, f.content, { encoding: "utf8" });
      }

      const targetRel = pyTarget.name.replace(/^\/+/, "");
      const targetFull = `/workspace/${targetRel}`;
      const targetDir = targetFull.slice(0, targetFull.lastIndexOf("/")) || "/workspace";

      // Stream stdout / stderr directly into Studio Terminal
      const outBuffer: string[] = [];
      const errBuffer: string[] = [];
      pyodide.setStdout({
        batched: (line: string) => {
          outBuffer.push(line);
          appendTerm(line, "log");
        },
      });
      pyodide.setStderr({
        batched: (line: string) => {
          errBuffer.push(line);
          appendTerm(line, "error");
        },
      });

      // Detect web server frameworks (Flask/FastAPI/Django) that cannot bind raw TCP sockets in browser WASM
      const isWebServerFramework = /\b(from\s+flask\s+import|import\s+flask|from\s+fastapi\s+import|import\s+fastapi|import\s+django|uvicorn\.run)\b/.test(
        pyTarget.content
      );
      if (isWebServerFramework) {
        appendTerm(
          "ℹ️ تم رصد إطار خادم ويب (Flask / FastAPI): تم عرض واجهة القوالب (HTML/CSS/JS) تلقائياً في شاشة المعاينة الحية، وجاري فحص وتشغيل منطق بايثون...",
          "info"
        );
      }

      try {
        await pyodide.loadPackagesFromImports(pyTarget.content);
      } catch {
        // Non-Pyodide pure server packages (like flask/uvicorn) are handled gracefully below
      }

      const dirsJson = JSON.stringify(Array.from(pythonDirs));
      await pyodide.runPythonAsync(`
import os, sys
os.chdir(${JSON.stringify(targetDir)})
for _d in ${dirsJson}:
    if _d not in sys.path:
        sys.path.insert(0, _d)
`);

      const result = await pyodide.runPythonAsync(pyTarget.content);
      if (result !== undefined && result !== null && typeof result?.toJs !== "function") {
        const strRes = String(result);
        if (strRes && strRes !== "None") {
          appendTerm(strRes, "success");
        }
      }

      if (outBuffer.length === 0 && errBuffer.length === 0) {
        appendTerm(`✔ اكتمل تنفيذ ${pyTarget.name} بنجاح (Python 3.12 — exit code 0).`, "success");
      }
    } catch (err: any) {
      const msg = String(err?.message || err);
      appendTerm(msg, "error");
    } finally {
      setIsRunningPython(false);
    }
  };

  const handleRun = () => {
    if (activeFile.lang === "py") {
      void handleRunPython(activeFile.name);
      return;
    }
    const now = new Date().toLocaleTimeString("ar-SA");
    setShowPreviewPane(true);
    setRunKey((k) => k + 1);
    setConsoleLogs((prev) => [
      ...prev,
      { type: "log", message: `⚡ تم تشغيل المشروع (${activeFile.name}) وتحديث المعاينة الحية.`, time: now },
    ]);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 🤖 Project-Aware AI Assistant inside VS Code (Reads ALL Project Files & Honors User Provider Settings!)
  const resolveActiveProviderKey = (): { provider: string; apiKey: string; modelToUse: string } => {
    const provider = settings?.selectedProvider || "builtin";
    const keys = settings?.apiKeys || {};
    let apiKey = "";
    if (provider === "gemini") apiKey = keys.gemini || "";
    else if (provider === "openai") apiKey = keys.openai || "";
    else if (provider === "groq") apiKey = keys.groq || "";
    else if (provider === "deepseek") apiKey = keys.deepseek || "";
    else if (provider === "anthropic") apiKey = keys.anthropic || "";
    else if (provider === "openrouter") apiKey = keys.openrouter || "";
    else if (provider === "mistral") apiKey = keys.mistral || "";
    else if (provider === "cloudflare") apiKey = keys.cloudflareToken || settings?.cfApiToken || "";

    const modelToUse =
      (provider !== "builtin" && settings?.activeCustomModel) ||
      activeModel ||
      "qwen-2.5-coder";

    return { provider, apiKey, modelToUse };
  };

  const extractMultiFileUpdatesFromReply = (
    replyText: string
  ): Array<{ fileName: string; content: string }> => {
    const updates: Array<{ fileName: string; content: string }> = [];
    const seen = new Set<string>();

    // 1. Named fenced blocks: ```lang:path/to/file.ext or ```lang filename="path"
    const namedRegex = /```([a-zA-Z0-9_+-]*)(?::([^\n`\s]+)|\s+(?:file(?:name)?=)?["']?([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)["']?)\s*\n([\s\S]*?)```/gi;
    let match: RegExpExecArray | null;
    while ((match = namedRegex.exec(replyText)) !== null) {
      const targetPath = (match[2] || match[3] || "").trim();
      const body = (match[4] || "").trim();
      if (targetPath && body && !seen.has(targetPath.toLowerCase())) {
        seen.add(targetPath.toLowerCase());
        updates.push({ fileName: targetPath, content: body });
      }
    }
    if (updates.length > 0) return updates;

    // 2. Fallback: language-tagged blocks mapped to existing project files
    const pyBlock = replyText.match(/```(?:python|py)\s*\n([\s\S]*?)```/i);
    const htmlBlock = replyText.match(/```html\s*\n([\s\S]*?)```/i);
    const cssBlock = replyText.match(/```css\s*\n([\s\S]*?)```/i);
    const jsBlock = replyText.match(/```(?:javascript|js|ts|tsx|jsx)\s*\n([\s\S]*?)```/i);

    if (pyBlock) {
      const pyName =
        (activeFile.lang === "py" ? activeFile.name : null) ||
        files.find((f) => f.lang === "py")?.name ||
        "main.py";
      updates.push({ fileName: pyName, content: pyBlock[1].trim() });
    }
    if (htmlBlock) {
      const htmlName =
        (activeFile.lang === "html" ? activeFile.name : null) ||
        files.find((f) => f.lang === "html")?.name ||
        "index.html";
      updates.push({ fileName: htmlName, content: htmlBlock[1].trim() });
    }
    if (cssBlock) {
      const cssName =
        (activeFile.lang === "css" ? activeFile.name : null) ||
        files.find((f) => f.lang === "css")?.name ||
        "styles.css";
      updates.push({ fileName: cssName, content: cssBlock[1].trim() });
    }
    if (jsBlock) {
      const jsName =
        (activeFile.lang === "js" || activeFile.lang === "ts" ? activeFile.name : null) ||
        files.find((f) => f.lang === "js" || f.lang === "ts")?.name ||
        "script.js";
      updates.push({ fileName: jsName, content: jsBlock[1].trim() });
    }

    return updates;
  };

  const handleAiSubmit = async (customText?: string) => {
    const textToSend = customText || aiPrompt;
    if (!textToSend.trim() || isAiGenerating) return;

    const userMsg = textToSend.trim();
    if (!customText) setAiPrompt("");

    setAiMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setIsAiGenerating(true);

    try {
      const { provider, apiKey, modelToUse } = resolveActiveProviderKey();
      const studioInstruction = `أنت مساعد البرمجة الذكي داخل استوديو FGOM21 Code Studio.
المشروع الحالي: "${currentProject.name}" (${currentProject.description}).
الملف المفتوح حالياً أمام المستخدم: "${activeFile.name}" (${activeFile.lang}).
لديك وصول كامل لجميع ملفات المشروع المرفقة (${files.length} ملف).
قواعد مهمة جداً:
1. اشرح الحل أو التعديل بالعربية باختصار ووضوح.
2. عند تعديل أو إنشاء أي ملف في المشروع (سواء Python أو HTML أو CSS أو JS أو غيره)، ضع اسم الملف الدقيق بعد لغة الكود مباشرة بهذا الشكل:
\`\`\`${activeFile.lang}:${activeFile.name}
// الكود الكامل للملف بدون اختصار
\`\`\`
3. اكتب الكود الكامل للملف المعدّل 100% بدون عبارات مثل "// باقي الكود كما هو" حتى يعمل التطبيق المباشر فوراً.`;

      const recentHistory = aiMessages
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.text }));

      const attachedProjectFiles = files.slice(0, 25).map((f) => ({
        name: f.name,
        type: f.lang,
        content: f.content.slice(0, 18_000),
      }));

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...recentHistory,
            { role: "user", content: `${studioInstruction}\n\nطلب المستخدم: ${userMsg}` },
          ],
          files: attachedProjectFiles,
          model: modelToUse,
          developerMode: true,
          provider,
          apiKey,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || `تعذر إتمام الطلب (${response.status})`);
      }

      const replyText = typeof data.reply === "string" && data.reply.trim()
        ? data.reply
        : "لم يتم استلام رد من النموذج. حاول مرة أخرى.";

      const fileUpdates = extractMultiFileUpdatesFromReply(replyText);
      if (fileUpdates.length > 0) {
        handleApplyFileUpdates(fileUpdates);
      }

      let singleCodeMatch = replyText.match(/```(?:[a-zA-Z0-9_+-]+)?\s*\n([\s\S]*?)```/);
      let codeToInsert =
        fileUpdates.length === 0 && singleCodeMatch ? singleCodeMatch[1].trim() : undefined;

      // Clean summary text in the narrow chat bubble when multi-file updates were extracted
      const displaySummary =
        fileUpdates.length > 0
          ? replyText.replace(/```[\s\S]*?```/g, "").trim() ||
            `تم تحديث وتطبيق (${fileUpdates.map((u) => u.fileName).join("، ")}) تلقائياً في مشروعك.`
          : replyText;

      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: displaySummary,
          codeToInsert,
          fileUpdates: fileUpdates.length > 0 ? fileUpdates : undefined,
        },
      ]);
    } catch (err: any) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "⚠️ تعذر تنفيذ الطلب: " + (err?.message || String(err)),
        },
      ]);
    } finally {
      setIsAiGenerating(false);
      setTimeout(() => aiChatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  };

  // Insert AI generated code into current file
  const handleInsertCodeIntoFile = (code: string) => {
    updateActiveFileContent(code);
    handleRun();
  };

  // 🔍 Calculate IntelliSense suggestions when user types a letter
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    updateActiveFileContent(val);

    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = val.slice(0, cursorPos);
    const lastWordMatch = textBeforeCursor.match(/([a-zA-Z0-9_\-:]+)$/);

    if (lastWordMatch && lastWordMatch[1].length >= 1) {
      const word = lastWordMatch[1].toLowerCase();

      const dict = INTELLISENSE_DICT[activeFile.lang] || INTELLISENSE_DICT["js"];
      const matched = dict.filter((item) =>
        item.label.toLowerCase().includes(word) || item.insert.toLowerCase().includes(word)
      );

      if (matched.length > 0) {
        setSuggestions(matched.slice(0, 6));
        setActiveSuggestionIndex(0);
        setShowSuggestions(true);

        const lines = textBeforeCursor.split("\n");
        const currentLineNum = lines.length;
        const currentCol = lines[lines.length - 1].length;
        setSuggestionPos({
          top: Math.min(currentLineNum * 20 + 40, 360),
          left: Math.min(currentCol * 8 + 80, 380),
        });
        return;
      }
    }

    setShowSuggestions(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSuggestionIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSuggestionIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        insertSuggestion(suggestions[activeSuggestionIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setShowSuggestions(false);
        return;
      }
    }

    if (e.key === "Tab" && !showSuggestions) {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const curVal = activeFile.content;
      const updated = curVal.substring(0, start) + "  " + curVal.substring(end);
      updateActiveFileContent(updated);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  const insertSuggestion = (item: SuggestionItem) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const cursorPos = textarea.selectionStart;
    const curVal = activeFile.content;
    const textBeforeCursor = curVal.slice(0, cursorPos);
    const lastWordMatch = textBeforeCursor.match(/([a-zA-Z0-9_\-:]+)$/);
    const wordLen = lastWordMatch ? lastWordMatch[1].length : 0;

    const startPos = cursorPos - wordLen;
    const cleanInsert = item.insert.replace(/\$0/g, "");
    const updated = curVal.substring(0, startPos) + cleanInsert + curVal.substring(cursorPos);
    updateActiveFileContent(updated);
    setShowSuggestions(false);

    setTimeout(() => {
      textarea.focus();
      const newPos = startPos + cleanInsert.length;
      textarea.selectionStart = textarea.selectionEnd = newPos;
    }, 10);
  };

  if (!isOpen) return null;

  const currentLines = activeFile.content.split("\n");
  const hasPythonFiles = files.some((f) => f.lang === "py");

  return (
    <div className={`fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center ${isFullScreen ? "p-0" : "p-2 sm:p-4"}`}>
      <div
        className={`bg-[#141417] flex flex-col shadow-2xl overflow-hidden transition-all duration-200 text-neutral-200 font-sans ${
          isFullScreen
            ? "w-screen h-screen rounded-none border-0"
            : "w-full max-w-7xl h-[92vh] rounded-2xl border border-[#2b2b2b]"
        }`}
      >
        {/* 📱 Mobile-Only Clean 2-Row IDE Header (Zero Overlap, Full Touch Targets) */}
        <div className="md:hidden bg-[#18181c] border-b border-[#27272c] select-none shrink-0" dir="rtl">
          {/* Row 1: Active Project Switcher + Python Run + Run + Close */}
          <div className="h-12 px-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowProjectsModal(true)}
              className="flex items-center gap-2 min-w-0 text-right cursor-pointer"
              title="اضغط للتبديل بين مشاريعك المحفوظة أو إنشاء مشروع جديد"
            >
              <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 shrink-0">
                <Boxes className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-neutral-100 leading-tight truncate flex items-center gap-1">
                  <span className="truncate">{currentProject.name}</span>
                  <ChevronDown className="w-3 h-3 text-emerald-400 shrink-0" />
                </div>
                <div className="text-[10px] font-mono text-emerald-400 truncate" dir="ltr">
                  {activeFile.name.split("/").pop()} • محفوظ ✓
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {hasPythonFiles && (
                <button
                  type="button"
                  disabled={isRunningPython}
                  onClick={() => handleRunPython()}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  title="تشغيل كود بايثون الحقيقي (Python 3.12)"
                >
                  {isRunningPython ? <Loader2 className="w-3 h-3 animate-spin" /> : <span>🐍</span>}
                  <span>بايثون</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRun}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>تشغيل</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الاستوديو"
                className="p-2 rounded-lg bg-neutral-900 hover:bg-[#c42b1c] border border-neutral-800 text-neutral-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2: Clean 4x2 Symmetrical Grid Action Bar for Mobile */}
          <div className="px-2.5 pb-2 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setShowProjectsModal(true)}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold cursor-pointer truncate"
            >
              <Boxes className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">مشاريعي ({projects.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setImportStatus(null);
                setShowImportModal(true);
              }}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-200 text-[10px] font-bold cursor-pointer truncate"
            >
              <GitBranch className="w-3 h-3 text-violet-400 shrink-0" />
              <span className="truncate">استيراد</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPushStatus(null);
                setShowPushModal(true);
              }}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-[10px] font-bold cursor-pointer truncate"
            >
              <Upload className="w-3 h-3 text-indigo-400 shrink-0" />
              <span className="truncate">رفع Git</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAiDrawer(!showAiDrawer)}
              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold cursor-pointer border truncate ${
                showAiDrawer
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-[#25252b] text-neutral-200 border-neutral-800"
              }`}
            >
              <Bot className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">الذكاء AI</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConsole(!showConsole)}
              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold cursor-pointer border truncate ${
                showConsole
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-[#25252b] text-neutral-300 border-neutral-800"
              }`}
            >
              <Terminal className="w-3 h-3 shrink-0" />
              <span className="truncate">تيرمنال</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPackagesModal(true)}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-[#25252b] border border-amber-500/30 text-amber-300 text-[10px] font-bold cursor-pointer truncate"
            >
              <Package className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate">NPM ({installedPackages.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-[#25252b] border border-cyan-500/30 text-cyan-300 text-[10px] font-bold cursor-pointer truncate"
            >
              <Zap className="w-3 h-3 text-cyan-400 shrink-0" />
              <span className="truncate">القوالب</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadProjectZip}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-[#25252b] border border-neutral-800 text-neutral-200 text-[10px] font-bold cursor-pointer truncate"
            >
              <Download className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">ZIP</span>
            </button>
          </div>
        </div>

        {/* 💻 Desktop VS Code Pro Title Bar */}
        <div className="hidden md:flex h-11 bg-[#18181c] border-b border-[#27272c] px-3 items-center justify-between gap-2 select-none shrink-0" dir="ltr">
          {/* Left: Window Controls & Studio Badge */}
          <div className="flex items-center gap-2.5 text-xs min-w-0">
            <div className="hidden sm:flex items-center gap-1.5 mr-1">
              <span className="w-3 h-3 rounded-full bg-[#ff5f56] inline-block cursor-pointer hover:opacity-80" onClick={onClose} title="إغلاق" />
              <span className="w-3 h-3 rounded-full bg-[#ffbd2e] inline-block cursor-pointer hover:opacity-80" onClick={() => setIsFullScreen(!isFullScreen)} title={isFullScreen ? "تصغير النافذة" : "ملء الشاشة"} />
              <span className="w-3 h-3 rounded-full bg-[#27c93f] inline-block cursor-pointer hover:opacity-80" onClick={handleRun} title="تشغيل" />
            </div>

            <div className="flex items-center gap-2 text-[#cccccc] font-medium text-[11px] sm:text-xs min-w-0">
              <div className="p-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 shrink-0">
                <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span className="font-bold text-neutral-100 hidden lg:inline whitespace-nowrap">FGOM21 Code Studio</span>
              <span className="font-bold text-neutral-100 lg:hidden whitespace-nowrap">Studio</span>
              <span className="text-neutral-600 hidden sm:inline">/</span>
              <span className="text-emerald-400 font-mono hidden sm:inline truncate max-w-[160px]">{activeFile.name}</span>
            </div>
          </div>

          {/* Right: Studio Actions & AI Assistant Drawer Toggle */}
          <div className="flex items-center gap-1.5 shrink-0" dir="rtl">
            <button
              type="button"
              onClick={handleRun}
              title="تشغيل الكود وتحديث المعاينة (Run)"
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>تشغيل</span>
            </button>

            {/* Dedicated Real Python 3.12 Runner Button */}
            {hasPythonFiles && (
              <button
                type="button"
                disabled={isRunningPython}
                onClick={() => handleRunPython()}
                title="تشغيل مشروع البايثون فعلياً عبر Python 3.12 (Pyodide WebAssembly)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {isRunningPython ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                ) : (
                  <span className="text-sm leading-none">🐍</span>
                )}
                <span>تشغيل بايثون</span>
              </button>
            )}

            {/* Saved Browser Projects Switcher Button */}
            <button
              type="button"
              onClick={() => setShowProjectsModal(true)}
              title="مشاريعك المحفوظة تلقائياً في المتصفح — بدّل بين المشاريع أو أنشئ مشروعاً جديداً"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-bold transition-all cursor-pointer"
            >
              <Boxes className="w-3.5 h-3.5 text-emerald-400" />
              <span className="max-w-[110px] truncate">{currentProject.name}</span>
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/25 text-[10px] text-emerald-200 font-mono">
                {projects.length}
              </span>
            </button>

            {/* Import Project Button (GitHub / Folder / ZIP) */}
            <button
              type="button"
              onClick={() => {
                setImportStatus(null);
                setShowImportModal(true);
              }}
              title="سحب مستودع كامل من GitHub أو رفع ملفات ومجلدات ZIP"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/40 text-violet-200 text-xs font-bold transition-all cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5 text-violet-400" />
              <span className="hidden sm:inline">استيراد مشروع</span>
            </button>

            {/* NPM Packages Manager Button */}
            <button
              type="button"
              onClick={() => setShowPackagesModal(true)}
              title="إدارة وتثبيت حزم NPM وتشغيل مكتبات جافاسكريبت حقيقية"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#25252b] hover:bg-[#303038] border border-amber-500/30 text-amber-300 text-xs font-bold transition-all cursor-pointer"
            >
              <Package className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xl:inline">حزم NPM</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-[10px] text-amber-300 font-mono">
                {installedPackages.length}
              </span>
            </button>

            {/* Project Templates Button */}
            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              title="اختيار بيئة عمل وقالب جاهز (React 19, Cybersecurity, Web)"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#25252b] hover:bg-[#303038] border border-cyan-500/30 text-cyan-300 text-xs font-bold transition-all cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">بيئات العمل</span>
            </button>

            {/* AI Assistant Right Toggle Button */}
            <button
              type="button"
              onClick={() => setShowAiDrawer(!showAiDrawer)}
              title={showAiDrawer ? "إغلاق لوحة الذكاء الاصطناعي الجانبية" : "فتح لوحة الذكاء الاصطناعي الجانبية"}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                showAiDrawer
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-[#25252b] text-neutral-300 hover:text-emerald-300 border border-transparent"
              }`}
            >
              <Bot className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden lg:inline">المساعد الذكي</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPreviewPane(!showPreviewPane)}
              title={showPreviewPane ? "إخفاء شاشة المعاينة" : "عرض شاشة المعاينة الحية"}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                showPreviewPane ? "bg-[#303038] text-emerald-400" : "hover:bg-[#2a2a2f] text-neutral-400"
              }`}
            >
              <SplitSquareVertical className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopyCode}
              title="نسخ محتوى الملف الحالي"
              className="p-1.5 hover:bg-[#2a2a2f] text-neutral-300 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleDownloadProjectZip}
              title="تحميل كامل المشروع كملف ZIP"
              className="flex items-center gap-1 px-2 py-1.5 hover:bg-[#2a2a2f] text-neutral-300 hover:text-emerald-300 rounded-lg transition-colors cursor-pointer text-[11px] font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">ZIP</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullScreen(!isFullScreen)}
              title={isFullScreen ? "وضع النافذة" : "ملء الشاشة"}
              className="hidden sm:flex p-1.5 hover:bg-[#2a2a2f] text-neutral-300 rounded-lg transition-colors cursor-pointer"
            >
              {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              title="إغلاق المحرر"
              className="p-1.5 hover:bg-[#c42b1c] text-neutral-300 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* VS Code Main Grid Workspace */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* 1. Activity Bar (Desktop Left Strip — Hidden on Mobile to Maximize Editor Width) */}
          <div className="hidden md:flex w-11 bg-[#181818] border-r border-[#2b2b2b] flex-col items-center py-2 gap-4 shrink-0 select-none" dir="ltr">
            <button
              type="button"
              title="مستعرض الملفات (Explorer)"
              className="p-2 rounded text-[#ffffff] bg-[#2a2a2a] cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowConsole(!showConsole)}
              title={`لوحة التحكم والـ Console (${consoleLogs.length})`}
              className={`p-2 rounded cursor-pointer transition-colors relative ${
                showConsole ? "bg-[#2a2a2a] text-emerald-400" : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Terminal className="w-4 h-4" />
              {consoleLogs.length > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowAiDrawer(!showAiDrawer)}
              title="مساعد الذكاء الاصطناعي المباشر"
              className={`p-2 rounded cursor-pointer transition-colors ${
                showAiDrawer ? "bg-[#2a2a2a] text-emerald-400" : "text-neutral-400 hover:text-emerald-300"
              }`}
            >
              <Bot className="w-4 h-4" />
            </button>
          </div>

          {/* 2. File Explorer Sidebar (Supports Direct Drag & Drop of Files / ZIP) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFiles(true);
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFiles(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleImportLocalFiles(e.dataTransfer.files);
              }
            }}
            className={`w-56 bg-[#18181b] border-r hidden md:flex flex-col shrink-0 select-none transition-colors ${
              isDraggingFiles ? "border-violet-500 bg-violet-950/20" : "border-[#27272c]"
            }`}
            dir="ltr"
          >
            <div className="h-9 px-3 border-b border-[#27272c] flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#999999]">
              <span>Explorer</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setImportStatus(null);
                    setShowImportModal(true);
                  }}
                  title="استيراد من GitHub أو رفع ملفات / ZIP"
                  className="p-1 hover:bg-[#333] hover:text-violet-400 rounded transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewFileModal(true)}
                  title="إضافة ملف جديد"
                  className="p-1 hover:bg-[#333] hover:text-emerald-400 rounded transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Active Saved Project Summary Card inside Explorer */}
            <div className="p-2.5 border-b border-[#27272c] bg-[#141418] space-y-1" dir="rtl">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-neutral-100 truncate">
                  {currentProject.name}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-300 shrink-0">
                  محفوظ ✓
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 line-clamp-2 leading-relaxed">
                {currentProject.description}
              </p>
              <button
                type="button"
                onClick={() => setShowProjectsModal(true)}
                className="w-full mt-1 py-1 px-2 rounded-md bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-[10px] font-bold text-emerald-300 flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Boxes className="w-3 h-3" />
                <span>تبديل / مشروع جديد ({projects.length})</span>
              </button>
            </div>

            <div className="p-2 space-y-0.5 overflow-y-auto flex-1">
              <div className="flex items-center gap-1 px-1 py-0.5 text-xs text-neutral-400 font-semibold">
                <ChevronDown className="w-3.5 h-3.5" />
                <span>PROJECT FILES ({files.length})</span>
              </div>

              {files.map((file) => {
                const parts = file.name.split("/");
                const baseName = parts[parts.length - 1] || file.name;
                const folderPath = parts.length > 1 ? parts.slice(0, -1).join("/") : "";

                return (
                  <div
                    key={file.id}
                    title={file.name}
                    onClick={() => setActiveFileId(file.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer group ${
                      activeFileId === file.id
                        ? "bg-[#37373d] text-white font-medium"
                        : "text-[#cccccc] hover:bg-[#2a2a2d]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0">{file.icon}</span>
                      <div className="min-w-0">
                        <div className="font-mono truncate leading-tight">{baseName}</div>
                        {folderPath && (
                          <div className="text-[9px] font-mono text-neutral-500 truncate leading-tight">
                            {folderPath}/
                          </div>
                        )}
                      </div>
                    </div>

                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteFile(file.id, e)}
                        title="حذف الملف"
                        className="opacity-0 group-hover:opacity-100 hover:text-red-400 p-0.5 transition-opacity shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-2 border-t border-[#27272c] space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setImportStatus(null);
                  setShowImportModal(true);
                }}
                className="w-full py-1.5 px-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/30 text-violet-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>سحب GitHub / ملفات</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewFileModal(true)}
                className="w-full py-1.5 px-2 rounded-lg bg-[#252526] hover:bg-[#323233] text-emerald-400 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة ملف جديد</span>
              </button>
            </div>
          </div>

          {/* 3. Editor Workspace & Split Preview */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#1e1e1e]">
            {/* Editor Tab Headers */}
            <div className="h-9 bg-[#252526] border-b border-[#181818] flex items-center px-1 overflow-x-auto select-none shrink-0" dir="ltr">
              {files.map((file) => (
                <div
                  key={file.id}
                  onClick={() => setActiveFileId(file.id)}
                  className={`h-full flex items-center gap-2 px-3 border-r border-[#181818] text-xs font-mono transition-colors cursor-pointer group shrink-0 whitespace-nowrap ${
                    activeFileId === file.id
                      ? "bg-[#1e1e1e] text-emerald-400 border-t-2 border-t-emerald-500 font-semibold"
                      : "bg-[#2d2d2d] text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <span>{file.icon}</span>
                  <span>{file.name}</span>
                  {files.length > 1 && (
                    <X
                      className="w-3 h-3 text-neutral-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1"
                      onClick={(e) => handleDeleteFile(file.id, e)}
                    />
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setShowNewFileModal(true)}
                title="إضافة ملف جديد"
                className="p-1.5 hover:bg-[#333] text-neutral-400 hover:text-emerald-400 transition-colors ml-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              <div className="ml-auto flex items-center gap-2 px-2 text-[11px] text-neutral-500">
                <span className="hidden lg:inline">IntelliSense Autocomplete ⚡</span>
              </div>
            </div>

            {/* 📱 Mobile-only Switcher Bar: Full-Screen Code vs Full-Screen Live Preview */}
            <div className="lg:hidden grid grid-cols-2 gap-1.5 p-1.5 bg-[#181818] border-b border-[#2b2b2b] shrink-0" dir="rtl">
              <button
                type="button"
                onClick={() => setMobileStudioTab("code")}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mobileStudioTab === "code"
                    ? "bg-emerald-500/20 text-[#00E676] border border-emerald-500/40"
                    : "bg-[#252526] text-neutral-400 border border-transparent hover:text-neutral-200"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>الكود (VS Code)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPreviewPane(true);
                  setMobileStudioTab("preview");
                }}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mobileStudioTab === "preview"
                    ? "bg-emerald-500/20 text-[#00E676] border border-emerald-500/40"
                    : "bg-[#252526] text-neutral-400 border border-transparent hover:text-neutral-200"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>المعاينة الحية (Live)</span>
              </button>
            </div>

            {/* Editor Workspace & Split Preview */}
            <div
              className={`flex-1 min-h-0 grid grid-cols-1 ${
                showPreviewPane ? "lg:grid-cols-2 lg:divide-x" : "lg:grid-cols-1"
              } divide-[#2b2b2b] relative overflow-hidden`}
              dir="ltr"
            >
              {/* Code Editor Panel */}
              <div className={`${mobileStudioTab === "code" ? "flex" : "hidden lg:flex"} flex-col min-h-0 bg-[#1e1e1e] relative overflow-hidden`}>
                <div className="h-7 px-3 bg-[#252526] border-b border-[#181818] flex items-center justify-between text-[11px] text-neutral-400 shrink-0">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-neutral-200">{activeFile.name}</span>
                    <span className="text-neutral-500">•</span>
                    <span>{currentLines.length} lines</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWordWrap((w) => !w)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                      wordWrap ? "bg-emerald-500/20 text-emerald-300" : "bg-[#2d2d2d] text-neutral-400 hover:text-white"
                    }`}
                  >
                    Wrap: {wordWrap ? "ON" : "OFF"}
                  </button>
                </div>

                <div className="flex-1 min-h-0 flex relative overflow-hidden">
                  {/* Line Numbers (scroll-synced with textarea) */}
                  <div
                    ref={lineGutterRef}
                    className="w-12 py-3 bg-[#1e1e1e] border-r border-[#2a2a2a] text-right pr-2.5 text-neutral-500 select-none font-mono text-xs leading-6 shrink-0 overflow-hidden"
                  >
                    {currentLines.map((_, i) => (
                      <div key={i} className="h-6">{i + 1}</div>
                    ))}
                  </div>

                  {/* Textarea Editor */}
                  <div className="flex-1 min-h-0 min-w-0 relative">
                    <textarea
                      ref={textareaRef}
                      value={activeFile.content}
                      onChange={handleTextChange}
                      onKeyDown={handleKeyDown}
                      onScroll={(e) => {
                        if (lineGutterRef.current) {
                          lineGutterRef.current.scrollTop = e.currentTarget.scrollTop;
                        }
                      }}
                      spellCheck={false}
                      wrap={wordWrap ? "soft" : "off"}
                      className={`w-full h-full p-3 bg-transparent text-[#d4d4d4] caret-emerald-400 font-mono text-[13px] focus:outline-none resize-none leading-6 overflow-auto ${
                        wordWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre"
                      }`}
                      placeholder={`// اكتب كود ${activeFile.name} هنا...\n// اقتراحات الذكاء الاصطناعي التلقائية تعمل بمجرد الكتابة!`}
                    />

                    {/* Floating IntelliSense Menu */}
                    {showSuggestions && suggestions.length > 0 && (
                      <div
                        style={{
                          top: `${suggestionPos.top}px`,
                          left: `${suggestionPos.left}px`,
                        }}
                        className="absolute z-50 w-72 bg-[#252526] border border-[#3e3e42] rounded-md shadow-2xl overflow-hidden font-mono text-xs animate-in fade-in zoom-in-95 duration-100"
                      >
                        <div className="bg-[#1f1f1f] px-2 py-1 text-[10px] text-neutral-400 flex items-center justify-between border-b border-[#333333]">
                          <span>IntelliSense Suggestions</span>
                          <span className="text-emerald-400">Tab أو Enter</span>
                        </div>
                        <div className="max-h-48 overflow-y-auto divide-y divide-[#2d2d2d]">
                          {suggestions.map((item, idx) => (
                            <div
                              key={idx}
                              onClick={() => insertSuggestion(item)}
                              onMouseEnter={() => setActiveSuggestionIndex(idx)}
                              className={`px-2.5 py-1.5 flex items-center justify-between cursor-pointer transition-colors ${
                                activeSuggestionIndex === idx
                                  ? "bg-[#04395e] text-white"
                                  : "text-neutral-300 hover:bg-[#2a2d2e]"
                              }`}
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="font-semibold text-emerald-300 truncate">{item.label}</span>
                              </div>
                              <span className="text-[10px] text-neutral-400 font-sans truncate ml-2">
                                {item.doc}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 💻 Real Interactive VS Code Terminal & GitHub Push Panel */}
                {showConsole && (
                  <div className="h-56 sm:h-60 border-t border-[#2b2b2b] bg-[#0e0e11] flex flex-col shrink-0">
                    {/* Clean Terminal Header (No Preset Command Chips + Close/Hide Button) */}
                    <div className="h-8 px-3 bg-[#18181c] border-b border-[#27272c] flex items-center justify-between gap-2 text-[11px] text-neutral-400" dir="ltr">
                      <span className="flex items-center gap-1.5 font-mono font-bold text-emerald-400 shrink-0">
                        <Terminal className="w-3.5 h-3.5" />
                        <span>TERMINAL</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0" dir="rtl">
                        <button
                          type="button"
                          onClick={() => {
                            setPushStatus(null);
                            setShowPushModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/40 text-violet-200 text-[10px] font-bold cursor-pointer transition-colors"
                        >
                          <GitBranch className="w-3 h-3 text-violet-300" />
                          <span>رفع إلى GitHub</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConsoleLogs([])}
                          className="px-2 py-1 rounded hover:bg-neutral-800 hover:text-amber-300 text-[10px] font-bold cursor-pointer transition-colors"
                        >
                          مسح
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowConsole(false)}
                          title="إخفاء التيرمنال"
                          aria-label="إخفاء التيرمنال"
                          className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Terminal Output Stream */}
                    <div className="flex-1 p-2.5 font-mono text-xs text-left overflow-y-auto space-y-1.5" dir="ltr">
                      {consoleLogs.length === 0 ? (
                        <div className="text-neutral-500 text-[11px] leading-relaxed">
                          FGOM21 Terminal Ready — type a command below (e.g. <span className="text-emerald-400">help</span>).
                        </div>
                      ) : (
                        consoleLogs.map((log, i) => (
                          <div
                            key={i}
                            className={`flex items-start gap-2 leading-relaxed text-left ${
                              log.type === "error"
                                ? "text-red-400"
                                : log.type === "cmd"
                                  ? "text-cyan-300 font-bold"
                                  : log.type === "success"
                                    ? "text-emerald-300"
                                    : log.type === "info"
                                      ? "text-violet-300"
                                      : "text-neutral-200"
                            }`}
                          >
                            <span className="text-neutral-600 text-[10px] shrink-0 select-none">{log.time}</span>
                            <span className="whitespace-pre-wrap break-words flex-1 text-left">{log.message}</span>
                          </div>
                        ))
                      )}
                      <div ref={terminalEndRef} />
                    </div>

                    {/* Real Command Input Line */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        executeTerminalCommand(terminalInput);
                      }}
                      className="h-9 px-2.5 bg-[#141418] border-t border-[#27272c] flex items-center gap-2 shrink-0"
                      dir="ltr"
                    >
                      <span className="text-[11px] font-mono text-emerald-400 font-bold shrink-0 select-none">
                        fgom21@studio:~$
                      </span>
                      <input
                        type="text"
                        value={terminalInput}
                        disabled={isTerminalRunning}
                        onChange={(e) => setTerminalInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowUp") {
                            e.preventDefault();
                            if (terminalHistory.length === 0) return;
                            const nextIdx = Math.min(historyIndex + 1, terminalHistory.length - 1);
                            setHistoryIndex(nextIdx);
                            setTerminalInput(terminalHistory[nextIdx]);
                          } else if (e.key === "ArrowDown") {
                            e.preventDefault();
                            if (historyIndex <= 0) {
                              setHistoryIndex(-1);
                              setTerminalInput("");
                            } else {
                              const nextIdx = historyIndex - 1;
                              setHistoryIndex(nextIdx);
                              setTerminalInput(terminalHistory[nextIdx]);
                            }
                          }
                        }}
                        placeholder="Enter command..."
                        className="flex-1 bg-transparent text-xs font-mono text-neutral-100 placeholder-neutral-600 outline-none min-w-0"
                      />
                      <button
                        type="submit"
                        disabled={isTerminalRunning || !terminalInput.trim()}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        {isTerminalRunning ? "..." : "Run"}
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Live Preview Panel */}
              {showPreviewPane && (
                <div className={`${mobileStudioTab === "preview" ? "flex" : "hidden lg:flex"} flex-col min-h-0 bg-white`}>
                  <div className="h-7 bg-[#252526] border-b border-[#181818] px-3 flex items-center justify-between text-neutral-400 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-neutral-200 font-mono text-[11px]">Preview: http://localhost:3000</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRun}
                      title="إعادة تحميل المعاينة"
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                  <iframe
                    key={runKey}
                    ref={iframeRef}
                    title="FGOM21 Live Sandbox Preview"
                    srcDoc={generateSourceDoc()}
                    sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
                    className="w-full flex-1 border-none bg-white"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 🤖 4. AI Assistant Drawer on the Right Side (Full Overlay on Mobile, Side Drawer on Desktop) */}
          {showAiDrawer && (
            <div className="absolute inset-0 z-40 w-full md:static md:inset-auto md:z-auto md:w-96 bg-[#1e1e1e] border-r border-[#2b2b2b] flex flex-col shrink-0 font-sans" dir="rtl">
              {/* Drawer Title Header */}
              <div className="h-9 px-3 bg-[#252526] border-b border-[#2b2b2b] flex items-center justify-between select-none shrink-0">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <Bot className="w-4 h-4" />
                  <span>مساعد الذكاء الاصطناعي (Studio AI)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAiDrawer(false)}
                  className="p-1 text-neutral-400 hover:text-white rounded hover:bg-[#333] transition-colors cursor-pointer"
                  title="إغلاق اللوحة"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick AI Action Shortcuts — Full Project Aware */}
              <div className="p-2 bg-[#1a1a1a] border-b border-[#2b2b2b] space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-neutral-400 px-1">
                  <span>متصل بكامل المشروع ({files.length} ملف)</span>
                  <span className="font-mono text-emerald-400 truncate max-w-[140px]" dir="ltr">
                    {activeFile.name.split("/").pop()}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAiSubmit(`اشرح لي بنية مشروع "${currentProject.name}" وماذا يفعل كل ملف واقترح أهم التحسينات`)}
                    className="p-1.5 rounded bg-emerald-900/35 hover:bg-emerald-800/50 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer col-span-2 justify-center"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تحليل وشرح كامل المشروع ({files.length} ملف)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAiSubmit(`حسّن وطوّر كود الملف الحالي (${activeFile.name}) ليكون أكثر احترافية وكفاءة`)}
                    className="p-1.5 rounded bg-[#252526] hover:bg-[#323233] text-teal-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3 text-teal-400" />
                    <span>تطوير الملف الحالي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAiSubmit(`افحص جميع ملفات المشروع وملف (${activeFile.name}) واكتشف أي أخطاء برمجية أو ثغرات وقم بإصلاحها مباشرة`)}
                    className="p-1.5 rounded bg-[#252526] hover:bg-[#323233] text-amber-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Shield className="w-3 h-3 text-amber-400" />
                    <span>فحص وإصلاح الأخطاء</span>
                  </button>
                </div>
              </div>

              {/* Chat Messages */}
              <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
                {aiMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl space-y-2.5 ${
                      msg.role === "user"
                        ? "bg-emerald-950/60 border border-emerald-500/30 text-emerald-100 mr-4"
                        : "bg-[#252526] border border-[#333] text-neutral-200 ml-2"
                    }`}
                  >
                    <div className="font-bold text-[11px] text-neutral-400 flex items-center gap-1.5">
                      {msg.role === "user" ? (
                        <span>أنت:</span>
                      ) : (
                        <>
                          <Bot className="w-3.5 h-3.5 text-emerald-400" />
                          <span>FGOM21 AI Assistant</span>
                        </>
                      )}
                    </div>
                    <div className="leading-relaxed whitespace-pre-wrap">{msg.text}</div>

                    {msg.multiFilePayload && (
                      <button
                        type="button"
                        onClick={() => handleApplyFullProject(msg.multiFilePayload!)}
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-950/50"
                      >
                        <CheckCircle2 className="w-4 h-4 text-white animate-bounce" />
                        <span>⚡ تطبيق وتوزيع المشروع بالكامل (HTML + CSS + JS)</span>
                      </button>
                    )}

                    {msg.fileUpdates && msg.fileUpdates.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap gap-1">
                          {msg.fileUpdates.map((u) => (
                            <span
                              key={u.fileName}
                              dir="ltr"
                              className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300"
                            >
                              ✓ {u.fileName}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApplyFileUpdates(msg.fileUpdates!)}
                          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                        >
                          <CheckCircle2 className="w-4 h-4 text-white" />
                          <span>تطبيق التحديثات على ({msg.fileUpdates.length}) ملف</span>
                        </button>
                      </div>
                    )}

                    {msg.codeToInsert && !msg.fileUpdates && !msg.multiFilePayload && (
                      <button
                        type="button"
                        onClick={() => handleInsertCodeIntoFile(msg.codeToInsert!)}
                        className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تطبيق الكود في ({activeFile.name})</span>
                      </button>
                    )}
                  </div>
                ))}
                {isAiGenerating && (
                  <div className="p-3 rounded-xl bg-[#252526] border border-[#333] text-neutral-300 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                    <span>جاري هندسة وتوليد أكواد المشروع...</span>
                  </div>
                )}
                <div ref={aiChatEndRef} />
              </div>

              {/* Prompt Input */}
              <div className="p-2.5 bg-[#1f1f1f] border-t border-[#2b2b2b]">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAiSubmit();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder={`اطلب بناء أي مشروع أو تعديل لملف (${activeFile.name})...`}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    className="flex-1 bg-[#141414] border border-[#333] rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={isAiGenerating || !aiPrompt.trim()}
                    className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer transition-colors shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* VS Code Status Bar */}
        <div className="h-6 bg-[#007acc] text-white px-3 flex items-center justify-between text-[11px] font-mono select-none shrink-0" dir="ltr">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-bold">
              <span>⚡</span>
              <span>FGOM21 Studio</span>
            </span>
            <span className="hover:bg-blue-600 px-1.5 py-0.5 rounded cursor-pointer" onClick={() => setShowConsole(!showConsole)}>
              Console Log: {consoleLogs.length}
            </span>
          </div>

          <div className="flex items-center gap-3" dir="rtl">
            <span className="font-sans text-[10px]">
              الملفات: {files.length}
            </span>
            <span className="font-mono text-[10px]">UTF-8</span>
            <span className="font-mono text-[10px] uppercase font-bold text-emerald-200">
              {activeFile.lang}
            </span>
          </div>
        </div>
      </div>

      {/* ➕ Modal: Create New File */}
      {showNewFileModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-sm bg-[#1e1e1e] border border-[#333] rounded-2xl p-5 space-y-4 text-neutral-100 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2 text-emerald-400">
                <Plus className="w-4 h-4" />
                <span>إضافة ملف جديد في المشروع:</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewFileModal(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFile} className="space-y-3">
              <div>
                <label className="block text-xs text-neutral-300 mb-1">اسم الملف والامتداد:</label>
                <input
                  type="text"
                  autoFocus
                  placeholder="مثال: app.tsx أو utils.js أو main.py"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full bg-[#141414] border border-[#333] rounded-xl p-2.5 text-xs text-neutral-100 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="text-[11px] text-neutral-400 leading-relaxed bg-[#141414] p-2.5 rounded-xl border border-[#2b2b2b]">
                💡 الامتدادات المدعومة تلقائياً: <span className="text-emerald-400 font-mono">.html, .css, .js, .ts, .py, .json, .md</span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewFileModal(false)}
                  className="px-3 py-1.5 rounded-xl bg-[#2b2b2b] hover:bg-[#333] text-neutral-300 text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!newFileName.trim()}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  إنشاء الملف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 📦 Modal: NPM Packages Manager */}
      {showPackagesModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-lg bg-[#1a1a1c] border border-neutral-700 rounded-2xl p-5 space-y-4 text-neutral-100 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-neutral-100">
                    مدير حزم ومكتبات NPM الحقيقية
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    استيراد حزم NPM مباشرة في المتصفح عبر ESM Import Maps و Babel
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPackagesModal(false)}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {packageNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{packageNotice}</span>
              </div>
            )}

            {/* Add Custom Package */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-200">
                تثبيت حزمة NPM مخصصة بالاسم:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="مثال: dayjs أو marked أو sweetalert2 أو three"
                  value={customPackageName}
                  onChange={(e) => setCustomPackageName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddPackage(customPackageName);
                    }
                  }}
                  className="flex-1 bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-neutral-100 font-mono placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => handleAddPackage(customPackageName)}
                  disabled={!customPackageName.trim()}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-neutral-950 font-bold text-xs transition-colors cursor-pointer shrink-0"
                >
                  + تثبيت الحزمة
                </button>
              </div>
            </div>

            {/* Currently Installed Packages */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold">
                <span>الحزم المثبتة حالياً في المشروع ({installedPackages.length}):</span>
              </div>

              <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-neutral-950 border border-neutral-800 min-h-[50px]">
                {installedPackages.map((pkg) => (
                  <span
                    key={pkg}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-900 border border-amber-500/30 text-amber-300 font-mono text-xs shadow-xs"
                  >
                    <span>{pkg}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePackage(pkg)}
                      title="إزالة الحزمة"
                      className="text-neutral-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Popular Packages Quick Install Grid */}
            <div className="space-y-2 pt-2 border-t border-neutral-800">
              <span className="block text-xs font-semibold text-neutral-300">
                حزم ومكتبات شهيرة جاهزة للتثبيت بنقرة واحدة:
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1">
                {POPULAR_NPM_PACKAGES.map((item) => {
                  const isInstalled = installedPackages.includes(item.name);
                  return (
                    <div
                      key={item.name}
                      className={`p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 transition-all ${
                        isInstalled
                          ? "bg-emerald-950/20 border-emerald-500/40"
                          : "bg-neutral-900/80 border-neutral-800 hover:border-neutral-700"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-neutral-100">
                            {item.name}
                          </span>
                          {isInstalled && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                              مثبتة ✓
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2">
                          {item.desc}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-neutral-800/60">
                        <code className="text-[10px] text-neutral-500 font-mono truncate max-w-[150px]">
                          {item.importExample}
                        </code>
                        {!isInstalled && (
                          <button
                            type="button"
                            onClick={() => handleAddPackage(item.name)}
                            className="text-[11px] px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold cursor-pointer"
                          >
                            + تثبيت
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShowPackagesModal(false)}
                className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs cursor-pointer transition-colors"
              >
                إغلاق و العودة للمحرر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ⚡ Modal: Project Templates Selector */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-lg bg-[#1a1a1c] border border-neutral-700 rounded-2xl p-5 space-y-4 text-neutral-100 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-neutral-100">
                    بيئات العمل وقوالب المشاريع الحية
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    اختر بيئة تشغيل متكاملة جاهزة مع حزم NPM وأكواد تفاعلية مباشرة
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplatesModal(false)}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {SANDBOX_TEMPLATES.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-cyan-500/40 transition-all space-y-2 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{tmpl.icon}</span>
                      <span className="font-bold text-sm text-neutral-100">{tmpl.name}</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 font-semibold border border-cyan-500/20">
                      {tmpl.badge}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {tmpl.description}
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <span className="text-[10px] text-neutral-500">حزم NPM المرفقة:</span>
                    {tmpl.packages.map((p) => (
                      <span key={p} className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-800 text-cyan-400 font-mono">
                        {p}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyTemplate(tmpl)}
                    className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تحميل وتطبيق هذا القالب فوراً</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShowTemplatesModal(false)}
                className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs cursor-pointer transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}


      {/* 📥 Modal: Import Full Project from GitHub, Folder, Files, or ZIP */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-lg bg-[#16161a] border border-neutral-700/80 rounded-2xl p-5 space-y-4 text-neutral-100 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-neutral-100">
                    سحب واستيراد مشروع كامل للاستوديو
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    اسحب ملفات مستودع GitHub كامل أو ارفع مجلد/ملفات/ZIP مباشرة داخل المحرر
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Source Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-neutral-900 border border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setImportTab("github");
                  setImportStatus(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  importTab === "github"
                    ? "bg-violet-600 text-white shadow-xs"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>سحب من GitHub</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportTab("local");
                  setImportStatus(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  importTab === "local"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <FolderUp className="w-3.5 h-3.5" />
                <span>ملفات / مجلد / ZIP</span>
              </button>
            </div>

            {/* Import Mode */}
            <div className="space-y-1.5 p-2.5 rounded-xl bg-neutral-900/70 border border-neutral-800 text-xs">
              <span className="text-neutral-400 font-semibold block">أين تريد حفظ المشروع المستورد؟</span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setImportMode("new_project")}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors text-center ${
                    importMode === "new_project"
                      ? "bg-emerald-500/25 text-emerald-200 border border-emerald-500/40"
                      : "bg-neutral-950/60 text-neutral-400 hover:text-neutral-200 border border-neutral-800"
                  }`}
                >
                  مشروع جديد محفوظ ✓
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode("replace")}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors text-center ${
                    importMode === "replace"
                      ? "bg-violet-500/25 text-violet-200 border border-violet-500/40"
                      : "bg-neutral-950/60 text-neutral-400 hover:text-neutral-200 border border-neutral-800"
                  }`}
                >
                  استبدال الحالي
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode("append")}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors text-center ${
                    importMode === "append"
                      ? "bg-cyan-500/25 text-cyan-200 border border-cyan-500/40"
                      : "bg-neutral-950/60 text-neutral-400 hover:text-neutral-200 border border-neutral-800"
                  }`}
                >
                  دمج مع الحالي
                </button>
              </div>
            </div>

            {importStatus && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                  importStatus.type === "success"
                    ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                    : "bg-red-950/50 border-red-500/40 text-red-300"
                }`}
              >
                {importStatus.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{importStatus.text}</span>
              </div>
            )}

            {importTab === "github" ? (
              <div className="space-y-3.5">
                {/* GitHub Account Connection Card (Public & Private Repos) */}
                {githubUser ? (
                  <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/35 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {githubUser.avatarUrl ? (
                          <img
                            src={githubUser.avatarUrl}
                            alt={githubUser.login}
                            className="w-8 h-8 rounded-full border border-emerald-500/40 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-300 font-bold text-xs shrink-0">
                            GH
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-white truncate" dir="ltr">
                              @{githubUser.login}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                              عام وخاص 🔒
                            </span>
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {githubRepos.length} مستودع متاح للسحب المباشر
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleDisconnectGithub}
                        className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-red-950/60 border border-neutral-700 hover:border-red-500/40 text-[11px] text-neutral-300 hover:text-red-300 font-bold transition-colors cursor-pointer shrink-0"
                      >
                        فصل الحساب
                      </button>
                    </div>

                    <input
                      type="text"
                      value={githubRepoSearch}
                      onChange={(e) => setGithubRepoSearch(e.target.value)}
                      placeholder="ابحث في مستودعاتك (عامة أو خاصة)..."
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 focus:border-emerald-500 text-xs text-neutral-100 outline-none"
                    />

                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                      {githubRepos
                        .filter(
                          (r) =>
                            !githubRepoSearch.trim() ||
                            r.fullName.toLowerCase().includes(githubRepoSearch.trim().toLowerCase())
                        )
                        .slice(0, 30)
                        .map((repo) => (
                          <button
                            key={repo.id}
                            type="button"
                            disabled={isImporting}
                            onClick={() => handleImportFromGitHub(repo.fullName, repo.defaultBranch)}
                            className="w-full flex items-center justify-between gap-2 p-2 rounded-lg bg-neutral-950/90 hover:bg-violet-950/40 border border-neutral-800 hover:border-violet-500/40 transition-all text-right cursor-pointer disabled:opacity-50"
                          >
                            <div className="flex items-center gap-2 min-w-0" dir="ltr">
                              <span className="text-xs font-mono font-bold text-neutral-100 truncate">
                                {repo.fullName}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  repo.private
                                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                }`}
                              >
                                {repo.private ? "خاص 🔒" : "عام"}
                              </span>
                              <span className="text-[10px] font-bold text-violet-300">سحب</span>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800 space-y-2.5">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleGithubOAuthLogin}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#24292f] hover:bg-[#32383f] border border-white/15 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white shrink-0" aria-hidden="true">
                          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                        </svg>
                        <span>تسجيل الدخول بحساب GitHub (عام وخاص)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowGithubTokenBox(!showGithubTokenBox)}
                        className="px-3 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5 inline ml-1 text-amber-400" />
                        ربط بتوكن (PAT)
                      </button>
                    </div>

                    {showGithubTokenBox && (
                      <div className="pt-2 border-t border-neutral-800 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-neutral-300 font-bold">توكن GitHub الشخصي (يُحفظ في متصفحك فقط):</span>
                          <a
                            href="https://github.com/settings/tokens/new?scopes=repo&description=FGOM21+AI+Studio"
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-400 hover:underline font-bold"
                          >
                            إنشاء توكن من GitHub ↗
                          </a>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="password"
                            dir="ltr"
                            value={githubTokenInput}
                            onChange={(e) => setGithubTokenInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && fetchGithubAccountRepos(githubTokenInput)}
                            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                            className="flex-1 px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 focus:border-emerald-500 text-xs font-mono text-neutral-100 outline-none"
                          />
                          <button
                            type="button"
                            disabled={isLoadingGithubRepos || !githubTokenInput.trim()}
                            onClick={() => fetchGithubAccountRepos(githubTokenInput)}
                            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            {isLoadingGithubRepos ? <Loader2 className="w-4 h-4 animate-spin" /> : "ربط"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300 block">
                    {githubUser ? "أو أدخل رابط أي مستودع GitHub (عام أو خاص):" : "أو أدخل رابط مستودع GitHub العام مباشرة:"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={githubImportUrl}
                    onChange={(e) => setGithubImportUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleImportFromGitHub()}
                    placeholder="https://github.com/FGOM21/FGOM-21_AI"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-violet-500 text-xs font-mono text-neutral-100 outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300 block">
                    الفرع (اختياري — يختار الافتراضي تلقائياً):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={githubImportBranch}
                    onChange={(e) => setGithubImportBranch(e.target.value)}
                    placeholder="main"
                    className="w-full px-3.5 py-2 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-violet-500 text-xs font-mono text-neutral-100 outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => handleImportFromGitHub()}
                  className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري سحب ملفات المستودع...</span>
                    </>
                  ) : (
                    <>
                      <GitBranch className="w-4 h-4" />
                      <span>سحب ملفات المستودع بالكامل داخل الاستوديو</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      handleImportLocalFiles(e.dataTransfer.files);
                    }
                  }}
                  className={`p-5 rounded-xl border-2 border-dashed text-center space-y-2 transition-all ${
                    isDraggingFiles
                      ? "border-emerald-400 bg-emerald-950/30"
                      : "border-neutral-700 bg-neutral-900/50"
                  }`}
                >
                  <Archive className="w-7 h-7 text-emerald-400 mx-auto" />
                  <div className="text-xs font-bold text-neutral-200">
                    اسحب وأفلت ملفاتك أو ملف مشروع <span className="font-mono text-emerald-400">.zip</span> هنا
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    يدعم فك ضغط ملفات ZIP تلقائياً مع الحفاظ على هيكل المجلدات (HTML, CSS, JS, TS, Python, JSON...)
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>اختيار ملفات أو ZIP</span>
                    <input
                      type="file"
                      multiple
                      accept=".zip,.html,.htm,.css,.scss,.js,.jsx,.ts,.tsx,.json,.py,.md,.txt,.svg,.xml,.yml,.yaml"
                      onChange={(e) => {
                        if (e.target.files) handleImportLocalFiles(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-100 text-xs font-bold cursor-pointer transition-colors">
                    <FolderUp className="w-4 h-4 shrink-0 text-cyan-400" />
                    <span>رفع مجلد مشروع كامل</span>
                    <input
                      type="file"
                      multiple
                      // @ts-ignore - webkitdirectory/directory are supported across Chromium/Firefox/Safari
                      {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                      onChange={(e) => {
                        if (e.target.files) handleImportLocalFiles(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 🚀 Modal: Push Full Project Directly to GitHub */}
      {showPushModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-md bg-[#16161a] border border-neutral-700/80 rounded-2xl p-5 space-y-4 text-neutral-100 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-neutral-100">
                    رفع المشروع بالكامل إلى GitHub
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    يرفع جميع ملفات الاستوديو ({files.length} ملف) في Commit واحد مباشر
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPushModal(false)}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!githubToken && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs space-y-2">
                <p className="font-bold">يجب ربط حساب GitHub أولاً للرفع:</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowPushModal(false);
                    setImportTab("github");
                    setShowGithubTokenBox(true);
                    setShowImportModal(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  ربط حساب GitHub الآن
                </button>
              </div>
            )}

            {pushStatus && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold space-y-1.5 ${
                  pushStatus.type === "success"
                    ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                    : "bg-red-950/50 border-red-500/40 text-red-300"
                }`}
              >
                <div>{pushStatus.text}</div>
                {pushStatus.url && (
                  <a
                    href={pushStatus.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block underline text-emerald-200 font-mono text-[11px]"
                    dir="ltr"
                  >
                    {pushStatus.url} ↗
                  </a>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-neutral-300 block">
                  المستودع (اسم مستودعك أو owner/repo):
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={pushRepoName}
                  onChange={(e) => setPushRepoName(e.target.value)}
                  placeholder={githubUser ? `${githubUser.login}/my-awesome-app` : "owner/my-project"}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-violet-500 text-xs font-mono text-neutral-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-300 block">الفرع (Branch):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={pushBranch}
                    onChange={(e) => setPushBranch(e.target.value)}
                    placeholder="main"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-violet-500 text-xs font-mono text-neutral-100 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-300 block">رسالة الرفع (Commit):</label>
                  <input
                    type="text"
                    value={pushCommitMsg}
                    onChange={(e) => setPushCommitMsg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-violet-500 text-xs text-neutral-100 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-900/70 border border-neutral-800 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushCreateNew}
                    onChange={(e) => setPushCreateNew(e.target.checked)}
                    className="accent-violet-500"
                  />
                  <span>إنشاء المستودع تلقائياً إن لم يكن موجوداً</span>
                </label>
                {pushCreateNew && (
                  <label className="flex items-center gap-1.5 cursor-pointer text-amber-300 font-bold">
                    <input
                      type="checkbox"
                      checked={pushIsPrivate}
                      onChange={(e) => setPushIsPrivate(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>خاص 🔒</span>
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={isPushingGithub || !githubToken || !pushRepoName.trim()}
                onClick={() => handlePushToGitHub()}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isPushingGithub ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الرفع إلى GitHub...</span>
                  </>
                ) : (
                  <>
                    <GitBranch className="w-4 h-4" />
                    <span>رفع {files.length} ملف إلى GitHub الآن</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🗂️ Full-Screen Solid Workspace Dashboard: Multi-Project Manager (Zero Blur, Crisp Full-Screen UI) */}
      {showProjectsModal && (
        <div
          className="fixed inset-0 z-50 w-screen h-screen bg-[#09090b] text-neutral-100 flex flex-col overflow-hidden"
          dir="rtl"
        >
          {/* Full-Screen Top App Bar */}
          <div className="px-4 sm:px-8 py-4 bg-[#0d0d12] border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 shrink-0">
                <Boxes className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-extrabold text-white truncate">
                    مساحة مشاريعي المحفوظة
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold">
                    حفظ تلقائي في المتصفح ✓
                  </span>
                </div>
                <p className="hidden sm:block text-xs text-neutral-400 mt-0.5">
                  كل مشروع بملفاته ووصفه محفوظ تلقائياً داخل متصفحك — انتقل بين مشاريعك أو أنشئ مشروعاً جديداً بدون ضياع أي تعديل
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowProjectsModal(false);
                  setImportStatus(null);
                  setShowImportModal(true);
                }}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/40 text-violet-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <GitBranch className="w-4 h-4 text-violet-400" />
                <span>استيراد مشروع GitHub / ZIP</span>
              </button>

              <button
                type="button"
                onClick={() => setShowProjectsModal(false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-100 text-xs font-bold transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-neutral-400" />
                <span>العودة للمحرر</span>
              </button>
            </div>
          </div>

          {/* Full-Screen Scrollable Dashboard Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
            <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Right Panel (4 cols): Create New Project Form */}
              <div className="lg:col-span-4 bg-[#111116] border border-neutral-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-neutral-800/80 pb-3">
                  <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">إنشاء مشروع جديد</h3>
                    <p className="text-[11px] text-neutral-400">يُحفظ مستقلاً عن مشاريعك الأخرى</p>
                  </div>
                </div>

                <form onSubmit={handleCreateNewProject} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-neutral-300 block">
                      اسم المشروع:
                    </label>
                    <input
                      type="text"
                      required
                      value={newProjName}
                      onChange={(e) => setNewProjName(e.target.value)}
                      placeholder="مثال: محرك بحث بايثون"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-neutral-800 focus:border-emerald-500 text-xs text-white placeholder-neutral-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-neutral-300 block">
                      شنو يسوي هذا المشروع؟ (وصف مهمته):
                    </label>
                    <textarea
                      rows={3}
                      value={newProjDesc}
                      onChange={(e) => setNewProjDesc(e.target.value)}
                      placeholder="اكتب فكرة أو مهمة المشروع حتى تتذكره دائماً عند الرجوع إليه..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-neutral-800 focus:border-emerald-500 text-xs text-white placeholder-neutral-500 outline-none resize-none leading-relaxed"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-neutral-300 block">
                      بيئة العمل الأساسية:
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewProjStarter("web")}
                        className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors flex flex-col items-center gap-1 ${
                          newProjStarter === "web"
                            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-200"
                            : "bg-[#09090b] border-neutral-800 text-neutral-400 hover:text-neutral-200"
                        }`}
                      >
                        <span className="text-base">🌐</span>
                        <span>ويب متكامل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewProjStarter("python")}
                        className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors flex flex-col items-center gap-1 ${
                          newProjStarter === "python"
                            ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                            : "bg-[#09090b] border-neutral-800 text-neutral-400 hover:text-neutral-200"
                        }`}
                      >
                        <span className="text-base">🐍</span>
                        <span>بايثون 3.12</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewProjStarter("empty")}
                        className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors flex flex-col items-center gap-1 ${
                          newProjStarter === "empty"
                            ? "bg-violet-500/20 border-violet-500/50 text-violet-200"
                            : "bg-[#09090b] border-neutral-800 text-neutral-400 hover:text-neutral-200"
                        }`}
                      >
                        <span className="text-base">📄</span>
                        <span>فارغ</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!newProjName.trim()}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إنشاء وفتح المشروع الآن</span>
                  </button>
                </form>
              </div>

              {/* Left Panel (8 cols): Saved Projects Grid */}
              <div className="lg:col-span-8 space-y-4">
                {/* Search & Summary Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#111116] border border-neutral-800 rounded-2xl p-3.5">
                  <input
                    type="text"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="ابحث في مشاريعك بالاسم أو المهمة..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#09090b] border border-neutral-800 focus:border-emerald-500 text-xs text-white placeholder-neutral-500 outline-none"
                  />
                  <div className="flex items-center justify-between sm:justify-end gap-2 text-xs shrink-0 px-1 flex-wrap">
                    <span className="px-3 py-1.5 rounded-xl bg-[#09090b] border border-neutral-800 font-bold text-neutral-300">
                      المشاريع: <span className="text-emerald-400 font-mono">{projects.length}</span>
                    </span>
                    <span className="px-3 py-1.5 rounded-xl bg-[#09090b] border border-neutral-800 font-bold text-neutral-300">
                      إجمالي الملفات:{" "}
                      <span className="text-cyan-400 font-mono">
                        {projects.reduce((sum, p) => sum + p.files.length, 0)}
                      </span>
                    </span>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={handleClearAllSavedProjects}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-950/40 hover:bg-red-900/60 border border-red-500/40 text-red-300 text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف الكل</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Responsive 2-Column Project Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projects
                    .filter((p) => {
                      const q = projectSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        p.name.toLowerCase().includes(q) ||
                        (p.description || "").toLowerCase().includes(q)
                      );
                    })
                    .map((proj) => {
                      const isActive = proj.id === currentProject.id;
                      const isEditing = editingProjId === proj.id;
                      const projHasPy = proj.files.some((f) => f.lang === "py");
                      const projHasHtml = proj.files.some((f) => f.lang === "html");
                      const projHasJs = proj.files.some((f) => f.lang === "js" || f.lang === "ts");

                      return (
                        <div
                          key={proj.id}
                          className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                            isActive
                              ? "bg-[#101c17] border-emerald-500/60"
                              : "bg-[#111116] border-neutral-800 hover:border-neutral-700"
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              <div className="text-xs font-extrabold text-emerald-300">
                                تعديل بيانات المشروع:
                              </div>
                              <input
                                type="text"
                                value={editProjName}
                                onChange={(e) => setEditProjName(e.target.value)}
                                placeholder="اسم المشروع"
                                className="w-full px-3 py-2 rounded-xl bg-[#09090b] border border-neutral-700 text-xs text-white outline-none"
                              />
                              <textarea
                                rows={2}
                                value={editProjDesc}
                                onChange={(e) => setEditProjDesc(e.target.value)}
                                placeholder="شنو يسوي هذا المشروع؟"
                                className="w-full px-3 py-2 rounded-xl bg-[#09090b] border border-neutral-700 text-xs text-neutral-200 outline-none resize-none"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveProjectEdit(proj.id)}
                                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  حفظ التعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingProjId(null)}
                                  className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="space-y-3">
                                {/* Card Header */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border ${
                                        projHasPy
                                          ? "bg-amber-500/15 border-amber-500/30"
                                          : "bg-emerald-500/15 border-emerald-500/30"
                                      }`}
                                    >
                                      {projHasPy ? "🐍" : "🌐"}
                                    </div>
                                    <div className="min-w-0">
                                      <h4 className="font-extrabold text-sm text-white truncate">
                                        {proj.name}
                                      </h4>
                                      <span className="text-[10px] text-neutral-400">
                                        آخر حفظ: {new Date(proj.updatedAt).toLocaleString("ar-SA")}
                                      </span>
                                    </div>
                                  </div>

                                  {isActive && (
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold shrink-0">
                                      نشط الآن ✓
                                    </span>
                                  )}
                                </div>

                                {/* Project Mission ("شنو يسوي المشروع") */}
                                <div className="p-3 rounded-xl bg-[#09090b] border border-neutral-800/90 space-y-1">
                                  <div className="text-[10px] font-bold text-emerald-400">
                                    مهمة المشروع:
                                  </div>
                                  <p className="text-xs text-neutral-200 leading-relaxed">
                                    {proj.description || "اضغط أيقونة التعديل لكتابة شنو يسوي هذا المشروع"}
                                  </p>
                                </div>

                                {/* File & Stack Pills */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-lg bg-[#09090b] border border-neutral-800 text-[10px] font-mono text-neutral-300">
                                    {proj.files.length} ملف
                                  </span>
                                  {projHasPy && (
                                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-300 font-bold">
                                      Python 3.12
                                    </span>
                                  )}
                                  {projHasHtml && (
                                    <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[10px] text-cyan-300 font-bold">
                                      HTML/CSS
                                    </span>
                                  )}
                                  {projHasJs && (
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-300 font-bold">
                                      JS/TS
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Card Footer Actions: Open + Edit + Delete Always Available */}
                              <div className="space-y-2 pt-3 border-t border-neutral-800/80">
                                {isActive ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowProjectsModal(false)}
                                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-200 text-xs font-extrabold cursor-pointer text-center transition-colors"
                                  >
                                    المشروع المفتوح حالياً ✓ (العودة للمحرر)
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchProject(proj)}
                                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer transition-colors text-center"
                                  >
                                    فتح المشروع في الاستوديو
                                  </button>
                                )}

                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProjId(proj.id);
                                      setEditProjName(proj.name);
                                      setEditProjDesc(proj.description);
                                    }}
                                    className="py-2 px-3 rounded-xl bg-[#09090b] hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>تعديل</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSavedProject(proj.id)}
                                    className="py-2 px-3 rounded-xl bg-red-950/35 hover:bg-red-900/60 border border-red-500/35 hover:border-red-500/60 text-red-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                    <span>حذف المشروع</span>
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
