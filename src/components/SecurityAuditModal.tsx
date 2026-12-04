import React, { useState, useMemo, useRef, useEffect } from "react";
import { loadSettings } from "../utils/storage";
import {
  runStaticSecurityScan,
  calculateSecurityScore,
  generateDeterministicPatchedCode,
  stripCodeComments,
  buildMarkdownReport,
  type HybridAuditResult,
  type StaticVulnerability,
} from "../utils/staticSecurityScanner";
import {
  X,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Copy,
  Check,
  Sparkles,
  RefreshCw,
  History,
  Download,
  FileJson,
  FileText,
  Trash2,
  Crosshair,
} from "lucide-react";

interface SecurityAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFixedCode?: (code: string) => void;
  onOpenSandboxWithCode?: (code: string) => void;
}

interface AuditHistoryEntry {
  id: string;
  timestamp: string;
  languageLabel: string;
  vulnCount: number;
  score: number;
  grade: string;
  code: string;
  result: HybridAuditResult;
}

const AUDIT_HISTORY_KEY = "fgom21_owasp_audit_history_v1";
const MAX_HISTORY_ITEMS = 20;

const SAMPLE_CODES = [
  {
    name: "حقن SQL غير مفلتر (SQLi)",
    lang: "javascript",
    code: `// ثغرة حقن SQL واضحة بسبب دمج المدخلات مباشرة
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const query = "SELECT * FROM users WHERE user = '" + username + "' AND pass = '" + password + "'";
  const user = await db.query(query);
  
  if (user.length > 0) {
    res.json({ token: "SECRET_KEY_12345", role: user[0].role });
  } else {
    res.status(401).send("Invalid credentials");
  }
});`,
  },
  {
    name: "ثغرة XSS وتسريب مفاتيح API",
    lang: "javascript",
    code: `// ثغرة XSS مباشرة عبر innerHTML ومفتاح سري مكشوف في الكود
const GEMINI_API_SECRET = "AIzaSyD-TEST-UNSAFE-KEY-99999";

function renderComment(userInput) {
  // خطر: إدخال وسم HTML بدون تنظيف يسبب Cross-Site Scripting
  document.getElementById("comments").innerHTML += "<div class='item'>" + userInput + "</div>";
  console.log("Logged with token:", GEMINI_API_SECRET);
}`,
  },
  {
    name: "تضمين ملفات غير آمن (Path Traversal)",
    lang: "javascript",
    code: `// ثغرة قراءة ملفات النظام
app.get('/download', (req, res) => {
  const fileName = req.query.file;
  // خطر: المستخدم يستطيع إرسال ../../etc/passwd
  const filePath = path.join(__dirname, 'public', fileName);
  res.sendFile(filePath);
});`,
  },
];

function detectCodeLanguage(code: string): { id: string; label: string } {
  const src = code.trim();
  if (!src) return { id: "auto", label: "اكتشاف تلقائي" };
  if (/<\?php\b|\$_(GET|POST|REQUEST|SERVER)\b/i.test(src)) return { id: "php", label: "PHP" };
  if (/<!DOCTYPE\s+html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(src)) return { id: "html", label: "HTML / CSS" };
  if (/^\s*(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE)\b/im.test(src) && !/\b(const|let|var|def|function)\b/.test(src)) {
    return { id: "sql", label: "SQL" };
  }
  if (/\b(def\s+\w+\s*\(|import\s+\w+|from\s+\w+\s+import|print\s*\(|elif\s+)/.test(src) && !/\b(const|let|function|=>)\b/.test(src)) {
    return { id: "python", label: "Python" };
  }
  if (/\b(package\s+main|func\s+\w+\s*\(|fmt\.)/.test(src)) return { id: "go", label: "Go" };
  if (/\b(public\s+class\s+|System\.out\.println|private\s+static\s+)/.test(src)) return { id: "java", label: "Java" };
  if (/\b(interface\s+\w+|type\s+\w+\s*=|:\s*(string|number|boolean|any)\b)/.test(src)) {
    return { id: "typescript", label: "TypeScript" };
  }
  if (/<[A-Z]\w*[\s/>]|className=/.test(src)) return { id: "react", label: "React / JSX" };
  return { id: "javascript", label: "JavaScript / Node.js" };
}

function loadAuditHistory(): AuditHistoryEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAuditHistory(entries: AuditHistoryEntry[]) {
  try {
    localStorage.setItem(AUDIT_HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota errors
  }
}

export const SecurityAuditModal: React.FC<SecurityAuditModalProps> = ({
  isOpen,
  onClose,
  onApplyFixedCode,
}) => {
  const [code, setCode] = useState(SAMPLE_CODES[0].code);
  const detectedLang = useMemo(() => detectCodeLanguage(code), [code]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<HybridAuditResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedFixed, setCopiedFixed] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [activeTab, setActiveTab] = useState<"findings" | "fixed">("findings");
  const [history, setHistory] = useState<AuditHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setHistory(loadAuditHistory());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const jumpToLine = (lineNumber: number) => {
    const el = textareaRef.current;
    if (!el || lineNumber < 1) return;
    const lines = code.split("\n");
    const targetIdx = Math.min(lineNumber - 1, lines.length - 1);
    let start = 0;
    for (let i = 0; i < targetIdx; i++) {
      start += lines[i].length + 1;
    }
    const end = start + (lines[targetIdx]?.length || 0);
    el.focus();
    el.setSelectionRange(start, end);
    const approxLineHeight = 20;
    el.scrollTop = Math.max(0, targetIdx * approxLineHeight - 60);
    setHighlightedLine(lineNumber);
    setTimeout(() => setHighlightedLine(null), 2500);
  };

  const persistScan = (scannedCode: string, langLabel: string, result: HybridAuditResult) => {
    const entry: AuditHistoryEntry = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toLocaleString("ar-SA", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      }),
      languageLabel: langLabel,
      vulnCount: result.vulnerabilities.length,
      score: result.score,
      grade: result.grade,
      code: scannedCode,
      result,
    };
    const updated = [entry, ...loadAuditHistory()].slice(0, MAX_HISTORY_ITEMS);
    saveAuditHistory(updated);
    setHistory(updated);
  };

  const handleRunAudit = async () => {
    if (!code.trim()) return;
    setIsAuditing(true);
    setErrorMessage("");
    setShowHistory(false);

    // 1. Deterministic Static Analysis Engine (runs immediately in-browser)
    const staticFindings = runStaticSecurityScan(code);
    const staticScoring = calculateSecurityScore(staticFindings);
    const deterministicPatch = generateDeterministicPatchedCode(code, staticFindings);

    const buildGuestResult = (): HybridAuditResult => ({
      score: staticScoring.score,
      grade: staticScoring.grade,
      summary:
        staticFindings.length > 0
          ? `تم تشغيل محرك الفحص الثابت (OWASP Static Engine) في وضع التجربة الحية واكتشاف ${staticFindings.length} ثغرة أمنية حقيقية بأرقام الأسطر الدقيقة مع توليد الكود المصحح تلقائياً.`
          : "لم يكتشف محرك الفحص الثابت (OWASP Static Engine) أي أنماط ثغرات حرجة في هذا المقطع البرمجي.",
      vulnerabilities: staticFindings,
      optimizations: [
        "تحقق دائماً من جميع مدخلات المستخدم عبر مخططات تحقق صارمة (مثل Zod أو Joi).",
        "فعّل ترويسات الأمان HTTP (CSP, HSTS, Referrer-Policy) في طبقة الخادم.",
        "لا تقم بتخزين أي مفاتيح API أو أسرار داخل الشيفرة المصدرية.",
      ],
      fixedCode: deterministicPatch,
      mode: "guest-static",
    });

    try {
      const settings = loadSettings();
      const userGeminiKey = (settings.apiKeys?.gemini || "").trim();

      // 2. Hybrid AI Enrichment & Patching
      const res = await fetch("/api/security/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language: detectedLang.id,
          apiKey: userGeminiKey,
          staticFindings: staticFindings.map((f) => ({
            owasp: f.owasp,
            cwe: f.cwe,
            severity: f.severity,
            lineNumber: f.lineNumber,
            lineSnippet: f.lineSnippet,
            title: f.title,
          })),
        }),
      });

      if (!res.ok) {
        // Seamless Guest Demo Mode fallback — never fails for visitors without an API key
        const guestRes = buildGuestResult();
        setAuditResult(guestRes);
        persistScan(code, detectedLang.label, guestRes);
        setActiveTab("findings");
        return;
      }

      const aiData = await res.json();
      const aiVulns: StaticVulnerability[] = Array.isArray(aiData.vulnerabilities)
        ? aiData.vulnerabilities.map((v: any, idx: number) => {
            const parsedLine =
              typeof v.lineNumber === "number"
                ? v.lineNumber
                : Number(String(v.line || "").match(/\d+/)?.[0] || 1);
            return {
              id: v.id || `ai-${idx + 1}`,
              title: v.title || "ملاحظة أمنية",
              severity: (["critical", "high", "medium", "low"].includes(
                String(v.severity || "").toLowerCase()
              )
                ? String(v.severity).toLowerCase()
                : "medium") as StaticVulnerability["severity"],
              owasp: v.owasp || "OWASP Top 10",
              cwe: v.cwe || "CWE-20",
              lineNumber: parsedLine || 1,
              lineSnippet:
                v.lineSnippet ||
                (code.split("\n")[Math.max(0, (parsedLine || 1) - 1)] || "").trim().slice(0, 120),
              line: v.line || `السطر ${parsedLine || 1}`,
              explanation: v.explanation || "",
              fixRecommendation: v.fixRecommendation || "",
              source: "ai",
            };
          })
        : [];

      // Merge deterministic static findings (always preserved) + unique AI findings
      const mergedVulns: StaticVulnerability[] = [...staticFindings];
      for (const av of aiVulns) {
        const duplicate = mergedVulns.some(
          (sv) =>
            sv.lineNumber === av.lineNumber &&
            (sv.cwe === av.cwe || sv.title.slice(0, 16) === av.title.slice(0, 16))
        );
        if (!duplicate) mergedVulns.push(av);
      }

      const finalScore =
        typeof aiData.score === "number"
          ? Math.min(aiData.score, staticScoring.score)
          : staticScoring.score;
      const finalGrade =
        finalScore >= 90 ? "A" : finalScore >= 75 ? "B" : finalScore >= 55 ? "C" : finalScore >= 35 ? "D" : "F";

      const hybridResult: HybridAuditResult = {
        score: finalScore,
        grade: finalGrade,
        summary: aiData.summary || buildGuestResult().summary,
        vulnerabilities: mergedVulns,
        optimizations:
          Array.isArray(aiData.optimizations) && aiData.optimizations.length > 0
            ? aiData.optimizations
            : buildGuestResult().optimizations,
        fixedCode:
          typeof aiData.fixedCode === "string" && aiData.fixedCode.trim().length > 10
            ? stripCodeComments(aiData.fixedCode)
            : deterministicPatch,
        mode: "hybrid-ai",
      };

      setAuditResult(hybridResult);
      persistScan(code, detectedLang.label, hybridResult);
      setActiveTab("findings");
    } catch {
      // Seamless Guest Demo Mode fallback if offline or API unavailable
      const guestRes = buildGuestResult();
      setAuditResult(guestRes);
      persistScan(code, detectedLang.label, guestRes);
      setActiveTab("findings");
    } finally {
      setIsAuditing(false);
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    if (!auditResult) return;
    const md = buildMarkdownReport(detectedLang.label, auditResult);
    triggerDownload(md, `fgom21-owasp-report-${Date.now()}.md`, "text/markdown;charset=utf-8");
  };

  const handleDownloadJson = () => {
    if (!auditResult) return;
    const payload = {
      platform: "FGOM21 AI — OWASP Hybrid Scanner",
      generatedAt: new Date().toISOString(),
      language: detectedLang.label,
      ...auditResult,
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `fgom21-owasp-report-${Date.now()}.json`,
      "application/json;charset=utf-8"
    );
  };

  const handleCopyReport = () => {
    if (!auditResult) return;
    const md = buildMarkdownReport(detectedLang.label, auditResult);
    navigator.clipboard.writeText(md);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 90) return "text-emerald-400 border-emerald-500/40 bg-emerald-950/40";
    if (score >= 70) return "text-yellow-400 border-yellow-500/40 bg-yellow-950/40";
    return "text-red-400 border-red-500/40 bg-red-950/40";
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "critical":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-500/50 whitespace-nowrap">كارثي (Critical)</span>;
      case "high":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-950 text-orange-300 border border-orange-500/50 whitespace-nowrap">عالي (High)</span>;
      case "medium":
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-yellow-950 text-yellow-300 border border-yellow-500/50 whitespace-nowrap">متوسط (Medium)</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-500/50 whitespace-nowrap">منخفض (Low)</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl flex flex-col shadow-2xl overflow-hidden w-full max-w-5xl h-[92vh] relative">
        {/* Header */}
        <div className="h-14 border-b border-neutral-800 px-3 sm:px-4 flex items-center justify-between bg-neutral-900/60 shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-neutral-100 flex items-center gap-2 truncate">
                <span className="truncate">فاحص الأمان والثغرات البرمجية (AI Security & Bug Scanner)</span>
                <span className="hidden sm:inline-flex whitespace-nowrap shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 font-mono">
                  OWASP Audit
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* History Dropdown Button */}
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showHistory
                  ? "bg-red-500/15 border-red-500/40 text-red-300"
                  : "bg-neutral-900 border-neutral-800 hover:bg-neutral-800 text-neutral-300"
              }`}
              title="سجل الفحوصات السابقة (محفوظ محلياً بدون قاعدة بيانات)"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">سجل الفحوصات</span>
              <span className="px-1.5 py-0.2 rounded-full bg-neutral-800 text-[10px] font-mono text-neutral-300">
                {history.length}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-400 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* History Popover Panel (Zero-DB localStorage) */}
        {showHistory && (
          <div className="absolute top-14 left-3 right-3 sm:left-4 sm:right-auto sm:w-96 z-30 bg-neutral-950 border border-neutral-800 rounded-2xl shadow-2xl p-3 space-y-2 max-h-80 overflow-y-auto" dir="rtl">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
              <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-red-400" />
                سجل الفحوصات السابقة (Zero-DB)
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    saveAuditHistory([]);
                    setHistory([]);
                  }}
                  className="text-[10px] text-neutral-400 hover:text-red-400 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> مسح السجل
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-neutral-500 text-center py-4">لا توجد فحوصات محفوظة بعد.</p>
            ) : (
              history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCode(item.code);
                    setAuditResult(item.result);
                    setActiveTab("findings");
                    setShowHistory(false);
                  }}
                  className="w-full text-right p-2.5 rounded-xl bg-neutral-900/70 hover:bg-neutral-900 border border-neutral-800 hover:border-red-500/40 transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-neutral-200">{item.languageLabel}</span>
                    <span className="text-[10px] font-mono text-neutral-400">{item.timestamp}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-red-300 font-semibold">{item.vulnCount} ثغرة مكتشفة</span>
                    <span className={`font-mono font-bold ${item.score >= 75 ? "text-emerald-400" : "text-red-400"}`}>
                      {item.score}/100 (Grade {item.grade})
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Workspace Grid */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-neutral-800">
          {/* Right / Top Side: Code Input */}
          <div className="flex flex-col min-h-0 bg-neutral-950">
            {/* Input Toolbar */}
            <div className="p-3 border-b border-neutral-800/80 bg-neutral-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 font-mono">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>اللغة (تلقائي): {detectedLang.label}</span>
                </span>
              </div>

              {/* Sample vulnerability presets */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] text-neutral-500 hidden sm:inline">أمثلة سريعة:</span>
                {SAMPLE_CODES.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCode(sample.code);
                      setAuditResult(null);
                    }}
                    className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-[10px] text-neutral-300 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {sample.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Code Textarea */}
            <div className="flex-1 p-3 min-h-0 relative">
              {highlightedLine && (
                <div className="absolute top-5 left-5 z-10 px-2.5 py-1 rounded-lg bg-red-600/90 text-white text-[10px] font-bold shadow-md">
                  السطر المحدد: {highlightedLine}
                </div>
              )}
              <textarea
                ref={textareaRef}
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="// الصق كودك هنا لفحصه أمنياً وكشف الثغرات ونقاط الضعف..."
                spellCheck={false}
                className="w-full h-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-200 font-mono text-xs sm:text-sm focus:outline-none focus:border-red-500/50 resize-none leading-relaxed"
              />
            </div>

            {/* Run Button */}
            <div className="p-3 border-t border-neutral-800/80 bg-neutral-900/30 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                {code.split("\n").length} سطر • {code.length} حرف
              </span>
              <button
                type="button"
                disabled={isAuditing || !code.trim()}
                onClick={handleRunAudit}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                {isAuditing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري الفحص الهجين...</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>بدء الفحص الأمني للكود (Audit Now)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Left / Bottom Side: Audit Report & Fixed Code */}
          <div className="flex flex-col min-h-0 bg-neutral-950">
            {/* Report Header / Tabs */}
            <div className="p-3 border-b border-neutral-800/80 bg-neutral-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("findings")}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === "findings"
                      ? "bg-red-500/20 text-red-300 border border-red-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  تقرير الثغرات والنتائج ({auditResult?.vulnerabilities?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("fixed")}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === "fixed"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  الكود المصحح والآمن 🛡️
                </button>
              </div>

              {auditResult && (
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold font-mono ${getScoreBadgeColor(
                    auditResult.score
                  )}`}
                >
                  <span>{auditResult.score}/100</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/40">
                    Grade {auditResult.grade}
                  </span>
                </div>
              )}
            </div>

            {/* Report Content */}
            <div className="flex-1 p-3.5 sm:p-4 overflow-y-auto space-y-4">
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/50 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {!auditResult && !isAuditing && !errorMessage && (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8 text-neutral-500 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400">
                    <Lock className="w-6 h-6 opacity-60" />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-300">لم يتم فحص الكود بعد</h3>
                  <p className="text-xs text-neutral-500 max-w-sm leading-relaxed">
                    الصق الكود البرمجي في الصندوق المقابل واضغط "بدء الفحص الأمني" للحصول على تقرير الثغرات الأمني وفق معايير OWASP مع الكود المصلح فوراً.
                  </p>
                </div>
              )}

              {isAuditing && (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-red-950/40 border border-red-500/40 flex items-center justify-center text-red-400 animate-pulse">
                    <ShieldAlert className="w-6 h-6 animate-spin" />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-200">جاري تشغيل محرك الفحص الهجين (Static + AI)...</h3>
                  <p className="text-xs text-neutral-400">
                    تحليل الأسطر والأنماط وفق OWASP Top 10 (SQLi, XSS, Secrets, Path Traversal, RCE) وهندسة الكود الآمن.
                  </p>
                </div>
              )}

              {auditResult && activeTab === "findings" && (
                <div className="space-y-4">
                  {/* Mode Badge + Export Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-900/70 border border-neutral-800">
                    <span className="text-[11px] font-semibold text-neutral-300 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          auditResult.mode === "hybrid-ai" ? "bg-emerald-400" : "bg-amber-400"
                        }`}
                      />
                      {auditResult.mode === "hybrid-ai"
                        ? "وضع هجين: Static Engine + AI"
                        : "وضع التجربة الحية: Static OWASP Engine"}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={handleCopyReport}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] text-neutral-200 transition-colors cursor-pointer"
                      >
                        {copiedReport ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedReport ? "تم النسخ" : "نسخ التقرير"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] text-neutral-200 transition-colors cursor-pointer"
                        title="تحميل التقرير بصيغة Markdown"
                      >
                        <FileText className="w-3 h-3 text-emerald-400" />
                        <span>MD</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadJson}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] text-neutral-200 transition-colors cursor-pointer"
                        title="تحميل التقرير بصيغة JSON"
                      >
                        <FileJson className="w-3 h-3 text-amber-400" />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary Box */}
                  <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800 text-xs leading-relaxed text-neutral-200">
                    <p className="font-semibold text-emerald-400 mb-1 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>الملخص التنفيذي للأمان:</span>
                    </p>
                    <p className="text-neutral-300">{auditResult.summary}</p>
                  </div>

                  {/* Vulnerabilities List */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-red-400" />
                      <span>الثغرات والمخاطر المكتشفة ({auditResult.vulnerabilities.length}):</span>
                    </h4>

                    {auditResult.vulnerabilities.length === 0 ? (
                      <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>تهانينا! لم يتم اكتشاف ثغرات أمنية خطيرة في هذا المقطع البرمجي.</span>
                      </div>
                    ) : (
                      auditResult.vulnerabilities.map((v, i) => (
                        <div
                          key={v.id || i}
                          className="p-3.5 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-2.5 hover:border-red-500/40 transition-colors"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-xs text-neutral-100">{v.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/30 font-mono">
                                {v.owasp}
                              </span>
                              {v.cwe && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-mono">
                                  {v.cwe}
                                </span>
                              )}
                            </div>
                            {getSeverityBadge(v.severity)}
                          </div>

                          {/* Vulnerable Line + Jump to Line Button */}
                          <div className="flex items-center justify-between gap-2 bg-black/60 border border-neutral-800/80 px-2.5 py-1.5 rounded-lg">
                            <code className="text-[11px] font-mono text-red-300 truncate flex-1 text-left" dir="ltr">
                              L{v.lineNumber}: {v.lineSnippet}
                            </code>
                            <button
                              type="button"
                              onClick={() => jumpToLine(v.lineNumber)}
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-[10px] font-bold text-red-300 shrink-0 cursor-pointer whitespace-nowrap"
                              title={`الانتقال إلى السطر ${v.lineNumber} في المحرر`}
                            >
                              <Crosshair className="w-3 h-3" />
                              <span>السطر {v.lineNumber}</span>
                            </button>
                          </div>

                          <p className="text-xs text-neutral-300 leading-relaxed">{v.explanation}</p>

                          <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-[11px] text-emerald-300 leading-relaxed">
                            <strong>💡 طريقة المعالجة:</strong> {v.fixRecommendation}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Optimizations */}
                  {auditResult.optimizations?.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-2">
                      <h4 className="text-xs font-bold text-teal-400">⚡ نصائح الأداء وجودة الكود:</h4>
                      <ul className="list-disc list-inside text-xs text-neutral-400 space-y-1">
                        {auditResult.optimizations.map((opt, i) => (
                          <li key={i}>{opt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {auditResult && activeTab === "fixed" && (
                <div className="h-full flex flex-col space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>الكود المصحح والمؤمن بالكامل:</span>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(auditResult.fixedCode);
                          setCopiedFixed(true);
                          setTimeout(() => setCopiedFixed(false), 2000);
                        }}
                        className="flex items-center gap-1 px-3 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 transition-colors cursor-pointer"
                      >
                        {copiedFixed ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>نسخ الكود الآمن</span>
                      </button>

                      {onApplyFixedCode && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyFixedCode(auditResult.fixedCode);
                            onClose();
                          }}
                          className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>تطبيق في مشروعي</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-h-[300px] bg-black/90 border border-neutral-800 rounded-xl p-3 overflow-auto" dir="ltr">
                    <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap">
                      {auditResult.fixedCode}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
