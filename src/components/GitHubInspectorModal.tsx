import React, { useMemo, useState } from "react";
import {
  X,
  GitBranch,
  Star,
  GitFork,
  AlertCircle,
  FileText,
  FolderTree,
  ExternalLink,
  Search,
  Sparkles,
  Shield,
  BookOpen,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  Code2,
  Package,
  Network,
  Download,
  GitCommitHorizontal,
  Folder,
  FileCode,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Repo3DGraph } from "./Repo3DGraph";

interface GitHubInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartRepoChat: (repoInfo: any, prompt: string) => void;
}

interface RepoTreeItem {
  path: string;
  type: "blob" | "tree";
  size: number;
}

interface RepoCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
}

interface RepoData {
  name: string;
  fullName: string;
  owner: string;
  avatarUrl?: string;
  description: string;
  stars: number;
  forks: number;
  openIssues: number;
  defaultBranch: string;
  language: string;
  license: string;
  htmlUrl: string;
  updatedAt: string;
  readme: string;
  files: Array<{ name: string; path: string; type: string; size: number }>;
  tree?: RepoTreeItem[];
  commits?: RepoCommit[];
}

function normalizeReadmeMarkdown(
  raw: string,
  owner: string,
  repo: string,
  branch: string
): string {
  const resolveUrl = (src: string) => {
    const clean = src.trim();
    if (/^(https?:|data:|blob:)/i.test(clean)) return clean;
    const rel = clean.replace(/^\.?\//, "");
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch || "main"}/${rel}`;
  };

  let out = raw;
  // Convert HTML <img ... src="..." ...> tags to Markdown images
  out = out.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, (full, src) => {
    const altMatch = full.match(/\balt=["']([^"']*)["']/i);
    const alt = altMatch ? altMatch[1] : "image";
    return `\n\n![${alt}](${resolveUrl(src)})\n\n`;
  });
  // Resolve relative Markdown image paths ![alt](path)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, url) => {
    return `![${alt}](${resolveUrl(url)})`;
  });
  // Strip raw wrapper HTML tags (<div ...>, </div>, <p ...>, </p>, <br>)
  out = out
    .replace(/<\/?(?:div|p|span|center|picture|source)\b[^>]*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export const GitHubInspectorModal: React.FC<GitHubInspectorModalProps> = ({
  isOpen,
  onClose,
  onStartRepoChat,
}) => {
  const [repoInput, setRepoInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [repoData, setRepoData] = useState<RepoData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"readme" | "files" | "digest" | "flow">("readme");
  const [copiedUrl, setCopiedUrl] = useState(false);

  // File Explorer & Viewer state
  const [fileSearch, setFileSearch] = useState("");
  const [selectedFilePath, setSelectedFilePath] = useState<string>("");
  const [selectedFileContent, setSelectedFileContent] = useState<string>("");
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [copiedFile, setCopiedFile] = useState(false);

  // Repomix / Gitingest Digest state
  const [digestData, setDigestData] = useState<{
    filesIncluded: number;
    charCount: number;
    estimatedTokens: number;
    digest: string;
  } | null>(null);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [digestError, setDigestError] = useState("");
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [mapEngine, setMapEngine] = useState<"3d" | "flow">("3d");

  const flowGraph = useMemo<{ nodes: Node[]; edges: Edge[] }>(() => {
    if (!repoData) return { nodes: [], edges: [] };
    const treeBlobs = (repoData.tree || []).filter((t) => t.type === "blob");
    const allPaths = treeBlobs.length > 0 ? treeBlobs.map((t) => t.path) : repoData.files.map((f) => f.path);

    const classifyFile = (p: string): "frontend" | "backend" | "core" | "security" => {
      const l = p.toLowerCase();
      if (/(security|audit|auth|shield|observatory|owasp|helmet|arcjet|\.env|dockerfile|package\.json)/.test(l)) {
        return "security";
      }
      if (/(server|api|route|controller|backend|main\.py|app\.py|index\.js)/.test(l) && !/src\/components/.test(l)) {
        return "backend";
      }
      if (/(src\/components|components\/|pages\/|views\/|app\.tsx|\.tsx$|\.jsx$|\.vue$|\.html$)/.test(l)) {
        return "frontend";
      }
      return "core";
    };

    const buckets: Record<"frontend" | "backend" | "core" | "security", string[]> = {
      frontend: [],
      backend: [],
      core: [],
      security: [],
    };

    for (const p of allPaths) {
      if (/\.(png|jpg|jpeg|gif|svg|ico|woff2?|lock)$/i.test(p) || p.includes("node_modules")) continue;
      const cat = classifyFile(p);
      if (buckets[cat].length < 6) buckets[cat].push(p);
    }

    const formatTitle = (fp: string) => {
      const base = (fp.split("/").pop() || fp).replace(/\.[^.]+$/, "");
      return base
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    };

    const nodes: Node[] = [
      {
        id: "dev-user",
        position: { x: 460, y: 10 },
        data: {
          label: (
            <div className="text-center">
              <div className="text-xs font-extrabold text-white">Developer / User</div>
              <div className="text-[10px] text-indigo-200/80 font-mono">{repoData.name}</div>
            </div>
          ),
        },
        style: {
          background: "linear-gradient(145deg, #312e81 0%, #1e1b4b 100%)",
          border: "1.5px solid #818cf8",
          borderRadius: 999,
          padding: "10px 22px",
          boxShadow: "0 10px 24px rgba(99, 102, 241, 0.35)",
        },
      },
    ];
    const edges: Edge[] = [];

    const groupsMeta: Array<{
      key: "frontend" | "backend" | "core" | "security";
      title: string;
      x: number;
      y: number;
      bg: string;
      border: string;
      titleColor: string;
      cardBorder: string;
      edgeLabel: string;
    }> = [
      {
        key: "frontend",
        title: "FRONTEND & UI WORKSPACE",
        x: 40,
        y: 120,
        bg: "rgba(59, 130, 246, 0.08)",
        border: "rgba(96, 165, 250, 0.4)",
        titleColor: "#93c5fd",
        cardBorder: "#3b82f6",
        edgeLabel: "renders UI",
      },
      {
        key: "security",
        title: "SECURITY & CONFIGURATION",
        x: 560,
        y: 120,
        bg: "rgba(16, 185, 129, 0.08)",
        border: "rgba(52, 211, 153, 0.4)",
        titleColor: "#6ee7b7",
        cardBorder: "#10b981",
        edgeLabel: "secures & configures",
      },
      {
        key: "backend",
        title: "BACKEND SERVER & API",
        x: 40,
        y: 430,
        bg: "rgba(139, 92, 246, 0.09)",
        border: "rgba(167, 139, 250, 0.4)",
        titleColor: "#c4b5fd",
        cardBorder: "#8b5cf6",
        edgeLabel: "handles API",
      },
      {
        key: "core",
        title: "CORE MODULES & SERVICES",
        x: 560,
        y: 430,
        bg: "rgba(245, 158, 11, 0.08)",
        border: "rgba(251, 191, 36, 0.4)",
        titleColor: "#fcd34d",
        cardBorder: "#f59e0b",
        edgeLabel: "uses utilities",
      },
    ];

    for (const g of groupsMeta) {
      const items = buckets[g.key];
      const groupId = `grp-${g.key}`;
      const rows = Math.max(1, Math.ceil(items.length / 2));
      const groupHeight = 70 + rows * 74;
      const groupWidth = 470;

      nodes.push({
        id: groupId,
        position: { x: g.x, y: g.y },
        data: {
          label: (
            <div className="w-full text-left text-[10px] font-extrabold tracking-wider uppercase" style={{ color: g.titleColor }}>
              {g.title}
            </div>
          ),
        },
        style: {
          width: groupWidth,
          height: groupHeight,
          background: g.bg,
          border: `1.5px solid ${g.border}`,
          borderRadius: 18,
          padding: 12,
          backdropFilter: "blur(6px)",
        },
      });

      items.forEach((fp, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cardId = `card-${g.key}-${idx}`;
        const fileName = fp.split("/").pop() || fp;

        nodes.push({
          id: cardId,
          parentId: groupId,
          extent: "parent",
          position: { x: 18 + col * 222, y: 42 + row * 70 },
          data: {
            label: (
              <div className="text-left space-y-0.5">
                <div className="text-[11px] font-bold text-neutral-100 truncate max-w-[180px]">
                  {formatTitle(fp)}
                </div>
                <div className="text-[10px] font-mono text-neutral-400 truncate max-w-[180px]">
                  {fileName}
                </div>
              </div>
            ),
            filePath: fp,
          },
          style: {
            width: 204,
            background: "linear-gradient(145deg, #161b26 0%, #0d111a 100%)",
            border: `1px solid ${g.cardBorder}`,
            borderRadius: 12,
            padding: "8px 12px",
            boxShadow: "0 8px 18px rgba(0,0,0,0.45)",
            cursor: "pointer",
          },
        });
      });

      edges.push({
        id: `e-dev-${groupId}`,
        source: g.key === "frontend" || g.key === "security" ? "dev-user" : "grp-frontend",
        target: groupId,
        type: "smoothstep",
        label: g.edgeLabel,
        animated: g.key === "backend",
        markerEnd: { type: MarkerType.ArrowClosed, color: g.cardBorder },
        style: { stroke: g.cardBorder, strokeWidth: 1.8 },
        labelStyle: { fill: "#cbd5e1", fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: "#0b0f19", fillOpacity: 0.9 },
      });
    }

    nodes.push({
      id: "ext-services",
      position: { x: 430, y: 745 },
      data: {
        label: (
          <div className="text-center">
            <div className="text-xs font-bold text-neutral-100">External AI & Platform APIs</div>
            <div className="text-[10px] text-neutral-400 font-mono">GitHub • AI Providers • Services</div>
          </div>
        ),
      },
      style: {
        background: "linear-gradient(145deg, #1e293b 0%, #0f172a 100%)",
        border: "1.5px dashed #64748b",
        borderRadius: 14,
        padding: "10px 20px",
      },
    });

    edges.push({
      id: "e-backend-ext",
      source: "grp-backend",
      target: "ext-services",
      type: "smoothstep",
      label: "calls external APIs",
      markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
      style: { stroke: "#64748b", strokeWidth: 1.5, strokeDasharray: "5 5" },
      labelStyle: { fill: "#94a3b8", fontSize: 10 },
      labelBgStyle: { fill: "#0b0f19", fillOpacity: 0.9 },
    });

    return { nodes, edges };
  }, [repoData]);

  if (!isOpen) return null;

  const handleInspect = async (targetRepo?: string) => {
    const query = (targetRepo || repoInput).trim();
    if (!query) return;

    setIsLoading(true);
    setErrorMessage("");
    setSelectedFilePath("");
    setSelectedFileContent("");
    setDigestData(null);
    setDigestError("");
    try {
      const res = await fetch("/api/github/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: query }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `خطأ في الاتصال (${res.status})`);
      }

      setRepoData(data.repo);
      setActiveTab("readme");
    } catch (err: any) {
      setErrorMessage(err.message || "تعذر جلب بيانات المستودع من GitHub.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenFile = async (filePath: string) => {
    if (!repoData) return;
    setSelectedFilePath(filePath);
    setIsLoadingFile(true);
    setSelectedFileContent("");
    try {
      const res = await fetch("/api/github/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: repoData.owner,
          repo: repoData.name,
          path: filePath,
          branch: repoData.defaultBranch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر قراءة الملف");
      setSelectedFileContent(data.content || "");
    } catch (err: any) {
      setSelectedFileContent(`// تعذر قراءة الملف: ${err.message || "خطأ غير معروف"}`);
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleGenerateDigest = async () => {
    if (!repoData) return;
    setIsGeneratingDigest(true);
    setDigestError("");
    try {
      const res = await fetch("/api/github/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: repoData.owner,
          repo: repoData.name,
          branch: repoData.defaultBranch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر توليد حزمة المستودع.");
      setDigestData(data);
    } catch (err: any) {
      setDigestError(err.message || "حدث خطأ أثناء توليد حزمة المستودع.");
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const handleSendPromptToChat = (actionType: "general" | "security" | "readme" | "architecture") => {
    if (!repoData) return;

    let prompt = "";
    if (actionType === "security") {
      prompt = `أريد فحصاً أمنياً شاملاً لمستودع (${repoData.fullName}) على GitHub.\nملفات المستودع:\n${repoData.files.map((f) => f.name).join(", ")}\nيرجى فحص المخاطر الأمنية وتحديثات الحزم.`;
    } else if (actionType === "readme") {
      prompt = `قم بتوليد وتحسين ملف README.md احترافي باللغة العربية والإنجليزية لمستودع (${repoData.fullName})، مع إضافة الشارات والتعليمات.`;
    } else if (actionType === "architecture") {
      prompt = `قم بتحليل معماري لهيكل المشروع (${repoData.fullName}) واقتراح أفضل الممارسات البرمجية لتطويره.`;
    } else {
      prompt = `لدي مستودع (${repoData.fullName}) على GitHub بلغة (${repoData.language})، وأرغب في مناقشته وتطويره معك.`;
    }

    onStartRepoChat(repoData, prompt);
    onClose();
  };

  const treeFiles = (repoData?.tree || []).filter(
    (t) =>
      t.type === "blob" &&
      (!fileSearch.trim() || t.path.toLowerCase().includes(fileSearch.trim().toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950 flex flex-col overflow-hidden">
      <div className="bg-neutral-950 flex flex-col overflow-hidden w-full h-full">
        {/* Modal Header */}
        <div className="h-14 border-b border-neutral-800 px-4 flex items-center justify-between bg-neutral-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                <span>مستكشف ومحلل مستودعات GitHub</span>
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:bg-red-500/15 hover:border-red-500/40 hover:text-red-300 text-neutral-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar & Presets */}
        <div className="p-3 border-b border-neutral-800/80 bg-neutral-900/30 space-y-2 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleInspect();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute right-3.5 top-3 text-neutral-500" />
              <input
                type="text"
                dir={repoInput ? "ltr" : "rtl"}
                placeholder="أدخل رابط مستودع GitHub أو owner/repo..."
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-xl pr-10 pl-4 py-2 text-xs sm:text-sm text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-blue-500/60 font-mono placeholder:font-sans"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !repoInput.trim()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">جاري الفحص...</span>
                </>
              ) : (
                <>
                  <GitBranch className="w-4 h-4" />
                  <span>فحص المستودع</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!repoData && !isLoading && !errorMessage && (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center text-neutral-500 space-y-3 p-6">
              <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400">
                <GitBranch className="w-6 h-6 opacity-60" />
              </div>
              <h3 className="text-sm font-bold text-neutral-300">أدخل رابط أي مستودع على GitHub</h3>
              <p className="text-xs max-w-md text-neutral-500">
                يقوم النظام بسحب شجرة الملفات الكاملة، قراءة الأكواد، توليد حزمة Repomix / Gitingest للذكاء الاصطناعي، ورسم الخريطة التفاعلية عبر xyflow.
              </p>
            </div>
          )}

          {repoData && (
            <div className="space-y-4 h-full flex flex-col">
              {/* Repo Summary Card */}
              <div className="p-4 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-3 shrink-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {repoData.avatarUrl && (
                      <img
                        src={repoData.avatarUrl}
                        alt={repoData.owner}
                        className="w-10 h-10 rounded-xl border border-neutral-700"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white font-mono" dir="ltr">
                          {repoData.fullName}
                        </h3>
                        <a
                          href={repoData.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-neutral-400 hover:text-blue-400 transition-colors"
                          title="فتح في GitHub"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                      <p className="text-xs text-neutral-400 mt-0.5">{repoData.description}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(repoData.htmlUrl);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2000);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs text-neutral-300 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>نسخ الرابط</span>
                  </button>
                </div>

                {/* Stats Row */}
                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-neutral-800/80 text-xs text-neutral-300">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-yellow-400" />
                    <span>{repoData.stars.toLocaleString()} نجمة</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <GitFork className="w-3.5 h-3.5 text-neutral-400" />
                    <span>{repoData.forks.toLocaleString()} تفرع</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{repoData.openIssues} قضايا مفتوحة</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    <span className="font-mono">{repoData.language}</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 font-mono">
                    الفرع الأساسي: {repoData.defaultBranch}
                  </div>
                </div>
              </div>

              {/* AI Quick Actions Bar */}
              <div className="p-3 rounded-xl bg-gradient-to-r from-blue-950/40 via-neutral-900 to-emerald-950/40 border border-blue-500/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>إجراءات الذكاء الاصطناعي الذكية على المستودع:</span>
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendPromptToChat("architecture")}
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-xs text-neutral-200 font-medium transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                    <span>تحليل المعمارية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendPromptToChat("security")}
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-xs text-red-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-red-400" />
                    <span>فحص أمان المستودع</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendPromptToChat("readme")}
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-xs text-emerald-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    <span>توليد README احترافي</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendPromptToChat("general")}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>مناقشة وتطوير</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 pb-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("readme")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === "readme"
                      ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>نظرة عامة و README</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("files")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === "files"
                      ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <FolderTree className="w-3.5 h-3.5" />
                  <span>مستعرض الملفات والكود ({repoData.tree?.length || repoData.files.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("digest");
                    if (!digestData && !isGeneratingDigest) {
                      void handleGenerateDigest();
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === "digest"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>حزمة الذكاء الاصطناعي (Repomix)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("flow")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === "flow"
                      ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <Network className="w-3.5 h-3.5" />
                  <span>الخريطة ثلاثية الأبعاد (3D)</span>
                </button>
              </div>

              {/* Tab 1: README + Recent Commits */}
              {activeTab === "readme" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 p-5 sm:p-6 rounded-xl bg-neutral-900/40 border border-neutral-800/80 text-neutral-300 leading-relaxed space-y-4 overflow-x-hidden" dir="auto">
                    {repoData.readme ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          h1: ({ children }) => (
                            <h1 className="text-xl sm:text-2xl font-extrabold text-white border-b border-neutral-800 pb-2.5 mt-4 mb-3">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="text-base sm:text-lg font-bold text-blue-300 border-b border-neutral-800/70 pb-2 mt-6 mb-3">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="text-sm sm:text-base font-bold text-emerald-300 mt-5 mb-2">
                              {children}
                            </h3>
                          ),
                          p: ({ children }) => (
                            <p className="text-xs sm:text-sm text-neutral-300 leading-7 my-2.5">
                              {children}
                            </p>
                          ),
                          ul: ({ children }) => (
                            <ul className="list-disc list-inside space-y-1.5 my-3 text-xs sm:text-sm text-neutral-300">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="list-decimal list-inside space-y-1.5 my-3 text-xs sm:text-sm text-neutral-300">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                          hr: () => <hr className="border-neutral-800 my-5" />,
                          blockquote: ({ children }) => (
                            <blockquote className="border-r-4 border-blue-500/60 bg-blue-950/20 px-4 py-2.5 rounded-lg my-3 text-xs sm:text-sm text-neutral-200">
                              {children}
                            </blockquote>
                          ),
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
                            >
                              {children}
                            </a>
                          ),
                          img: ({ src, alt }) => (
                            <img
                              src={src}
                              alt={alt || "Repository image"}
                              loading="lazy"
                              className="max-w-full h-auto rounded-xl border border-neutral-800 shadow-lg my-4 bg-neutral-950"
                            />
                          ),
                          pre: ({ children }) => (
                            <pre
                              dir="ltr"
                              className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 overflow-x-auto text-xs font-mono text-emerald-200 my-3"
                            >
                              {children}
                            </pre>
                          ),
                          code: ({ children, className }) => {
                            const isBlock = Boolean(className);
                            return isBlock ? (
                              <code className={className}>{children}</code>
                            ) : (
                              <code
                                dir="ltr"
                                className="px-1.5 py-0.5 rounded bg-neutral-800 text-sky-300 font-mono text-[11px]"
                              >
                                {children}
                              </code>
                            );
                          },
                        }}
                      >
                        {normalizeReadmeMarkdown(
                          repoData.readme,
                          repoData.owner,
                          repoData.name,
                          repoData.defaultBranch
                        )}
                      </ReactMarkdown>
                    ) : (
                      <div className="text-center text-neutral-500 py-8 text-xs">
                        لا يوجد ملف README.md في هذا المستودع.
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-4 p-4 rounded-xl bg-neutral-900/40 border border-neutral-800/80 space-y-3 h-fit">
                    <div className="flex items-center gap-2 text-xs font-bold text-neutral-200 pb-2 border-b border-neutral-800">
                      <GitCommitHorizontal className="w-4 h-4 text-blue-400" />
                      <span>أحدث التعديلات (Commits)</span>
                    </div>
                    {repoData.commits && repoData.commits.length > 0 ? (
                      <div className="space-y-2.5">
                        {repoData.commits.map((c) => (
                          <div key={c.sha} className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800/80 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono text-blue-400">{c.sha}</span>
                              <span className="text-neutral-500 truncate">{c.author}</span>
                            </div>
                            <p className="text-xs text-neutral-300 line-clamp-2" dir="ltr">
                              {c.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500">لا توجد بيانات commits متاحة.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 2: Recursive File Explorer & Code Viewer */}
              {activeTab === "files" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[420px] flex-1">
                  <div className="lg:col-span-4 rounded-xl bg-neutral-900/50 border border-neutral-800 flex flex-col overflow-hidden max-h-[60vh]">
                    <div className="p-2.5 border-b border-neutral-800">
                      <input
                        type="text"
                        dir="ltr"
                        value={fileSearch}
                        onChange={(e) => setFileSearch(e.target.value)}
                        placeholder="بحث عن ملف..."
                        className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-200 focus:outline-none focus:border-blue-500/50"
                      />
                    </div>
                    <div className="flex-1 overflow-y-auto divide-y divide-neutral-800/50">
                      {treeFiles.length > 0 ? (
                        treeFiles.map((file) => (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => handleOpenFile(file.path)}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs font-mono transition-colors cursor-pointer ${
                              selectedFilePath === file.path
                                ? "bg-blue-500/15 text-blue-300"
                                : "text-neutral-300 hover:bg-neutral-800/60"
                            }`}
                            dir="ltr"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <FileCode className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                              <span className="truncate">{file.path}</span>
                            </span>
                            <span className="text-[10px] text-neutral-500 shrink-0">
                              {(file.size / 1024).toFixed(1)} KB
                            </span>
                          </button>
                        ))
                      ) : (
                        repoData.files.map((file) => (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => {
                              if (file.type !== "dir") handleOpenFile(file.path);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center justify-between text-xs font-mono text-neutral-300 hover:bg-neutral-800/60 cursor-pointer"
                            dir="ltr"
                          >
                            <span className="flex items-center gap-2 truncate">
                              {file.type === "dir" ? (
                                <Folder className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                              )}
                              <span>{file.path}</span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-8 rounded-xl bg-[#090a0e] border border-neutral-800 flex flex-col overflow-hidden max-h-[60vh]">
                    <div className="px-3.5 py-2.5 border-b border-neutral-800 bg-neutral-900/50 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0" dir="ltr">
                        <Code2 className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="text-xs font-mono text-neutral-200 truncate">
                          {selectedFilePath || "اختر أي ملف من القائمة لعرض محتواه"}
                        </span>
                      </div>

                      {selectedFilePath && selectedFileContent && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(selectedFileContent);
                              setCopiedFile(true);
                              setTimeout(() => setCopiedFile(false), 1800);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] text-neutral-200 flex items-center gap-1 cursor-pointer"
                          >
                            {copiedFile ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            <span>نسخ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onStartRepoChat(
                                repoData,
                                `راجع وحلّل الملف (${selectedFilePath}) من مستودع ${repoData.fullName} واقترح تحسينات عليه:\n\n\`\`\`\n${selectedFileContent.slice(0, 12000)}\n\`\`\``
                              );
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>تحليل بالذكاء</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 overflow-auto p-4 font-mono text-xs text-neutral-200 leading-relaxed" dir="ltr">
                      {isLoadingFile ? (
                        <div className="flex items-center gap-2 text-neutral-400">
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>جاري جلب محتوى الملف...</span>
                        </div>
                      ) : selectedFileContent ? (
                        <pre className="whitespace-pre-wrap break-words">{selectedFileContent}</pre>
                      ) : (
                        <div className="text-neutral-500 text-center py-12" dir="rtl">
                          اضغط على أي ملف في الشجرة لعرض الكود الخاص به هنا.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Repomix / Gitingest Digest */}
              {activeTab === "digest" && (
                <div className="rounded-xl bg-neutral-900/40 border border-neutral-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                        <Package className="w-4 h-4" />
                        <span>حزمة المستودع الموحدة للذكاء الاصطناعي (Repomix / Gitingest)</span>
                      </h4>
                      <p className="text-[11px] text-neutral-400">
                        تجميع شجرة المشروع وأهم ملفات الكود في نص واحد جاهز للتحليل أو التصدير.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isGeneratingDigest}
                        onClick={handleGenerateDigest}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingDigest ? "animate-spin" : ""}`} />
                        <span>{isGeneratingDigest ? "جاري التوليد..." : "إعادة توليد الحزمة"}</span>
                      </button>

                      {digestData && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(digestData.digest);
                              setCopiedDigest(true);
                              setTimeout(() => setCopiedDigest(false), 2000);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-200 flex items-center gap-1 cursor-pointer"
                          >
                            {copiedDigest ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>نسخ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob([digestData.digest], { type: "text/markdown;charset=utf-8" });
                              const u = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = u;
                              a.download = `${repoData.name}-repomix-digest.md`;
                              a.click();
                              URL.revokeObjectURL(u);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            <span>تنزيل .md</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onStartRepoChat(
                                repoData,
                                `إليك حزمة الكود الكاملة لمستودع (${repoData.fullName}) بصيغة Repomix/Gitingest، قم بتحليلها واقتراح خطة تطوير احترافية:\n\n${digestData.digest.slice(0, 18000)}`
                              );
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>إرسال للذكاء</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {digestError && (
                    <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300">
                      {digestError}
                    </div>
                  )}

                  {digestData && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-3 text-[11px] font-mono text-neutral-300 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2">
                        <span>الملفات المجمّعة: {digestData.filesIncluded}</span>
                        <span>•</span>
                        <span>الأحرف: {digestData.charCount.toLocaleString()}</span>
                        <span>•</span>
                        <span>التوكنز التقريبية: ~{digestData.estimatedTokens.toLocaleString()}</span>
                      </div>
                      <pre
                        dir="ltr"
                        className="max-h-[45vh] overflow-auto p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] font-mono text-neutral-300 whitespace-pre-wrap"
                      >
                        {digestData.digest}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: True 3D WebGL Graph & xyflow Architecture Map */}
              {activeTab === "flow" && (
                <div className="space-y-2.5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <span className="text-xs text-neutral-400">
                      اسحب للتدوير 360° في الفضاء ثلاثي الأبعاد، واضغط على أي ملف لفتح الكود مباشرة.
                    </span>
                    <div className="flex items-center gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                      <button
                        type="button"
                        onClick={() => setMapEngine("3d")}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          mapEngine === "3d"
                            ? "bg-purple-500/25 text-purple-200 border border-purple-500/40"
                            : "text-neutral-400 hover:text-neutral-200"
                        }`}
                      >
                        مشهد 3D حقيقي
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapEngine("flow")}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          mapEngine === "flow"
                            ? "bg-blue-500/25 text-blue-200 border border-blue-500/40"
                            : "text-neutral-400 hover:text-neutral-200"
                        }`}
                      >
                        مخطط الطبقات
                      </button>
                    </div>
                  </div>

                  {mapEngine === "3d" ? (
                    <Repo3DGraph
                      repoName={repoData.fullName}
                      owner={repoData.owner}
                      repo={repoData.name}
                      branch={repoData.defaultBranch}
                      files={repoData.files}
                      tree={repoData.tree}
                      onSelectFile={(fp) => {
                        setActiveTab("files");
                        void handleOpenFile(fp);
                      }}
                    />
                  ) : (
                    <div
                      className="rounded-2xl border border-neutral-800 bg-[#07090f] overflow-hidden h-[65vh] min-h-[460px] relative"
                      dir="ltr"
                    >
                      <ReactFlow
                        nodes={flowGraph.nodes}
                        edges={flowGraph.edges}
                        fitView
                        fitViewOptions={{ padding: 0.18 }}
                        onNodeClick={(_e, node) => {
                          const fp = (node.data as any)?.filePath;
                          if (typeof fp === "string" && fp) {
                            setActiveTab("files");
                            void handleOpenFile(fp);
                          }
                        }}
                        className="dark"
                      >
                        <Background color="#1e293b" gap={22} size={1.5} />
                        <Controls />
                        <MiniMap
                          nodeColor={(n) => (n.id === "repo-root" ? "#3b82f6" : n.id.startsWith("top-") ? "#10b981" : "#52525b")}
                          maskColor="rgba(9, 10, 15, 0.75)"
                          style={{ background: "#0f172a", border: "1px solid #1e293b" }}
                        />
                      </ReactFlow>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
