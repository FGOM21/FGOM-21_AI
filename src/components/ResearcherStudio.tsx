import React, { useState, useRef, useEffect } from "react";
import {
  Radar,
  Search,
  ExternalLink,
  MessageSquare,
  TrendingUp,
  Clock,
  Sparkles,
  Copy,
  Check,
  Loader2,
  Globe,
  RotateCcw,
  Download,
  Activity,
  Layers,
  Flame,
} from "lucide-react";
import { ResearcherSavedSession, ResearcherSavedSignal } from "../types";

type ResearcherSignal = ResearcherSavedSignal;
type ResearcherResult = ResearcherSavedSession;

interface ResearcherStudioProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  sessionId?: string | null;
  initialData?: ResearcherResult | null;
  onSaveSession?: (sessionId: string, title: string, data: ResearcherResult) => void;
}

const SOURCE_META: Record<
  ResearcherSignal["source"],
  { label: string; color: string; dot: string }
> = {
  reddit: { label: "Reddit", color: "text-orange-300 bg-orange-500/15 border-orange-500/30", dot: "bg-orange-400" },
  hackernews: { label: "Hacker News", color: "text-amber-300 bg-amber-500/15 border-amber-500/30", dot: "bg-amber-400" },
  github: { label: "GitHub", color: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30", dot: "bg-emerald-400" },
  github_issues: { label: "GH Issues", color: "text-teal-300 bg-teal-500/15 border-teal-500/30", dot: "bg-teal-400" },
  polymarket: { label: "Polymarket", color: "text-cyan-300 bg-cyan-500/15 border-cyan-500/30", dot: "bg-cyan-400" },
  devto: { label: "DEV.to", color: "text-indigo-300 bg-indigo-500/15 border-indigo-500/30", dot: "bg-indigo-400" },
  arxiv: { label: "arXiv", color: "text-rose-300 bg-rose-500/15 border-rose-500/30", dot: "bg-rose-400" },
  news: { label: "Global News", color: "text-sky-300 bg-sky-500/15 border-sky-500/30", dot: "bg-sky-400" },
  stackoverflow: { label: "Stack Overflow", color: "text-yellow-300 bg-yellow-500/15 border-yellow-500/30", dot: "bg-yellow-400" },
  wikipedia: { label: "Wikipedia", color: "text-neutral-200 bg-white/10 border-white/20", dot: "bg-neutral-300" },
  lobsters: { label: "Lobsters", color: "text-red-300 bg-red-500/15 border-red-500/30", dot: "bg-red-400" },
};

const QUICK_TOPICS_AR = [
  "أحدث نماذج الذكاء الاصطناعي المفتوحة",
  "Claude Code ووكلاء البرمجة",
  "رؤية السعودية 2030 والتقنية",
  "أفضل أدوات الأمن السيبراني",
  "تطورات React و Next.js",
];

const QUICK_TOPICS_EN = [
  "Open-source AI agents & LLMs",
  "Claude Code vs Cursor developer sentiment",
  "Latest cybersecurity tools & zero-days",
  "React 19 & Vite ecosystem trends",
  "AI video & image generation breakthroughs",
];

export const ResearcherStudio: React.FC<ResearcherStudioProps> = ({
  isOpen,
  language = "ar",
  sessionId,
  initialData = null,
  onSaveSession,
}) => {
  const isEn = language === "en";
  const [activeId, setActiveId] = useState<string>(() => sessionId || `research_${Date.now()}`);
  const [query, setQuery] = useState(initialData?.query || "");
  const [days, setDays] = useState<7 | 30 | 90>(
    initialData?.days === 7 || initialData?.days === 90 ? initialData.days : 30
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResearcherResult | null>(initialData);
  const [activeSource, setActiveSource] = useState<string>("all");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveId(sessionId || `research_${Date.now()}`);
    setResult(initialData);
    setQuery(initialData?.query || "");
    setError(null);
    setActiveSource("all");
  }, [sessionId]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  if (!isOpen) return null;

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q || loading) return;
    if (overrideQuery) setQuery(overrideQuery);
    setLoading(true);
    setError(null);
    setActiveSource("all");

    try {
      const resp = await fetch("/api/researcher/last30days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, days }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || (isEn ? "Research failed, please retry." : "تعذّر إتمام البحث، جرّب مرة ثانية."));
      }
      const savedData = data as ResearcherResult;
      setResult(savedData);
      if (onSaveSession) {
        const sid = activeId || `research_${Date.now()}`;
        setActiveId(sid);
        onSaveSession(sid, q.slice(0, 56), savedData);
      }
    } catch (e: any) {
      setError(e?.message || (isEn ? "Unexpected error." : "حدث خطأ غير متوقع."));
    } finally {
      setLoading(false);
    }
  };

  const handleCopySummary = () => {
    if (!result?.summary) return;
    navigator.clipboard?.writeText(result.summary).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMarkdown = () => {
    if (!result) return;
    const sourcesMd = result.signals
      .map((s, idx) => `${idx + 1}. [${s.title}](${s.url}) — **${s.meta || s.source}** (${s.scoreLabel})`)
      .join("\n");
    const md = `# FGOM21 Deep Researcher Report: ${result.query}\n\n- **Window:** Last ${result.days} days\n- **Live Signals:** ${result.totalSignals}\n\n---\n\n${result.summary}\n\n---\n\n## Verified Sources\n${sourcesMd}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FGOM21-Research-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const visibleSignals = (result?.signals || []).filter(
    (s) => activeSource === "all" || s.source === activeSource
  );
  const activePlatformsCount = result?.activeSourcesCount || Object.keys(result?.sourceCounts || {}).length;
  const momentum = result?.momentumScore || Math.min(99, Math.max(20, (result?.totalSignals || 0) * 3));
  const quickTopics = isEn ? QUICK_TOPICS_EN : QUICK_TOPICS_AR;

  return (
    <div
      className="fgom-researcher-studio relative flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#06080B] text-neutral-100"
      dir={isEn ? "ltr" : "rtl"}
    >
      {/* Bespoke 4K Luxury Emerald-Cyan Silk Intelligence Background (Dark Mode) */}
      <div className="fgom-dark-only-bg pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300">
        <img
          src="/studio/studio-bg.jpg?v=2"
          alt=""
          aria-hidden="true"
          style={{ filter: "hue-rotate(-118deg) saturate(1.15) brightness(0.95)" }}
          className="fgom-studio-bg-img absolute inset-0 w-full h-full object-cover object-center scale-105 select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/70" />
      </div>

      {/* Bespoke Daytime Porcelain-Emerald Luxury Background (Light Mode Only) */}
      <div className="fgom-light-only-bg pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300">
        <img
          src="/researcher-bg-light.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center select-none"
        />
        <div className="absolute inset-0 bg-white/30" />
      </div>

      {/* Main Scrollable Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className={`max-w-4xl mx-auto space-y-7 ${!result && !loading ? "min-h-[72vh] flex flex-col justify-center" : ""}`}>
          {/* Header / Welcome */}
          <div className={result ? "text-start space-y-3" : "text-center pb-3"}>
            <h2 className="fgom-researcher-title text-3xl sm:text-5xl font-black tracking-tight leading-[1.38] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
              {isEn ? "FGOM21 Deep Researcher" : "الباحث الذكي العميق"}
            </h2>
            <p className="fgom-researcher-subtitle mt-5 text-sm sm:text-base text-neutral-200 max-w-xl mx-auto leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              {isEn
                ? "Enter any topic to uncover live global insights, news, and verified trends in one instant brief."
                : "اكتب أي موضوع لنجمع لك أحدث الآراء والأخبار والبيانات الموثوقة في تقرير واحد فوري."}
            </p>
          </div>

          {/* Search Block: Time-Window Selector Directly Above Input Box */}
          <div className="space-y-3">
            <div className="flex items-center justify-center">
              <div className="fgom-researcher-surface inline-flex items-center gap-1 rounded-full bg-black/55 border border-white/15 p-1 backdrop-blur-md shadow-lg">
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer outline-none focus:outline-none ${
                      days === d
                        ? "fgom-days-active bg-[#00d992] text-[#04130d] shadow-sm"
                        : "fgom-days-idle text-neutral-200 hover:text-white"
                    }`}
                  >
                    {isEn ? `${d}d` : `${d} يوم`}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Full-Width Glass Search Bar */}
            <div className="fgom-researcher-surface rounded-3xl bg-black/55 border border-white/18 focus-within:border-[#00d992] p-2 backdrop-blur-xl shadow-2xl transition-colors">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch();
                }}
                className="flex items-center gap-2"
              >
                <div className="flex items-center gap-3 flex-1 px-3.5 py-2">
                  <Search className="w-4 h-4 shrink-0 text-emerald-400" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    dir="auto"
                    placeholder={
                      isEn
                        ? "Search any topic, person, startup, or tech (any language)..."
                        : "ابحث عن أي موضوع، تقنية، شخص، شركة، أو ترند عالمي بأي لغة..."
                    }
                    className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-neutral-400 outline-none border-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="fgom-research-cta inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#00d992] hover:brightness-110 text-[#04130d] font-extrabold text-xs sm:text-sm transition-all cursor-pointer active:scale-95 shrink-0 shadow-md"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Radar className="w-4 h-4" />
                  )}
                  <span>
                    {loading ? (isEn ? "Scanning..." : "جاري المسح...") : (isEn ? "Research" : "ابحث الآن")}
                  </span>
                </button>
              </form>
            </div>
          </div>

          {/* Live 11-Source Loading Radar */}
          {loading && (
            <div className="rounded-3xl bg-black/55 border border-emerald-400/25 backdrop-blur-xl p-8 flex flex-col items-center justify-center gap-4 text-center shadow-2xl">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                <Radar className="w-7 h-7 text-emerald-400 animate-spin" style={{ animationDuration: "2s" }} />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm sm:text-base font-bold text-white">
                  {isEn
                    ? `Scanning 11 live global platforms across the last ${days} days...`
                    : `جاري مسح 11 منصة عالمية حية خلال آخر ${days} يوم...`}
                </p>
                <p className="text-xs text-neutral-300">
                  Reddit · Hacker News · GitHub · Issues · Global News · Arabic News · Polymarket · arXiv · Stack Overflow · DEV.to · Wikipedia
                </p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-2xl border border-red-500/35 bg-red-950/60 backdrop-blur-md p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-200">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => runSearch()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/25 hover:bg-red-500/40 text-white text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isEn ? "Retry" : "إعادة"}
              </button>
            </div>
          )}

          {/* Results View */}
          {result && !loading && (
            <div className="space-y-5 pb-10">
              {/* 4-Card Live Intelligence KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-black/55 border border-white/12 backdrop-blur-xl p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isEn ? "Live Signals" : "الإشارات الحية"}</span>
                  </div>
                  <div className="text-2xl font-black font-mono text-white">{result.totalSignals}</div>
                </div>
                <div className="rounded-2xl bg-black/55 border border-white/12 backdrop-blur-xl p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isEn ? "Active Platforms" : "المنصات النشطة"}</span>
                  </div>
                  <div className="text-2xl font-black font-mono text-white">{activePlatformsCount}</div>
                </div>
                <div className="rounded-2xl bg-black/55 border border-white/12 backdrop-blur-xl p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isEn ? "Trend Momentum" : "مؤشر الزخم"}</span>
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-300">{momentum}/100</div>
                </div>
                <div className="rounded-2xl bg-black/55 border border-white/12 backdrop-blur-xl p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400">
                    <Clock className="w-3.5 h-3.5 text-violet-400" />
                    <span>{isEn ? "Time Window" : "النطاق الزمني"}</span>
                  </div>
                  <div className="text-2xl font-black font-mono text-white">{result.days}{isEn ? "d" : " يوم"}</div>
                </div>
              </div>

              {/* Executive AI Synthesis Card */}
              {result.summary && (
                <div className="rounded-3xl bg-black/60 border border-white/14 backdrop-blur-xl p-5 sm:p-6 space-y-4 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                      <Sparkles className="w-4 h-4" />
                      <span>{isEn ? "Executive Intelligence Brief" : "التقرير التحليلي التنفيذي"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-neutral-200 hover:text-white transition-colors cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? (isEn ? "Copied" : "تم النسخ") : (isEn ? "Copy" : "نسخ")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-semibold text-emerald-200 hover:text-white transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isEn ? "Export .MD" : "تصدير التقرير"}</span>
                      </button>
                    </div>
                  </div>

                  <div
                    dir="auto"
                    className="text-sm sm:text-[15px] text-neutral-100 leading-8 whitespace-pre-wrap font-sans"
                  >
                    {result.summary}
                  </div>
                </div>
              )}

              {/* Source Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSource("all")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border backdrop-blur-md transition-colors cursor-pointer ${
                    activeSource === "all"
                      ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-200"
                      : "bg-black/50 border-white/12 text-neutral-300 hover:text-white"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isEn ? "All Sources" : "كل المصادر"} ({result.signals.length})</span>
                </button>
                {(Object.keys(SOURCE_META) as Array<ResearcherSignal["source"]>).map((src) => {
                  const count = result.sourceCounts[src] || 0;
                  if (count === 0) return null;
                  const meta = SOURCE_META[src];
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveSource(src)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border backdrop-blur-md transition-colors cursor-pointer ${
                        activeSource === src
                          ? meta.color
                          : "bg-black/50 border-white/12 text-neutral-300 hover:text-white"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                      <span>{meta.label} ({count})</span>
                    </button>
                  );
                })}
              </div>

              {/* Ranked Live Community Signals Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleSignals.map((sig, i) => {
                  const meta = SOURCE_META[sig.source] || SOURCE_META.news;
                  return (
                    <a
                      key={`${sig.source}_${i}`}
                      href={sig.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-2xl bg-black/55 hover:bg-black/75 border border-white/12 hover:border-emerald-400/40 backdrop-blur-xl p-4 flex flex-col justify-between gap-3 transition-all"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${meta.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {sig.meta || meta.label}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-neutral-400 group-hover:text-emerald-400 transition-colors shrink-0" />
                        </div>

                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2" dir="auto">
                          {sig.title}
                        </h3>

                        {sig.snippet && (
                          <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2" dir="auto">
                            {sig.snippet}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-neutral-300 font-mono">
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                          <TrendingUp className="w-3 h-3" />
                          {sig.scoreLabel}
                        </span>
                        <div className="flex items-center gap-3">
                          {typeof sig.comments === "number" && sig.comments > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" />
                              {sig.comments}
                            </span>
                          )}
                          {sig.date && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {sig.date}
                            </span>
                          )}
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ResearcherStudio;
