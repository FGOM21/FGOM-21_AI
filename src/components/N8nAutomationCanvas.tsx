import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  FolderGit2,
  GitBranch,
  KeyRound,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  AlertTriangle,
  Eye,
  FileCode,
  Layers,
} from "lucide-react";
import { loadSettings } from "../utils/storage";

export type NodeId = "github-repo" | "github-pull" | "ai-agent" | "security-gate" | "github-push";
export type NodeStatus = "idle" | "running" | "success" | "error";

interface GitHubRepoItem {
  fullName: string;
  defaultBranch?: string;
  private?: boolean;
  description?: string;
}

interface GeneratedFile {
  name: string;
  language: string;
  description: string;
  content: string;
}

interface N8nAutomationCanvasProps {
  taskPrompt: string;
  setTaskPrompt: (v: string) => void;
  techStack: string;
  repoUrl: string;
  setRepoUrl: (v: string) => void;
  repoBranch: string;
  setRepoBranch: (v: string) => void;
  githubToken: string;
  setGithubToken: (v: string) => void;
  onWorkflowComplete?: (result: {
    title: string;
    summary: string;
    files: GeneratedFile[];
    steps: Array<{ id: number; title: string; status: "completed"; details: string }>;
    runInstructions: string;
  }) => void;
}

interface WorkflowNodeMeta {
  id: NodeId;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  x: number;
  y: number;
}

const NODES: WorkflowNodeMeta[] = [
  {
    id: "github-repo",
    title: "مستودع GitHub",
    subtitle: "Trigger & Repo Config",
    badge: "GitHub",
    accent: "from-neutral-700 to-neutral-800 border-neutral-600/60 text-white",
    icon: FolderGit2,
    x: 40,
    y: 95,
  },
  {
    id: "github-pull",
    title: "سحب وتحليل الملفات",
    subtitle: "Import Repo Tree",
    badge: "Fetch",
    accent: "from-sky-500/20 to-blue-600/20 border-sky-500/45 text-sky-300",
    icon: GitBranch,
    x: 280,
    y: 95,
  },
  {
    id: "ai-agent",
    title: "الوكيل الذاتي FGOM21",
    subtitle: "Autonomous AI Build",
    badge: "AI Agent",
    accent: "from-teal-500/20 to-emerald-600/20 border-teal-500/50 text-teal-300",
    icon: Bot,
    x: 520,
    y: 95,
  },
  {
    id: "security-gate",
    title: "بوابة الأمان OWASP",
    subtitle: "Security & Quality Gate",
    badge: "Verify",
    accent: "from-amber-500/20 to-orange-600/20 border-amber-500/45 text-amber-300",
    icon: ShieldCheck,
    x: 760,
    y: 95,
  },
  {
    id: "github-push",
    title: "دفع ونشر للمستودع",
    subtitle: "Commit & Push",
    badge: "Deploy",
    accent: "from-emerald-500/20 to-green-600/20 border-emerald-500/50 text-emerald-300",
    icon: UploadCloud,
    x: 1000,
    y: 95,
  },
];

const NODE_WIDTH = 190;
const NODE_HEIGHT = 104;

export const N8nAutomationCanvas: React.FC<N8nAutomationCanvasProps> = ({
  taskPrompt,
  setTaskPrompt,
  techStack,
  repoUrl,
  setRepoUrl,
  repoBranch,
  setRepoBranch,
  githubToken,
  setGithubToken,
  onWorkflowComplete,
}) => {
  const [selectedNode, setSelectedNode] = useState<NodeId>("github-repo");
  const [nodeStatus, setNodeStatus] = useState<Record<NodeId, NodeStatus>>({
    "github-repo": "idle",
    "github-pull": "idle",
    "ai-agent": "idle",
    "security-gate": "idle",
    "github-push": "idle",
  });
  const [nodeLogs, setNodeLogs] = useState<Record<NodeId, string>>({
    "github-repo": "بانتظار تحديد المستودع...",
    "github-pull": "جاهز لسحب ملفات المستودع",
    "ai-agent": "جاهز لتنفيذ المهمة البرمجية",
    "security-gate": "جاهز للتحقق من الأمان والجودة",
    "github-push": "جاهز للدفع إلى GitHub",
  });

  const [isExecuting, setIsExecuting] = useState(false);
  const [enablePushNode, setEnablePushNode] = useState(false);
  const [userRepos, setUserRepos] = useState<GitHubRepoItem[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [reposError, setReposError] = useState("");
  const [importedFilesCount, setImportedFilesCount] = useState<number | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);

  const setStatus = (id: NodeId, status: NodeStatus, log: string) => {
    setNodeStatus((prev) => ({ ...prev, [id]: status }));
    setNodeLogs((prev) => ({ ...prev, [id]: log }));
  };

  const handleLoadUserRepos = async () => {
    const token = githubToken.trim();
    if (!token) {
      setReposError("أدخل GitHub Token (PAT) أولاً لجلب قائمة مستودعاتك.");
      return;
    }
    setIsLoadingRepos(true);
    setReposError("");
    try {
      try {
        localStorage.setItem("fgom21_github_studio_token", token);
      } catch {}
      const res = await fetch("/api/github/studio/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReposError(data?.error || "تعذر جلب المستودعات من GitHub.");
        return;
      }
      const list: GitHubRepoItem[] = Array.isArray(data.repos) ? data.repos : [];
      setUserRepos(list);
      if (list.length > 0 && !repoUrl.trim()) {
        setRepoUrl(list[0].fullName);
        if (list[0].defaultBranch) setRepoBranch(list[0].defaultBranch);
      }
    } catch (err: any) {
      setReposError(err?.message || "خطأ في الاتصال بـ GitHub.");
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const handleExecuteWorkflow = async () => {
    if (isExecuting) return;
    if (!repoUrl.trim()) {
      setSelectedNode("github-repo");
      setStatus("github-repo", "error", "يرجى تحديد رابط المستودع أو owner/repo أولاً.");
      return;
    }
    if (!taskPrompt.trim()) {
      setSelectedNode("ai-agent");
      setStatus("ai-agent", "error", "يرجى كتابة المهمة البرمجية للوكيل.");
      return;
    }

    setIsExecuting(true);
    setGeneratedFiles([]);
    setImportedFilesCount(null);
    setNodeStatus({
      "github-repo": "running",
      "github-pull": "idle",
      "ai-agent": "idle",
      "security-gate": "idle",
      "github-push": "idle",
    });

    try {
      // Node 1: GitHub Repo Validation
      setSelectedNode("github-repo");
      await new Promise((r) => setTimeout(r, 250));
      setStatus("github-repo", "success", `تم التحقق: ${repoUrl.trim()} (${repoBranch || "main"})`);

      // Node 2: Pull Repo Files
      setSelectedNode("github-pull");
      setStatus("github-pull", "running", "جاري سحب شجرة الملفات من GitHub...");
      const pullRes = await fetch("/api/github/import-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl: repoUrl.trim(),
          branch: repoBranch.trim() || undefined,
          token: githubToken.trim() || undefined,
        }),
      });
      const pullData = await pullRes.json();
      if (!pullRes.ok) {
        setStatus("github-pull", "error", pullData?.error || "فشل سحب المستودع");
        setIsExecuting(false);
        return;
      }

      const pulledFiles: Array<{ path: string; content?: string }> = Array.isArray(pullData.files)
        ? pullData.files
        : [];
      setImportedFilesCount(pulledFiles.length);
      const repoSummary = pulledFiles
        .slice(0, 14)
        .map((f) => `- ${f.path}`)
        .join("\n");
      setStatus(
        "github-pull",
        "success",
        `تم سحب ${pulledFiles.length} ملف من ${pullData.repo?.fullName || repoUrl}`
      );

      // Node 3: Autonomous AI Agent
      setSelectedNode("ai-agent");
      setStatus("ai-agent", "running", "الوكيل الذاتي يحلل المستودع ويبني التعديلات...");
      const settings = loadSettings();
      const userGeminiKey = (settings.apiKeys?.gemini || "").trim();
      const enrichedTask = `${taskPrompt}\n\nسياق مستودع GitHub (${pullData.repo?.fullName || repoUrl}):\n${repoSummary}`;

      const agentRes = await fetch("/api/agent/plan/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: enrichedTask, techStack, apiKey: userGeminiKey }),
      });

      if (!agentRes.ok || !agentRes.body) {
        const errJson = await agentRes.json().catch(() => ({}));
        setStatus("ai-agent", "error", errJson?.error || "تعذر تشغيل الوكيل الذاتي");
        setIsExecuting(false);
        return;
      }

      const reader = agentRes.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let currentEvent = "message";
      let finalResult: {
        title: string;
        summary: string;
        files: GeneratedFile[];
        steps: Array<{ id: number; title: string; status: "completed"; details: string }>;
        runInstructions: string;
      } | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (line.startsWith("event:")) {
            currentEvent = line.replace("event:", "").trim();
          } else if (line.startsWith("data:")) {
            const dataStr = line.replace("data:", "").trim();
            if (!dataStr) continue;
            try {
              const payload = JSON.parse(dataStr);
              if (currentEvent === "file" && payload?.name) {
                setStatus("ai-agent", "running", `توليد: ${payload.name}`);
              } else if (currentEvent === "done" && payload?.result) {
                finalResult = payload.result;
              } else if (currentEvent === "error") {
                throw new Error(payload?.error || "خطأ في الوكيل");
              }
            } catch (e: any) {
              if (currentEvent === "error") throw e;
            }
          }
        }
      }

      if (!finalResult || !Array.isArray(finalResult.files) || finalResult.files.length === 0) {
        setStatus("ai-agent", "error", "لم يتم توليد ملفات من الوكيل");
        setIsExecuting(false);
        return;
      }

      setGeneratedFiles(finalResult.files);
      setStatus("ai-agent", "success", `تم توليد ${finalResult.files.length} ملفات بنجاح`);

      // Node 4: Security & Quality Gate
      setSelectedNode("security-gate");
      setStatus("security-gate", "running", "فحص الملفات الناتجة ضد الأسرار المكشوفة...");
      await new Promise((r) => setTimeout(r, 350));
      const hasSecretLeak = finalResult.files.some((f) =>
        /(AIzaSy|sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,})/.test(f.content)
      );
      if (hasSecretLeak) {
        setStatus("security-gate", "error", "تحذير: تم رصد مفتاح سري محتمل في المخرجات!");
        setIsExecuting(false);
        return;
      }
      setStatus("security-gate", "success", `تم اجتياز فحص الأمان (${finalResult.files.length} ملفات سليمة)`);

      // Node 5: GitHub Push (if enabled + token available)
      setSelectedNode("github-push");
      if (enablePushNode && githubToken.trim()) {
        setStatus("github-push", "running", `جاري رفع التعديلات إلى ${repoUrl.trim()}...`);
        const pushRes = await fetch("/api/github/push-repo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: githubToken.trim(),
            repoUrl: repoUrl.trim(),
            branch: repoBranch.trim() || "main",
            commitMessage: `feat(fgom21-n8n): ${finalResult.title || "Automated workflow build"}`,
            files: finalResult.files.map((f) => ({ path: f.name, content: f.content })),
            createIfMissing: true,
          }),
        });
        const pushData = await pushRes.json();
        if (!pushRes.ok) {
          setStatus("github-push", "error", pushData?.error || "فشل الرفع إلى GitHub");
        } else {
          setStatus("github-push", "success", `تم الدفع إلى ${repoUrl.trim()} (${repoBranch || "main"})`);
        }
      } else {
        setStatus(
          "github-push",
          "success",
          enablePushNode
            ? "تخطي الدفع (أدخل Token لتفعيل الرفع التلقائي)"
            : "جاهز للنشر اليدوي أو التبديل لمنشئ الوكيل"
        );
      }

      if (onWorkflowComplete) {
        onWorkflowComplete(finalResult);
      }
    } catch (err: any) {
      setStatus("ai-agent", "error", err?.message || "حدث خطأ أثناء تنفيذ مسار الأتمتة.");
    } finally {
      setIsExecuting(false);
    }
  };

  const renderStatusDot = (status: NodeStatus) => {
    if (status === "running") return <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />;
    if (status === "success") return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
    if (status === "error") return <AlertTriangle className="w-3.5 h-3.5 text-red-400" />;
    return <span className="w-2 h-2 rounded-full bg-neutral-600" />;
  };

  const selectedMeta = NODES.find((n) => n.id === selectedNode) || NODES[0];

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#08090c] overflow-hidden" dir="rtl">
      {/* n8n Top Execution Bar */}
      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#0d0f14] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مسار أتمتة GitHub (n8n Style)</span>
          </span>
          {importedFilesCount !== null && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300">
              {importedFilesCount} ملف مجلوب
            </span>
          )}
          {generatedFiles.length > 0 && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
              {generatedFiles.length} ملف مولّد
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-neutral-300 bg-white/[0.04] border border-white/[0.08] px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enablePushNode}
              onChange={(e) => setEnablePushNode(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>رفع تلقائي للمستودع</span>
          </label>

          <button
            type="button"
            disabled={isExecuting}
            onClick={handleExecuteWorkflow}
            className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-emerald-950/50 cursor-pointer transition-all"
          >
            {isExecuting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>جاري تنفيذ الأتمتة...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Execute Workflow</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split: n8n Dotted Canvas + Node Inspector */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Dotted Canvas */}
        <div
          className="lg:col-span-8 relative overflow-auto p-4 sm:p-6 min-h-[300px]"
          dir="ltr"
          style={{
            backgroundColor: "#090a0f",
            backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div className="relative min-w-[1230px] h-[300px]">
            {/* Curved Bezier Connectors */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1230 300">
              {NODES.slice(0, -1).map((node, i) => {
                const next = NODES[i + 1];
                const x1 = node.x + NODE_WIDTH;
                const y1 = node.y + NODE_HEIGHT / 2;
                const x2 = next.x;
                const y2 = next.y + NODE_HEIGHT / 2;
                const cx = (x1 + x2) / 2;
                const active = nodeStatus[node.id] === "success" || nodeStatus[next.id] === "running";
                const running = nodeStatus[next.id] === "running";
                return (
                  <g key={`${node.id}-${next.id}`}>
                    <path
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={active ? "#10b981" : "#2e323d"}
                      strokeWidth={active ? 2.5 : 2}
                      strokeDasharray={running ? "6 6" : undefined}
                      className={running ? "animate-pulse" : ""}
                    />
                    <circle cx={x1} cy={y1} r={4} fill={active ? "#10b981" : "#52525b"} />
                    <circle cx={x2} cy={y2} r={4} fill={active ? "#10b981" : "#52525b"} />
                  </g>
                );
              })}
            </svg>

            {/* Workflow Nodes */}
            {NODES.map((node) => {
              const Icon = node.icon;
              const status = nodeStatus[node.id];
              const isSelected = selectedNode === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNode(node.id)}
                  style={{ left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT }}
                  className={`absolute text-right rounded-2xl border bg-[#11131a]/95 backdrop-blur-md p-3 flex flex-col justify-between transition-all cursor-pointer shadow-xl ${
                    isSelected
                      ? "ring-2 ring-teal-400/70 border-teal-400/60 -translate-y-0.5"
                      : status === "success"
                      ? "border-emerald-500/45"
                      : status === "error"
                      ? "border-red-500/50"
                      : "border-white/[0.1] hover:border-white/[0.25]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full" dir="rtl">
                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${node.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-neutral-300">
                        {node.badge}
                      </span>
                      {renderStatusDot(status)}
                    </div>
                  </div>

                  <div dir="rtl" className="w-full">
                    <div className="text-xs font-bold text-neutral-100 truncate">{node.title}</div>
                    <div className="text-[10px] text-neutral-400 truncate mt-0.5">{nodeLogs[node.id]}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Side Node Inspector */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-white/[0.08] bg-[#0b0c10] p-4 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              <div>
                <h3 className="text-xs font-bold text-white">{selectedMeta.title}</h3>
                <p className="text-[10px] text-neutral-400 font-mono">{selectedMeta.subtitle}</p>
              </div>
            </div>
            {renderStatusDot(nodeStatus[selectedNode])}
          </div>

          {/* Node 1 & 2 & 5: GitHub Repo Settings + User Repos Picker */}
          {(selectedNode === "github-repo" || selectedNode === "github-pull" || selectedNode === "github-push") && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-neutral-300 block">
                  رابط المستودع (GitHub Repo)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-white/[0.08] text-xs font-mono text-neutral-100 focus:outline-none focus:border-teal-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-neutral-300 block">الفرع (Branch)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={repoBranch}
                    onChange={(e) => setRepoBranch(e.target.value)}
                    placeholder="main"
                    className="w-full px-3 py-1.5 rounded-xl bg-neutral-900 border border-white/[0.08] text-xs font-mono text-neutral-100 focus:outline-none focus:border-teal-500/50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-neutral-300 flex items-center gap-1">
                    <KeyRound className="w-3 h-3 text-teal-400" />
                    <span>GitHub Token</span>
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="ghp_..."
                    className="w-full px-3 py-1.5 rounded-xl bg-neutral-900 border border-white/[0.08] text-xs font-mono text-neutral-100 focus:outline-none focus:border-teal-500/50"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isLoadingRepos}
                onClick={handleLoadUserRepos}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-bold text-neutral-200 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {isLoadingRepos ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FolderGit2 className="w-3.5 h-3.5 text-teal-400" />}
                <span>جلب مستودعات حسابي في GitHub</span>
              </button>

              {reposError && (
                <div className="text-[11px] text-red-300 bg-red-950/30 border border-red-500/30 rounded-xl p-2.5">
                  {reposError}
                </div>
              )}

              {userRepos.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  <div className="text-[10px] font-bold text-neutral-400">اختر مستودعاً ({userRepos.length}):</div>
                  {userRepos.map((r) => (
                    <button
                      key={r.fullName}
                      type="button"
                      onClick={() => {
                        setRepoUrl(r.fullName);
                        if (r.defaultBranch) setRepoBranch(r.defaultBranch);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-xl border text-xs font-mono transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        repoUrl === r.fullName
                          ? "bg-teal-500/15 border-teal-500/45 text-teal-200"
                          : "bg-neutral-900/70 border-white/[0.06] text-neutral-300 hover:border-white/[0.18]"
                      }`}
                      dir="ltr"
                    >
                      <span className="truncate">{r.fullName}</span>
                      <span className="text-[10px] text-neutral-500 shrink-0">{r.defaultBranch || "main"}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Node 3: AI Agent Prompt */}
          {selectedNode === "ai-agent" && (
            <div className="space-y-3">
              <label className="text-[11px] font-bold text-neutral-300 block">
                مهمة الوكيل على المستودع
              </label>
              <textarea
                rows={5}
                value={taskPrompt}
                onChange={(e) => setTaskPrompt(e.target.value)}
                placeholder="صف التعديلات أو الميزة التي تريد من الوكيل تنفيذها على المستودع..."
                className="w-full p-3 rounded-xl bg-neutral-900 border border-white/[0.08] text-xs text-neutral-100 leading-relaxed focus:outline-none focus:border-teal-500/50 resize-none"
              />
              {generatedFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                    <FileCode className="w-3.5 h-3.5" />
                    <span>الملفات الناتجة ({generatedFiles.length}):</span>
                  </div>
                  <div className="space-y-1">
                    {generatedFiles.map((f) => (
                      <div key={f.name} dir="ltr" className="text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-white/[0.06] text-neutral-300 truncate">
                        {f.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Node 4: Security Gate */}
          {selectedNode === "security-gate" && (
            <div className="space-y-2 text-xs text-neutral-300 bg-neutral-900/70 border border-white/[0.07] rounded-xl p-3">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>فحص الأمان التلقائي</span>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                تتحقق هذه العقدة تلقائياً من خلو الملفات الناتجة من مفاتيح API المسربة قبل السماح بدفعها إلى GitHub.
              </p>
              <div className="text-[11px] font-mono text-neutral-200 pt-1">
                الحالة: {nodeLogs["security-gate"]}
              </div>
            </div>
          )}

          {generatedFiles.length > 0 && onWorkflowComplete && (
            <button
              type="button"
              onClick={() =>
                onWorkflowComplete({
                  title: `أتمتة ${repoUrl}`,
                  summary: `تم تنفيذ مسار أتمتة n8n على ${repoUrl} وتوليد ${generatedFiles.length} ملفات.`,
                  files: generatedFiles,
                  steps: [
                    { id: 1, title: "سحب المستودع", status: "completed", details: repoUrl },
                    { id: 2, title: "تنفيذ الوكيل الذاتي", status: "completed", details: `${generatedFiles.length} ملفات` },
                    { id: 3, title: "التحقق الأمني", status: "completed", details: "اجتياز الفحص" },
                  ],
                  runInstructions: "يمكنك معاينة الملفات أو تشغيلها مباشرة.",
                })
              }
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>عرض وتشغيل النتائج في المحرر</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
