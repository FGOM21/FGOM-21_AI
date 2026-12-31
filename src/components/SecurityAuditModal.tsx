import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from "react";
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
  Globe,
  Code2,
  Clock,
  ExternalLink,
  ShieldCheck,
  XCircle,
  GitCompare,
  Loader2,
} from "lucide-react";

const MonacoEditor = lazy(() => import("@monaco-editor/react"));
const MonacoDiffEditor = lazy(() =>
  import("@monaco-editor/react").then((m) => ({ default: m.DiffEditor }))
);

function mapToMonacoLanguage(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("html")) return "html";
  if (l.includes("typescript") || l.includes("tsx")) return "typescript";
  if (l.includes("javascript") || l.includes("jsx") || l.includes("node")) return "javascript";
  if (l.includes("python")) return "python";
  if (l.includes("php")) return "php";
  if (l.includes("sql")) return "sql";
  if (l.includes("json")) return "json";
  if (l.includes("css")) return "css";
  return "javascript";
}

interface ObservatoryCheck {
  id: string;
  engine?: "mdn-observatory" | "sslyze-tls" | "web-check";
  title: string;
  header: string;
  status: "pass" | "warn" | "fail";
  scoreDelta: number;
  value: string;
  description: string;
  recommendation: string;
}

interface TlsInspectionReport {
  supported: boolean;
  protocol: string;
  cipherName: string;
  cipherVersion: string;
  authorized: boolean;
  authorizationError: string;
  subjectCN: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number | null;
  sans: string[];
  fingerprint256: string;
  grade: string;
}

interface DnsSecurityReport {
  ipv4: string[];
  ipv6: string[];
  ns: string[];
  mx: string[];
  caa: string[];
  hasSpf: boolean;
  spfRecord: string;
  hasDmarc: boolean;
  dmarcRecord: string;
}

interface WebCheckStandardsReport {
  securityTxt: { exists: boolean; url: string; preview: string };
  robotsTxt: { exists: boolean; url: string; preview: string };
  sitemapXml: { exists: boolean; url: string };
  redirectChain: Array<{ url: string; status: number }>;
  technologies: string[];
  responseHeaders: Record<string, string>;
}

interface SiteProfileMetadata {
  title: string;
  description: string;
  favicon: string;
  previewImage: string;
  lang: string;
  canonical: string;
  contentType: string;
  pageSizeKb: number;
  serverName: string;
  themeColor: string;
}

interface ObservatoryScanResult {
  url: string;
  host: string;
  statusCode: number;
  elapsedMs: number;
  score: number;
  grade: string;
  passedCount: number;
  warnCount: number;
  failedCount: number;
  authorizedPassiveOnly?: boolean;
  siteProfile?: SiteProfileMetadata;
  enginesUsed?: string[];
  checks: ObservatoryCheck[];
  tls?: TlsInspectionReport;
  dns?: DnsSecurityReport;
  webCheck?: WebCheckStandardsReport;
  fixSnippet: string;
  scannedAt: string;
}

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
  const [code, setCode] = useState("");
  const [previousCode, setPreviousCode] = useState<string | null>(null);
  const [autoPatchedNotice, setAutoPatchedNotice] = useState(false);
  const detectedLang = useMemo(() => detectCodeLanguage(code), [code]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<HybridAuditResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedFixed, setCopiedFixed] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [activeTab, setActiveTab] = useState<"findings" | "fixed" | "diff">("findings");
  const [history, setHistory] = useState<AuditHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const monacoEditorRef = useRef<any>(null);
  const monacoApiRef = useRef<any>(null);
  const monacoDecorationsRef = useRef<string[]>([]);

  // HTTP Observatory (Live URL Security Scanner) state
  const [scannerMode, setScannerMode] = useState<"code" | "url">("url");
  const [vtLoading, setVtLoading] = useState(false);
  const [vtError, setVtError] = useState("");
  const [vtResult, setVtResult] = useState<any>(null);
  const [targetUrl, setTargetUrl] = useState("");
  const [isScanningUrl, setIsScanningUrl] = useState(false);
  const [urlScanResult, setUrlScanResult] = useState<ObservatoryScanResult | null>(null);
  const [urlScanError, setUrlScanError] = useState("");
  const [copiedUrlReport, setCopiedUrlReport] = useState(false);
  const [urlResultTab, setUrlResultTab] = useState<"checks" | "positives" | "negatives" | "tls" | "webcheck" | "virustotal">("checks");

  const isPlatformOrLocalUrl = (rawUrl: string): boolean => {
    try {
      const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const parsed = new URL(normalized);
      const host = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
      const path = parsed.pathname.trim().toLowerCase();
      const currentHost = typeof window !== "undefined" ? window.location.hostname.trim().toLowerCase() : "";
      if (!host) return true;
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host === "::1" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal") ||
        (currentHost && host === currentHost) ||
        host.includes("fgom21") ||
        host.includes("fgom-21")
      ) {
        return true;
      }
      if (
        (host === "github.com" || host === "www.github.com" || host === "gist.github.com" || host === "raw.githubusercontent.com") &&
        /^\/fgom[-_]?21(?:\/|$)/i.test(path)
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleScanUrl = async (overrideUrl?: string) => {
    const urlToScan = (overrideUrl ?? targetUrl).trim();
    if (!urlToScan) {
      setUrlScanError("يرجى إدخال رابط الموقع المراد فحصه.");
      return;
    }
    if (isPlatformOrLocalUrl(urlToScan)) {
      setUrlScanError("🛡️ عذراً، هذا النطاق محمي بسياسة الأمان الداخلية لـ FGOM21 AI ولا يُسمح بفحص المنصة أو مستودعات GitHub الرسمية الخاصة بها.");
      setUrlScanResult(null);
      return;
    }
    if (overrideUrl) setTargetUrl(overrideUrl);
    setIsScanningUrl(true);
    setUrlScanError("");
    setVtLoading(true);
    setVtError("");
    setVtResult(null);

    // Run VirusTotal 93-engine scan in parallel with HTTP Observatory + TLS + DNS scan
    fetch("/api/security/virustotal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "url", url: urlToScan }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d?.error || "تعذّر الفحص عبر VirusTotal");
        setVtResult(d);
      })
      .catch((e: any) => setVtError(e?.message || "تعذّر الاتصال بـ VirusTotal"))
      .finally(() => setVtLoading(false));

    try {
      const res = await fetch("/api/security/scan-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToScan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUrlScanError(data?.error || "تعذر فحص الموقع حالياً.");
        setUrlScanResult(null);
      } else {
        setUrlScanResult(data as ObservatoryScanResult);
      }
    } catch (err: any) {
      setUrlScanError(err?.message || "حدث خطأ في الاتصال بالخادم.");
    } finally {
      setIsScanningUrl(false);
    }
  };

  const buildObservatoryMarkdown = (r: ObservatoryScanResult) => {
    const lines = [
      `# تقرير مرصد الأمان (FGOM21 HTTP Observatory)`,
      `- **الموقع:** ${r.url}`,
      `- **التقييم:** ${r.grade} (${r.score}/100)`,
      `- **رمز الاستجابة:** HTTP ${r.statusCode} (${r.elapsedMs}ms)`,
      `- **النتائج:** ✅ ${r.passedCount} ناجح | ⚠️ ${r.warnCount} تحذير | ❌ ${r.failedCount} فشل`,
      ``,
      `## تفاصيل الفحوصات (${r.checks.length})`,
      ...r.checks.map(
        (c, i) =>
          `### ${i + 1}. ${c.title} — ${c.status === "pass" ? "✅ ناجح" : c.status === "warn" ? "⚠️ تحذير" : "❌ فشل"} (${c.scoreDelta > 0 ? `+${c.scoreDelta}` : c.scoreDelta})\n- **الترويسة:** \`${c.header}\`\n- **القيمة الحالية:** \`${c.value}\`\n- **التحليل:** ${c.description}\n- **التوصية:** ${c.recommendation}`
      ),
      ``,
      `## كود الإصلاح الموصى به (Express + Helmet)`,
      "```ts",
      r.fixSnippet,
      "```",
    ];
    return lines.join("\n");
  };

  const downloadObservatoryReport = (format: "md" | "json") => {
    if (!urlScanResult) return;
    const content =
      format === "json"
        ? JSON.stringify(urlScanResult, null, 2)
        : buildObservatoryMarkdown(urlScanResult);
    const blob = new Blob([content], {
      type: format === "json" ? "application/json;charset=utf-8" : "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fgom21-observatory-${urlScanResult.host}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (isOpen) {
      setHistory(loadAuditHistory());
    }
  }, [isOpen]);

  // Apply accurate VS Code Monaco error squiggles & red/amber line markers ONLY on actual vulnerable lines
  useEffect(() => {
    const editor = monacoEditorRef.current;
    const monaco = monacoApiRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    // If the code in the editor is already the secured/patched code, clear all red error markers!
    const isAlreadyPatched =
      Boolean(auditResult?.fixedCode) && code.trim() === auditResult!.fixedCode.trim();
    if (isAlreadyPatched || !code.trim()) {
      monaco.editor.setModelMarkers(model, "fgom21-security-engines", []);
      monacoDecorationsRef.current = editor.deltaDecorations(monacoDecorationsRef.current, []);
      return;
    }

    // Re-verify live against current editor text so markers NEVER land on empty lines or </html>
    const liveStaticVulns = runStaticSecurityScan(code);
    const sourceVulns = liveStaticVulns.length > 0 ? liveStaticVulns : auditResult?.vulnerabilities || [];
    const lines = code.split("\n");
    const lineCount = model.getLineCount();

    const verifiedVulns: Array<{ ln: number; v: StaticVulnerability }> = [];
    for (const v of sourceVulns) {
      let targetLn = v.lineNumber;
      const snippet = String((v as any).codeSnippet || (v as any).snippet || "").replace(/^L\d+:\s*/, "").trim();
      if (
        !targetLn ||
        targetLn < 1 ||
        targetLn > lineCount ||
        !(lines[targetLn - 1] || "").trim()
      ) {
        if (snippet.length >= 6) {
          const foundIdx = lines.findIndex((l) => l.includes(snippet));
          if (foundIdx >= 0) targetLn = foundIdx + 1;
          else continue;
        } else {
          continue;
        }
      }
      const lineText = (lines[targetLn - 1] || "").trim();
      if (!lineText || /^<\/?(html|body|head)>$/i.test(lineText)) continue;
      verifiedVulns.push({ ln: targetLn, v });
    }

    const markers = verifiedVulns.map(({ ln, v }) => {
      const maxCol = model.getLineMaxColumn(ln);
      const sev = String(v.severity || "").toLowerCase();
      return {
        startLineNumber: ln,
        endLineNumber: ln,
        startColumn: 1,
        endColumn: maxCol,
        message: `[${v.cwe || "OWASP"}] ${v.title}: ${v.fixRecommendation || (v as any).description || ""}`,
        severity: sev === "critical" || sev === "high" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      };
    });
    monaco.editor.setModelMarkers(model, "fgom21-security-engines", markers);

    const decorations = verifiedVulns.map(({ ln }) => ({
      range: new monaco.Range(ln, 1, ln, 1),
      options: {
        isWholeLine: true,
        className: "fgom-sec-error-line",
        glyphMarginClassName: "fgom-sec-error-glyph",
      },
    }));
    monacoDecorationsRef.current = editor.deltaDecorations(monacoDecorationsRef.current, decorations);
  }, [auditResult, code]);

  if (!isOpen) return null;

  const jumpToLine = (lineNumber: number) => {
    if (lineNumber < 1) return;
    const editor = monacoEditorRef.current;
    if (editor) {
      const model = editor.getModel();
      const maxLine = model ? model.getLineCount() : lineNumber;
      const safeLine = Math.min(lineNumber, maxLine);
      editor.revealLineInCenter(safeLine);
      editor.setPosition({ lineNumber: safeLine, column: 1 });
      editor.focus();
    }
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
        if (guestRes.fixedCode && guestRes.fixedCode.trim() !== code.trim()) {
          setPreviousCode(code);
          setCode(guestRes.fixedCode);
          setAutoPatchedNotice(true);
        }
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
            ? aiData.fixedCode
                .replace(/^```[a-zA-Z0-9_-]*\s*\n?/i, "")
                .replace(/\n?```\s*$/i, "")
                .trim()
            : deterministicPatch,
        mode: "hybrid-ai",
      };

      setAuditResult(hybridResult);
      if (hybridResult.fixedCode && hybridResult.fixedCode.trim() !== code.trim()) {
        setPreviousCode(code);
        setCode(hybridResult.fixedCode);
        setAutoPatchedNotice(true);
      }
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
    <div className="fixed inset-0 z-50 bg-neutral-950 flex flex-col w-screen h-screen overflow-hidden">
      <div className="bg-neutral-950 flex flex-col w-full h-full overflow-hidden relative">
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

        {/* Mode Switcher Bar: Live Website HTTP Observatory vs OWASP Code Audit */}
        <div className="px-3 sm:px-4 py-2 border-b border-neutral-800 bg-neutral-950/90 flex items-center gap-2 shrink-0" dir="rtl">
          <button
            type="button"
            onClick={() => setScannerMode("url")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              scannerMode === "url"
                ? "bg-red-500/15 border-red-500/40 text-red-300 shadow-sm"
                : "bg-neutral-900/70 border-neutral-800 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>فحص رابط موقع</span>
          </button>

          <button
            type="button"
            onClick={() => setScannerMode("code")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              scannerMode === "code"
                ? "bg-red-500/15 border-red-500/40 text-red-300 shadow-sm"
                : "bg-neutral-900/70 border-neutral-800 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>فحص كود برمجي (OWASP)</span>
          </button>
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

        {/* Live Website Observatory Mode (Unified Report: Observatory + TLS + DNS + VirusTotal 93 Engines) */}
        {scannerMode === "url" ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-neutral-950" dir="rtl">
            <div className="max-w-[1600px] mx-auto w-full space-y-6">
            {/* Search & Scan Form */}
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-red-400 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-bold text-neutral-100">
                    مرصد أمان المواقع المباشر
                  </h3>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleScanUrl();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  dir="ltr"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-red-500/50 focus:outline-none text-xs sm:text-sm font-mono text-neutral-100"
                />
                <button
                  type="submit"
                  disabled={isScanningUrl}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  {isScanningUrl ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري الفحص...</span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-4 h-4" />
                      <span>فحص الموقع الآن</span>
                    </>
                  )}
                </button>
              </form>

              {urlScanError && (
                <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{urlScanError}</span>
                </div>
              )}
            </div>

            {/* Empty State */}
            {!urlScanResult && !isScanningUrl && !urlScanError && (
              <div className="fgom-light-dashed-empty rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/20 p-6 sm:p-10 text-center space-y-2">
                <Globe className="w-9 h-9 text-neutral-500 mx-auto" />
                <p className="text-sm font-bold text-neutral-200">
                  أدخل رابط الموقع لبدء الفحص الأمني
                </p>
              </div>
            )}

            {/* Scan Results — Cleanly Separated Sections */}
            {urlScanResult && (
              <div className="space-y-6">
                {/* SECTION 1: Overview & Website Identity (Side-by-Side) */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-400">
                    <span className="w-1.5 h-4 rounded-full bg-red-500" />
                    <span>نظرة عامة وهوية الموقع</span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Summary Grade Card */}
                    <div className="lg:col-span-4 bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-center gap-4">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${
                            urlScanResult.score >= 85
                              ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                              : urlScanResult.score >= 60
                              ? "bg-yellow-500/15 border-yellow-500/50 text-yellow-300"
                              : "bg-red-500/15 border-red-500/50 text-red-300"
                          }`}
                        >
                          <span className="text-3xl font-black font-mono leading-none">
                            {urlScanResult.grade}
                          </span>
                          <span className="text-[11px] font-mono mt-1 opacity-90">
                            {urlScanResult.score}/100
                          </span>
                        </div>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <a
                            href={urlScanResult.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-bold font-mono text-neutral-100 hover:text-red-300 flex items-center gap-1.5 truncate"
                            dir="ltr"
                          >
                            <span className="truncate">{urlScanResult.url}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                            <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 font-mono">
                              HTTP {urlScanResult.statusCode}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 font-mono">
                              <Clock className="w-3 h-3" />
                              {urlScanResult.elapsedMs}ms
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-800/80 text-center">
                        <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/20 py-2">
                          <div className="text-sm font-black font-mono text-emerald-400">{urlScanResult.passedCount}</div>
                          <div className="text-[10px] text-emerald-300/80">إيجابيات</div>
                        </div>
                        <div className="rounded-xl bg-yellow-950/20 border border-yellow-500/20 py-2">
                          <div className="text-sm font-black font-mono text-yellow-400">{urlScanResult.warnCount}</div>
                          <div className="text-[10px] text-yellow-300/80">تحذيرات</div>
                        </div>
                        <div className="rounded-xl bg-red-950/25 border border-red-500/25 py-2">
                          <div className="text-sm font-black font-mono text-red-400">{urlScanResult.failedCount}</div>
                          <div className="text-[10px] text-red-300/80">أخطاء</div>
                        </div>
                      </div>
                    </div>

                    {/* Website Identity & Preview Card */}
                    {urlScanResult.siteProfile && (
                      <div className="lg:col-span-8 bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row gap-4 items-stretch">
                        {urlScanResult.siteProfile.previewImage && (
                          <div className="w-full md:w-56 h-40 md:h-auto rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 shrink-0">
                            <img
                              src={urlScanResult.siteProfile.previewImage}
                              alt={urlScanResult.siteProfile.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {urlScanResult.siteProfile.favicon && (
                                <img
                                  src={urlScanResult.siteProfile.favicon}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                  }}
                                  className="w-8 h-8 rounded-lg bg-neutral-950 border border-neutral-800 p-1 shrink-0 object-contain"
                                />
                              )}
                              <div className="min-w-0">
                                <h4 className="text-sm sm:text-base font-bold text-neutral-100 truncate">
                                  {urlScanResult.siteProfile.title}
                                </h4>
                                <p className="text-[11px] font-mono text-neutral-400 truncate" dir="ltr">
                                  {urlScanResult.host}
                                </p>
                              </div>
                            </div>

                            {urlScanResult.siteProfile.description && (
                              <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2">
                                {urlScanResult.siteProfile.description}
                              </p>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                            <div className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800">
                              <div className="text-[10px] text-neutral-500">حجم الصفحة</div>
                              <div className="font-mono text-neutral-200">{urlScanResult.siteProfile.pageSizeKb} KB</div>
                            </div>
                            <div className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800">
                              <div className="text-[10px] text-neutral-500">لغة الموقع</div>
                              <div className="font-mono text-neutral-200 truncate">{urlScanResult.siteProfile.lang}</div>
                            </div>
                            <div className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800">
                              <div className="text-[10px] text-neutral-500">الخادم</div>
                              <div className="font-mono text-neutral-200 truncate" dir="ltr">
                                {urlScanResult.siteProfile.serverName}
                              </div>
                            </div>
                            <div className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800">
                              <div className="text-[10px] text-neutral-500">عنوان IP</div>
                              <div className="font-mono text-neutral-200 truncate" dir="ltr">
                                {urlScanResult.dns?.ipv4?.[0] || "—"}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* SECTION 2: Detailed Security Checks & Technical Reports */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-400">
                    <span className="w-1.5 h-4 rounded-full bg-emerald-500" />
                    <span>التفاصيل الفنية والفحوصات الأمنية</span>
                  </div>
                  <div className="bg-neutral-900/35 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
                {/* Sub-Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 pb-2.5">
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("checks")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "checks"
                        ? "bg-red-500/15 border-red-500/40 text-red-300"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    فحوصات الأمان ({urlScanResult.checks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("positives")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "positives"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-emerald-300"
                    }`}
                  >
                    الإيجابيات ({urlScanResult.passedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("negatives")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "negatives"
                        ? "bg-red-500/20 border-red-500/50 text-red-200"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-red-300"
                    }`}
                  >
                    السلبيات التي تحتاج إصلاح ({urlScanResult.failedCount + urlScanResult.warnCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("tls")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "tls"
                        ? "bg-red-500/15 border-red-500/40 text-red-300"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    شهادة SSL/TLS {urlScanResult.tls?.grade ? `(${urlScanResult.tls.grade})` : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("webcheck")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "webcheck"
                        ? "bg-red-500/15 border-red-500/40 text-red-300"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    DNS والتقنيات
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlResultTab("virustotal")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urlResultTab === "virustotal"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-emerald-300"
                    }`}
                  >
                    فحص الفيروسات VirusTotal {vtResult ? `(${vtResult.malicious}/${vtResult.totalEngines})` : vtLoading ? "(جاري...)" : ""}
                  </button>
                </div>

                {/* Sub-Tab: VirusTotal Detailed 93-Engine Report + In-Memory File Scanner */}
                {urlResultTab === "virustotal" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-neutral-950/70 p-4">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-sm font-black text-white">
                            {vtLoading
                              ? "جاري فحص الموقع عبر +90 محرك VirusTotal..."
                              : vtResult
                              ? vtResult.verdict === "clean"
                                ? `نظيف وآمن (${vtResult.malicious} / ${vtResult.totalEngines} محرك)`
                                : vtResult.verdict === "suspicious"
                                ? `تحذير: ${vtResult.suspicious} محرك مشبوه`
                                : `خطير: ${vtResult.malicious} محرك اكتشف تهديداً!`
                              : "فحص الفيروسات والملفات عبر VirusTotal"}
                          </div>
                          {vtResult?.target && (
                            <div className="text-xs text-neutral-400 font-mono truncate max-w-md" dir="ltr">{vtResult.target}</div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-bold text-emerald-200 cursor-pointer transition-colors">
                          <input
                            type="file"
                            className="hidden"
                            disabled={vtLoading}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              if (file.size > 8 * 1024 * 1024) {
                                setVtError("حجم الملف أكبر من 8 ميجابايت.");
                                return;
                              }
                              setVtLoading(true);
                              setVtError("");
                              try {
                                const fileBase64 = await new Promise<string>((resolve, reject) => {
                                  const reader = new FileReader();
                                  reader.onload = () => resolve(String(reader.result || ""));
                                  reader.onerror = reject;
                                  reader.readAsDataURL(file);
                                });
                                const r = await fetch("/api/security/virustotal", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ mode: "file", fileName: file.name, fileBase64 }),
                                });
                                const d = await r.json().catch(() => ({}));
                                if (!r.ok) throw new Error(d?.error || "تعذّر فحص الملف");
                                setVtResult(d);
                              } catch (err: any) {
                                setVtError(err?.message || "حدث خطأ أثناء فحص الملف");
                              } finally {
                                setVtLoading(false);
                              }
                            }}
                          />
                          <span>رفع ملف للفحص (حتى 8MB)</span>
                        </label>
                      </div>
                    </div>

                    {vtError && (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">{vtError}</div>
                    )}

                    {vtResult && (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                          <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-3">
                            <div className="text-xl font-black text-red-400">{vtResult.malicious}</div>
                            <div className="text-[11px] text-neutral-400">ضار (Malicious)</div>
                          </div>
                          <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3">
                            <div className="text-xl font-black text-amber-300">{vtResult.suspicious}</div>
                            <div className="text-[11px] text-neutral-400">مشبوه (Suspicious)</div>
                          </div>
                          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
                            <div className="text-xl font-black text-emerald-400">{vtResult.harmless}</div>
                            <div className="text-[11px] text-neutral-400">نظيف (Clean)</div>
                          </div>
                          <div className="rounded-xl bg-neutral-800/70 border border-neutral-700 p-3">
                            <div className="text-xl font-black text-neutral-200">{vtResult.totalEngines}</div>
                            <div className="text-[11px] text-neutral-400">إجمالي المحركات</div>
                          </div>
                        </div>

                        {Array.isArray(vtResult.engines) && vtResult.engines.length > 0 && (
                          <div className="rounded-2xl border border-neutral-800 bg-neutral-950/70 overflow-hidden">
                            <div className="px-4 py-2.5 border-b border-neutral-800 text-xs font-bold text-neutral-300 flex items-center justify-between">
                              <span>تفاصيل نتائج المحركات الأمنية ({vtResult.engines.length})</span>
                              <span className="text-[11px] text-neutral-500">مرتّبة حسب الأهمية</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3" dir="ltr">
                              {vtResult.engines.map((eng: any) => (
                                <div
                                  key={eng.name}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-neutral-900/80 border border-neutral-800/90 text-xs"
                                >
                                  <span className="font-semibold text-neutral-200 truncate">{eng.name}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                                      eng.category === "malicious"
                                        ? "bg-red-500/20 text-red-300 border border-red-500/40"
                                        : eng.category === "suspicious"
                                        ? "bg-amber-500/20 text-amber-200 border border-amber-500/40"
                                        : eng.category === "harmless"
                                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                        : "bg-neutral-800 text-neutral-400"
                                    }`}
                                  >
                                    {eng.result}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Tab 1 / Positives / Negatives: Filtered Checks List */}
                {(urlResultTab === "checks" || urlResultTab === "positives" || urlResultTab === "negatives") && (() => {
                  const filteredChecks =
                    urlResultTab === "positives"
                      ? urlScanResult.checks.filter((c) => c.status === "pass")
                      : urlResultTab === "negatives"
                      ? urlScanResult.checks
                          .filter((c) => c.status !== "pass")
                          .sort((a, b) => (a.status === "fail" && b.status !== "fail" ? -1 : a.status !== "fail" && b.status === "fail" ? 1 : 0))
                      : urlScanResult.checks;

                  if (filteredChecks.length === 0) {
                    return (
                      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/30 p-8 text-center text-xs text-neutral-400">
                        {urlResultTab === "negatives"
                          ? "ممتاز! لا توجد سلبيات أو نقاط تحتاج إلى إصلاح."
                          : "لا توجد نتائج ناجحة للعرض حالياً."}
                      </div>
                    );
                  }

                  return (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredChecks.map((check) => (
                    <div
                      key={check.id}
                      className={`p-3.5 rounded-2xl border space-y-2 ${
                        check.status === "pass"
                          ? "bg-emerald-950/15 border-emerald-500/25"
                          : check.status === "warn"
                          ? "bg-yellow-950/15 border-yellow-500/25"
                          : "bg-red-950/20 border-red-500/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {check.status === "pass" ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : check.status === "warn" ? (
                            <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                          )}
                          <h4 className="text-xs font-bold text-neutral-100 truncate">
                            {check.title}
                          </h4>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                            check.scoreDelta > 0
                              ? "bg-emerald-500/20 text-emerald-300"
                              : check.scoreDelta === 0
                              ? "bg-neutral-800 text-neutral-300"
                              : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {check.scoreDelta > 0 ? `+${check.scoreDelta}` : check.scoreDelta}
                        </span>
                      </div>

                      <div className="bg-black/40 border border-neutral-800/80 rounded-lg px-3 py-2 space-y-1 text-right" dir="rtl">
                        <div className="text-[10px] font-mono text-neutral-500" dir="ltr">
                          {check.header}
                        </div>
                        <div className="text-[11px] text-neutral-200 break-words leading-relaxed" dir="auto">
                          {check.value}
                        </div>
                      </div>

                      <p className="text-xs text-neutral-300 leading-relaxed text-right" dir="rtl">
                        {check.description}
                      </p>

                      {check.status !== "pass" && (
                        <div className="text-[11px] text-amber-300/95 bg-amber-950/20 border border-amber-500/20 rounded-lg px-3 py-2 leading-relaxed text-right" dir="rtl">
                          <span className="font-bold">التوصية: </span>
                          <bdi>{check.recommendation}</bdi>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                  );
                })()}

                {/* Tab 2: SSLyze-Grade TLS/SSL Deep Inspection */}
                {urlResultTab === "tls" && urlScanResult.tls && (
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
                      <div className="flex items-center gap-2">
                        <Lock className="w-4 h-4 text-emerald-400" />
                        <h4 className="text-xs sm:text-sm font-bold text-neutral-100">
                          تقرير شهادة SSL/TLS والتشفير
                        </h4>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                        urlScanResult.tls.authorized ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-red-500/15 text-red-300 border border-red-500/30"
                      }`}>
                        {urlScanResult.tls.authorized ? "شهادة موثوقة" : "شهادة غير موثوقة"} ({urlScanResult.tls.grade})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                        <div className="text-[10px] text-neutral-500">بروتوكول التشفير</div>
                        <div className="font-mono font-bold text-emerald-300">{urlScanResult.tls.protocol}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                        <div className="text-[10px] text-neutral-500">خوارزمية التشفير (Cipher Suite)</div>
                        <div className="font-mono text-neutral-200 break-all" dir="ltr">{urlScanResult.tls.cipherName}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                        <div className="text-[10px] text-neutral-500">الجهة المُصدرة (Issuer)</div>
                        <div className="font-mono text-neutral-200" dir="ltr">{urlScanResult.tls.issuer || "—"}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                        <div className="text-[10px] text-neutral-500">النطاق الرئيسي (Subject CN)</div>
                        <div className="font-mono text-neutral-200" dir="ltr">{urlScanResult.tls.subjectCN || "—"}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                        <div className="text-[10px] text-neutral-500">تاريخ الانتهاء</div>
                        <div className="font-mono text-neutral-200" dir="ltr">{urlScanResult.tls.validTo || "—"}</div>
                      </div>
                    </div>

                    {urlScanResult.tls.sans.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-neutral-300">النطاقات المشمولة في الشهادة (SANs):</div>
                        <div className="flex flex-wrap gap-1.5" dir="ltr">
                          {urlScanResult.tls.sans.map((san) => (
                            <span key={san} className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-[10px] font-mono text-neutral-300">
                              {san}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {urlScanResult.tls.fingerprint256 && (
                      <div className="p-2.5 rounded-xl bg-black/50 border border-neutral-800 text-[10px] font-mono text-neutral-400 break-all" dir="ltr">
                        <span className="text-neutral-500">SHA-256 Fingerprint: </span>
                        <span className="text-neutral-200">{urlScanResult.tls.fingerprint256}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Web-Check DNS, Tech Stack, Redirects & Standards */}
                {urlResultTab === "webcheck" && urlScanResult.dns && urlScanResult.webCheck && (
                  <div className="space-y-3">
                    {/* Technologies & Standards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
                        <h4 className="text-xs font-bold text-neutral-100">التقنيات والبنية المكتشفة (Tech Stack)</h4>
                        {urlScanResult.webCheck.technologies.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {urlScanResult.webCheck.technologies.map((t) => (
                              <span key={t} className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-200">
                                {t}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-500">لم يتم الكشف عن بصمات تقنية مكشوفة في الترويسات أو HTML.</p>
                        )}
                      </div>

                      <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-2">
                        <h4 className="text-xs font-bold text-neutral-100">ملفات الأمان والمعايير القياسية</h4>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                            <span className="font-mono text-neutral-300" dir="ltr">/.well-known/security.txt</span>
                            <span className={urlScanResult.webCheck.securityTxt.exists ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                              {urlScanResult.webCheck.securityTxt.exists ? "موجود ✅" : "غير موجود"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                            <span className="font-mono text-neutral-300" dir="ltr">/robots.txt</span>
                            <span className={urlScanResult.webCheck.robotsTxt.exists ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                              {urlScanResult.webCheck.robotsTxt.exists ? "موجود ✅" : "غير موجود"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                            <span className="font-mono text-neutral-300" dir="ltr">/sitemap.xml</span>
                            <span className={urlScanResult.webCheck.sitemapXml.exists ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                              {urlScanResult.webCheck.sitemapXml.exists ? "موجود ✅" : "غير موجود"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* DNS & Email Security */}
                    <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-3">
                      <h4 className="text-xs font-bold text-neutral-100">سجلات DNS وأمان البريد (SPF / DMARC / CAA)</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="text-[10px] text-neutral-500">عناوين IPv4</div>
                          <div className="font-mono text-neutral-200 break-all" dir="ltr">
                            {urlScanResult.dns.ipv4.length > 0 ? urlScanResult.dns.ipv4.join(", ") : "—"}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="text-[10px] text-neutral-500">خوادم الأسماء (NS)</div>
                          <div className="font-mono text-neutral-200 break-all" dir="ltr">
                            {urlScanResult.dns.ns.length > 0 ? urlScanResult.dns.ns.join(", ") : "—"}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="text-[10px] text-neutral-500">سجل CAA للشهادات</div>
                          <div className="font-mono text-neutral-200 break-all" dir="ltr">
                            {urlScanResult.dns.caa.length > 0 ? urlScanResult.dns.caa.join(", ") : "غير محدد"}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                        <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-300">سجل SPF</span>
                            <span className={urlScanResult.dns.hasSpf ? "text-emerald-400" : "text-yellow-400"}>
                              {urlScanResult.dns.hasSpf ? "مفعّل ✅" : "غير موجود ⚠️"}
                            </span>
                          </div>
                          {urlScanResult.dns.spfRecord && (
                            <div className="font-mono text-[10px] text-neutral-400 break-all" dir="ltr">
                              {urlScanResult.dns.spfRecord}
                            </div>
                          )}
                        </div>
                        <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-300">سجل DMARC</span>
                            <span className={urlScanResult.dns.hasDmarc ? "text-emerald-400" : "text-yellow-400"}>
                              {urlScanResult.dns.hasDmarc ? "مفعّل ✅" : "غير موجود ⚠️"}
                            </span>
                          </div>
                          {urlScanResult.dns.dmarcRecord && (
                            <div className="font-mono text-[10px] text-neutral-400 break-all" dir="ltr">
                              {urlScanResult.dns.dmarcRecord}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Redirect Chain */}
                    {urlScanResult.webCheck.redirectChain.length > 0 && (
                      <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-2">
                        <h4 className="text-xs font-bold text-neutral-100">مسار التحويلات (Redirect Chain)</h4>
                        <div className="space-y-1.5" dir="ltr">
                          {urlScanResult.webCheck.redirectChain.map((hop, idx) => (
                            <div key={`${hop.url}-${idx}`} className="flex items-center gap-2 text-xs font-mono bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-200 text-[10px]">
                                {hop.status}
                              </span>
                              <span className="text-neutral-300 truncate">{hop.url}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                  </div>
                </section>
              </div>
            )}
            </div>
          </div>
        ) : (
        /* Workspace Grid (OWASP Code Audit) */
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

              <div className="flex items-center gap-2 shrink-0">
                {autoPatchedNotice && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>تم تأمين الكود وتعديله تلقائياً</span>
                  </span>
                )}
                {code.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCode("");
                      setPreviousCode(null);
                      setAutoPatchedNotice(false);
                      setAuditResult(null);
                      setErrorMessage("");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-red-950/40 border border-neutral-800 hover:border-red-500/30 text-[11px] text-neutral-400 hover:text-red-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    مسح
                  </button>
                )}
              </div>
            </div>

            {/* VS Code / Monaco Security Code Editor */}
            <div className="flex-1 p-2.5 min-h-0 relative" dir="ltr">
              {highlightedLine && (
                <div className="absolute top-4 right-5 z-20 px-2.5 py-1 rounded-lg bg-red-600/95 text-white text-[11px] font-bold shadow-lg" dir="rtl">
                  تم الانتقال للسطر: {highlightedLine}
                </div>
              )}
              <div className="w-full h-full rounded-xl overflow-hidden border border-neutral-800 bg-[#090b10]">
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center gap-2 text-xs text-neutral-400">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                      <span>جاري تحميل محرر VS Code (Monaco)...</span>
                    </div>
                  }
                >
                  <MonacoEditor
                    height="100%"
                    theme="vs-dark"
                    language={mapToMonacoLanguage(detectedLang.label)}
                    value={code}
                    onChange={(val) => setCode(val ?? "")}
                    onMount={(editor, monaco) => {
                      monacoEditorRef.current = editor;
                      monacoApiRef.current = monaco;
                    }}
                    options={{
                      minimap: { enabled: false },
                      fontSize: 13,
                      lineNumbers: "on",
                      glyphMargin: true,
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      wordWrap: "on",
                      padding: { top: 10, bottom: 10 },
                    }}
                  />
                </Suspense>
              </div>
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
                <button
                  type="button"
                  onClick={() => setActiveTab("diff")}
                  className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === "diff"
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  <span>مقارنة الإصلاح (Diff)</span>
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

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCode(auditResult.fixedCode);
                          setActiveTab("findings");
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-xs font-bold text-teal-200 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>اعتماد الكود الجديد بالمحرر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(auditResult.fixedCode);
                          setCopiedFixed(true);
                          setTimeout(() => setCopiedFixed(false), 2000);
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 transition-colors cursor-pointer"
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
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>تطبيق في مشروعي</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex-1 min-h-[300px] bg-[#06070a] border border-neutral-800 rounded-xl p-3 sm:p-4 overflow-auto font-mono text-[12px] sm:text-[13px] text-left"
                    dir="ltr"
                    style={{
                      direction: "ltr",
                      textAlign: "left",
                      unicodeBidi: "isolate",
                      fontVariantLigatures: "none",
                    }}
                  >
                    <div className="min-w-max">
                      {auditResult.fixedCode.split("\n").map((line, idx) => (
                        <div key={idx} className="flex items-start hover:bg-white/[0.04] rounded px-1 leading-6">
                          <span className="select-none w-8 sm:w-10 pr-2.5 mr-2.5 text-right text-neutral-600 text-[11px] border-r border-white/[0.06] shrink-0">
                            {idx + 1}
                          </span>
                          <span className="whitespace-pre text-left text-emerald-300">
                            {line || " "}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {auditResult && activeTab === "diff" && (
                <div className="h-full flex flex-col">
                  <div className="flex-1 min-h-[380px] rounded-xl overflow-hidden border border-neutral-800 bg-[#06070a]" dir="ltr">
                    <Suspense
                      fallback={
                        <div className="w-full h-full flex items-center justify-center gap-2 text-xs text-neutral-400">
                          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                          <span>Loading Diff Viewer...</span>
                        </div>
                      }
                    >
                      <MonacoDiffEditor
                        height="100%"
                        theme="vs-dark"
                        language={mapToMonacoLanguage(detectedLang.label)}
                        original={previousCode || code}
                        modified={auditResult.fixedCode}
                        options={{
                          readOnly: true,
                          minimap: { enabled: false },
                          fontSize: 13,
                          renderSideBySide: true,
                          automaticLayout: true,
                        }}
                      />
                    </Suspense>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
