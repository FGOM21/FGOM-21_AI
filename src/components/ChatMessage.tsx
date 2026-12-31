import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Copy,
  Check,
  User,
  FileCode,
  RotateCcw,
  Cpu,
  ShieldCheck,
  Image as ImageIcon,
  Maximize2,
  X,
  Download,
  Globe,
  ExternalLink,
  Loader2,
  Layers,
  Play,
  Monitor,
  Camera,
  Workflow,
  Crosshair,
  Volume2,
  VolumeX,
  Sparkles,
} from "lucide-react";
import { ChatMessage as ChatMessageType, ChatFontSize, LivePermissionRequest, LivePermissionTarget } from "../types";
import { CodeBlock } from "./CodeBlock";
import { BrandLogo } from "./BrandLogo";

interface ChatMessageProps {
  message: ChatMessageType;
  onRegenerate?: () => void;
  fontSize?: ChatFontSize;
  onRunInSandbox?: (code: string, language: string) => void;
  onAuditSecurity?: (code: string, language: string) => void;
  onPermissionAction?: (messageId: string, target: LivePermissionTarget, approved: boolean) => void;
  language?: "ar" | "en";
  onOpenImageStudio?: () => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onRegenerate,
  fontSize = "large",
  onRunInSandbox,
  onAuditSecurity,
  onPermissionAction,
  language = "ar",
  onOpenImageStudio,
}) => {
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string; sourceUrl?: string } | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [showAllVisuals, setShowAllVisuals] = useState(false);
  const [activeYouTubeId, setActiveYouTubeId] = useState<string | null>(null);
  const markImageFailed = (url: string) =>
    setFailedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  const isAssistant = message.role === "assistant";
  const isEn = language === "en";
  // Auto-detect text direction for prose so English replies align left cleanly even in Arabic UI
  const arabicChars = (message.content.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (message.content.match(/[A-Za-z]/g) || []).length;
  const contentIsLtr = isEn ? arabicChars <= latinChars * 2 : latinChars > 30 && arabicChars < 10;
  const contentDir = contentIsLtr ? "ltr" : "rtl";
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const alignClass = contentIsLtr ? "text-left" : "text-right";

  const handleToggleAudio = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = message.content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[*_#`[\]()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText.substring(0, 1200));
    utterance.lang = contentIsLtr ? "en-US" : "ar-SA";
    utterance.rate = 1.0;

    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);

    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy message:", err);
    }
  };

  const handleExportPdf = () => {
    const win = window.open("", "_blank", "width=900,height=720");
    if (!win) return;
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const formatted = esc(message.content)
      .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
      .replace(/`([^`]+)`/g, '<code class="inline">$1</code>')
      .replace(/^###\s+(.+)$/gm, "<h3>$1</h3>")
      .replace(/^##\s+(.+)$/gm, "<h2>$1</h2>")
      .replace(/^#\s+(.+)$/gm, "<h1>$1</h1>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/!\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:12px;margin:14px 0;" />')
      .replace(/\n/g, "<br/>");
    const dateStr = new Date().toLocaleString(isEn ? "en-US" : "ar-SA");
    win.document.write(`<!doctype html>
<html lang="${isEn ? "en" : "ar"}" dir="${isEn ? "ltr" : "rtl"}">
<head>
  <meta charset="utf-8" />
  <title>FGOM21 AI Report</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { margin: 18mm; }
    body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; color: #0f172a; background: #fff; line-height: 1.8; font-size: 14px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #10b981; padding-bottom: 12px; margin-bottom: 22px; }
    .brand { font-size: 20px; font-weight: 800; color: #065f46; }
    .meta { font-size: 12px; color: #64748b; }
    h1, h2, h3 { color: #0f172a; margin: 16px 0 8px; }
    pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 10px; overflow-x: auto; direction: ltr; text-align: left; font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; }
    code.inline { background: #f1f5f9; color: #0f766e; padding: 2px 6px; border-radius: 5px; font-family: monospace; font-size: 13px; }
    .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">FGOM21 AI • ${isEn ? "Official Report" : "تقرير رسمي"}</div>
    <div class="meta">${dateStr}</div>
  </div>
  <div class="content">${formatted}</div>
  <div class="footer">
    <span>Generated by FGOM21 AI (Zero-Database Privacy)</span>
    <span>https://fgom21-ai-7jgc.onrender.com</span>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
</body>
</html>`);
    win.document.close();
  };

  // Typographic scale mappings
  const proseSizeClasses =
    fontSize === "xlarge"
      ? "text-xl sm:text-2xl leading-[2.1] text-neutral-50"
      : fontSize === "large"
      ? "text-base sm:text-lg md:text-xl leading-[1.95] text-neutral-100"
      : "text-base leading-relaxed text-neutral-100";

  const inlineCodeClasses =
    fontSize === "xlarge"
      ? "text-base sm:text-lg px-2.5 py-1"
      : fontSize === "large"
      ? "text-sm sm:text-base px-2 py-0.5"
      : "text-xs sm:text-sm px-1.5 py-0.5";

  const h1Classes =
    fontSize === "xlarge"
      ? `text-2xl sm:text-3xl font-bold text-white mt-5 mb-3 ${alignClass}`
      : fontSize === "large"
      ? `text-xl sm:text-2xl font-bold text-white mt-4 mb-2.5 ${alignClass}`
      : `text-lg sm:text-xl font-bold text-white mt-4 mb-2 ${alignClass}`;

  const h2Classes =
    fontSize === "xlarge"
      ? `text-xl sm:text-2xl font-bold text-white mt-4 mb-2.5 border-b border-neutral-800 pb-1.5 ${alignClass}`
      : fontSize === "large"
      ? `text-lg sm:text-xl font-bold text-white mt-3.5 mb-2 border-b border-neutral-800 pb-1 ${alignClass}`
      : `text-base sm:text-lg font-bold text-white mt-3.5 mb-2 border-b border-neutral-800 pb-1 ${alignClass}`;

  const h3Classes =
    fontSize === "xlarge"
      ? `text-lg sm:text-xl font-semibold text-neutral-100 mt-3.5 mb-2 ${alignClass}`
      : fontSize === "large"
      ? `text-base sm:text-lg font-semibold text-neutral-100 mt-3 mb-1.5 ${alignClass}`
      : `text-sm sm:text-base font-semibold text-neutral-200 mt-3 mb-1.5 ${alignClass}`;

  const tableClasses =
    fontSize === "xlarge"
      ? "text-base sm:text-lg"
      : fontSize === "large"
      ? "text-sm sm:text-base"
      : "text-xs sm:text-sm";

  return (
    <div
      id={`message-${message.id}`}
      className="py-5 px-4 sm:px-7 transition-colors bg-transparent"
    >
      <div className="max-w-4xl mx-auto flex gap-4 sm:gap-5">
        {/* Avatar (hidden for assistant replies for a clean minimalist flow) */}
        {!isAssistant && (
          <div className="shrink-0 pt-0.5">
            <div className="w-9 h-9 rounded-xl bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-200">
              <User className="w-5 h-5" />
            </div>
          </div>
        )}

        {/* Message Content Body */}
        <div className="flex-1 min-w-0 space-y-2.5">
          {/* Header row: Author + timestamp */}
          <div className="flex items-center justify-between text-xs sm:text-sm text-neutral-400">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-white text-sm sm:text-base">
                {isAssistant ? "FGOM21 AI" : isEn ? "You" : "أنت"}
              </span>

              {false && isAssistant && message.modelUsed && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-neutral-800/90 border border-neutral-700/70 text-neutral-200 font-mono">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  {message.modelUsed}
                </span>
              )}

              {isAssistant && message.developerMode && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  {isEn ? "Developer Mode" : "وضع المطور"}
                </span>
              )}
            </div>

            <span className="text-xs text-neutral-500 font-mono">
              {new Date(message.timestamp).toLocaleTimeString(isEn ? "en-US" : "ar-SA", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          {/* Attached images & files in user message */}
          {message.files && message.files.length > 0 && (
            <div className="space-y-2.5 pt-1 pb-2">
              {/* Image Attachments Preview */}
              {message.files.some((f) => f.isImage && f.dataUrl) && (
                <div className="flex flex-wrap gap-3">
                  {message.files
                    .filter((f) => f.isImage && f.dataUrl)
                    .map((file, idx) => (
                      <div
                        key={`img-${idx}`}
                        onClick={() => setLightboxImage({ src: file.dataUrl!, name: file.name })}
                        className="group relative rounded-2xl overflow-hidden bg-neutral-900 border border-white/[0.1] hover:border-emerald-500/50 shadow-lg shadow-black/40 transition-all cursor-pointer max-w-[260px] sm:max-w-[320px]"
                      >
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          className="w-full max-h-60 object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-white/15 text-xs font-medium text-white backdrop-blur-sm">
                            <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                            {isEn ? "Zoom image" : "تكبير الصورة"}
                          </span>
                        </div>
                        <div className="px-3 py-2 bg-neutral-950/90 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 text-neutral-200 truncate font-medium">
                            <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{file.name}</span>
                          </span>
                          <span className="text-neutral-500 font-mono shrink-0">
                            {(file.size / 1024).toFixed(0)} KB
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Non-Image File Pills */}
              {message.files.some((f) => !(f.isImage && f.dataUrl)) && (
                <div className="flex flex-wrap gap-2">
                  {message.files
                    .filter((f) => !(f.isImage && f.dataUrl))
                    .map((file, idx) => (
                      <span
                        key={`file-${idx}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800/90 border border-neutral-700/80 text-xs sm:text-sm text-neutral-200 font-mono"
                      >
                        {file.isImage ? (
                          <ImageIcon className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <FileCode className="w-4 h-4 text-emerald-400" />
                        )}
                        {file.name}
                        <span className="text-neutral-400 text-xs">
                          ({file.language.toUpperCase()})
                        </span>
                      </span>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Fullscreen Image Lightbox — Responsive for Desktop & Mobile */}
          {lightboxImage && (
            <div
              onClick={() => setLightboxImage(null)}
              className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6"
              dir={isEn ? "ltr" : "rtl"}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-5xl w-full max-h-[92vh] flex flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950/95 p-3 sm:p-4 shadow-2xl"
              >
                <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-white/10">
                  <span className="text-xs sm:text-sm font-semibold text-neutral-100 flex items-center gap-2 min-w-0">
                    <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">{lightboxImage.name}</span>
                  </span>
                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {lightboxImage.sourceUrl && (
                      <a
                        href={lightboxImage.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-semibold text-emerald-200 whitespace-nowrap transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? "Open Source" : "فتح المصدر"}</span>
                      </a>
                    )}
                    <a
                      href={lightboxImage.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={lightboxImage.name}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? "Download" : "تحميل"}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setLightboxImage(null)}
                      aria-label={isEn ? "Close preview" : "إغلاق المعاينة"}
                      className="p-2 rounded-xl bg-white/10 hover:bg-red-500/25 hover:text-red-200 text-white transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="w-full max-h-[78vh] overflow-y-auto rounded-xl bg-black/80 flex items-center justify-center p-1 sm:p-2">
                  <img
                    src={lightboxImage.src}
                    alt={lightboxImage.name}
                    className={
                      lightboxImage.src.includes("fullPage=true")
                        ? "w-full h-auto rounded-lg object-contain"
                        : "max-w-full max-h-[74vh] w-auto h-auto rounded-lg object-contain"
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Research / Image Generation Status */}
          {isAssistant && message.researchStatus && !message.research && message.isStreaming && (
            /(?:توليد الصورة|إنشاء الصورة|FGOM21 AI Vision|Creating your image|studio-grade image)/i.test(message.researchStatus) ? (
              <div
                className="relative w-full max-w-md aspect-[4/3] rounded-2xl overflow-hidden border border-emerald-500/35 bg-[#070B12] shadow-2xl shadow-emerald-950/40 my-2 select-none"
                dir={isEn ? "ltr" : "rtl"}
              >
                {/* Animated Aurora Glow Orbs */}
                <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
                <div className="absolute -bottom-14 -right-12 w-52 h-52 rounded-full bg-cyan-500/20 blur-3xl animate-pulse" style={{ animationDelay: "700ms" }} />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(16,185,129,0.12),transparent_65%)]" />

                {/* Subtle Grid Backdrop */}
                <div
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      "linear-gradient(rgba(16,185,129,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.22) 1px, transparent 1px)",
                    backgroundSize: "28px 28px",
                  }}
                />

                {/* Diagonal Studio Shimmer Wave */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="fgom-vision-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-emerald-300/15 to-transparent" />
                </div>

                {/* Animated AI Scanline */}
                <div className="fgom-vision-scanline absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_16px_rgba(52,211,153,0.9)] pointer-events-none" />

                {/* Center Studio Badge & Progress */}
                <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center gap-4">
                  <div className="relative flex items-center justify-center">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/25 via-cyan-500/20 to-indigo-500/25 border border-emerald-400/45 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                      <Sparkles className="w-7 h-7 text-emerald-300 animate-pulse" />
                    </div>
                    <span className="absolute -inset-2 rounded-3xl border border-emerald-400/25 animate-ping" style={{ animationDuration: "2.4s" }} />
                  </div>

                  <div className="space-y-1.5 max-w-xs">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-mono text-emerald-300" dir="ltr">
                      <ImageIcon className="w-3 h-3" />
                      <span>FGOM21 AI Vision</span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-neutral-100 leading-relaxed">
                      {message.researchStatus}
                    </p>
                  </div>

                  {/* Sleek Indeterminate Progress Bar */}
                  <div className="w-48 h-1.5 rounded-full bg-neutral-800/90 overflow-hidden border border-neutral-700/60">
                    <div className="fgom-vision-progress h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-300 to-emerald-500" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-300">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                <span>{message.researchStatus}</span>
              </div>
            )
          )}

          {/* 🌐 Rich Web Search & Website Multi-Angle Visual Results */}
          {isAssistant && message.research && (
            <div className="space-y-4 pt-1 pb-2" dir={isEn ? "ltr" : "rtl"}>
              {/* Mode A: Website Deep Visual & Multi-Angle Showcase */}
              {message.research.mode === "url" && message.research.website && (
                <div className="rounded-2xl border border-neutral-800/90 bg-neutral-950/75 overflow-hidden shadow-xl shadow-black/40">
                  {/* Website Header */}
                  <div className="px-4 py-3 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/60">
                    <div className="flex items-center gap-3 min-w-0">
                      {message.research.website.favicon && !failedImages[message.research.website.favicon] ? (
                        <img
                          src={message.research.website.favicon}
                          alt={message.research.website.domain}
                          onError={() => markImageFailed(message.research!.website!.favicon!)}
                          className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-700/80 p-1 shrink-0 object-contain"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4 text-emerald-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-bold text-white truncate">
                          {message.research.website.title}
                        </h4>
                        <p className="text-xs text-neutral-400 font-mono truncate" dir="ltr">
                          {message.research.website.domain}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {message.research.website.techHints?.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-neutral-800/90 border border-neutral-700/80 text-neutral-300 font-mono"
                        >
                          {tech}
                        </span>
                      ))}
                      <a
                        href={message.research.website.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-sm"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {isEn ? "Visit Site" : "زيارة الموقع"}
                      </a>
                    </div>
                  </div>

                  {/* Multi-Angle Screenshots & Page Visuals Grid (up to 20 views) */}
                  {(() => {
                    const validShots = message.research!.website!.screenshots.filter((s) => !failedImages[s.url]);
                    if (validShots.length === 0) return null;
                    const visibleShots = showAllVisuals ? validShots : validShots.slice(0, 6);
                    return (
                      <div className="p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                            <Layers className="w-3.5 h-3.5 text-emerald-400" />
                            <span>
                              {isEn
                                ? `Website Previews from Multiple Angles (${validShots.length} views · Click to zoom)`
                                : `صور ومعاينة الموقع من عدة زوايا (${validShots.length} صورة · اضغط للتكبير)`}
                            </span>
                          </div>
                          {validShots.length > 6 && (
                            <button
                              type="button"
                              onClick={() => setShowAllVisuals((prev) => !prev)}
                              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 transition-colors cursor-pointer"
                            >
                              {showAllVisuals
                                ? isEn
                                  ? "Show less"
                                  : "عرض أقل"
                                : isEn
                                ? `Show all (${validShots.length})`
                                : `عرض الكل (${validShots.length})`}
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {visibleShots.map((shot, idx) => (
                            <button
                              key={`shot-${idx}-${shot.url}`}
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  src: shot.url,
                                  name: shot.label || shot.title || message.research!.website!.title,
                                  sourceUrl: shot.sourceUrl || message.research!.website!.url,
                                })
                              }
                              className="group relative rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 hover:border-emerald-500/60 transition-all text-start cursor-pointer shadow-md"
                            >
                              <div className="aspect-[16/10] w-full overflow-hidden bg-neutral-950">
                                <img
                                  src={shot.url}
                                  alt={shot.title || shot.label || "Website preview"}
                                  loading="lazy"
                                  onError={() => markImageFailed(shot.url)}
                                  className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
                                />
                              </div>
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/80 border border-white/15 text-[11px] font-medium text-white">
                                  <Maximize2 className="w-3 h-3 text-emerald-400" />
                                  {isEn ? "Zoom" : "تكبير"}
                                </span>
                              </div>
                              <div className="px-2.5 py-2 bg-neutral-950/95 border-t border-neutral-800/80 flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-neutral-200 truncate">
                                  {shot.label || shot.title}
                                </span>
                                <ImageIcon className="w-3 h-3 text-emerald-400 shrink-0" />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Mode C: Dedicated YouTube Video Showcase (when pasting a YouTube link) */}
              {message.research.mode === "youtube" && message.research.videos && message.research.videos[0] && (() => {
                const yt = message.research!.videos![0];
                const isPlaying = activeYouTubeId === yt.videoId;
                return (
                  <div className="rounded-2xl border border-red-500/25 bg-neutral-950/80 overflow-hidden shadow-xl shadow-black/40">
                    <div className="px-4 py-3 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/60">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-red-600/20 border border-red-500/40 flex items-center justify-center shrink-0">
                          <Play className="w-4 h-4 text-red-400 fill-red-400" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-sm sm:text-base font-bold text-white truncate">{yt.title}</h4>
                          <p className="text-xs text-neutral-400 truncate flex items-center gap-2">
                            <span>{yt.channel || "YouTube"}</span>
                            {yt.publishedTime && (
                              <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-300 text-[10px] font-semibold">
                                {yt.publishedTime}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-neutral-800">
                        {isPlaying ? (
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${yt.videoId}?autoplay=1`}
                            title={yt.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full border-0"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveYouTubeId(yt.videoId)}
                            className="group relative w-full h-full cursor-pointer"
                          >
                            <img
                              src={`https://i.ytimg.com/vi/${yt.videoId}/maxresdefault.jpg`}
                              alt={yt.title}
                              onLoad={(e) => {
                                const img = e.currentTarget;
                                if (img.naturalWidth <= 120 && !img.src.includes("hqdefault.jpg")) {
                                  img.src = `https://i.ytimg.com/vi/${yt.videoId}/hqdefault.jpg`;
                                }
                              }}
                              onError={(e) => {
                                if (!e.currentTarget.src.includes("hqdefault.jpg")) {
                                  e.currentTarget.src = `https://i.ytimg.com/vi/${yt.videoId}/hqdefault.jpg`;
                                }
                              }}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                            <div className="absolute inset-0 bg-black/35 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                              <span className="w-16 h-16 rounded-full bg-red-600/95 group-hover:bg-red-500 shadow-2xl shadow-red-950/70 flex items-center justify-center transition-transform group-hover:scale-110">
                                <Play className="w-7 h-7 text-white fill-white ms-1" />
                              </span>
                            </div>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Mode B: Visual Image Gallery for Web Search (up to 20 images) */}
              {message.research.mode === "search" && (() => {
                const validImgs = message.research!.images.filter((img) => !failedImages[img.url]);
                if (validImgs.length === 0) return null;
                const visibleImgs = showAllVisuals ? validImgs : validImgs.slice(0, 6);
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          {isEn
                            ? `Related Visuals (${validImgs.length})`
                            : `صور ذات صلة بالبحث (${validImgs.length})`}
                        </span>
                      </div>
                      {validImgs.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllVisuals((prev) => !prev)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 transition-colors cursor-pointer"
                        >
                          {showAllVisuals
                            ? isEn
                              ? "Show less"
                              : "عرض أقل"
                            : isEn
                            ? `Show all (${validImgs.length})`
                            : `عرض الكل (${validImgs.length})`}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {visibleImgs.map((img, idx) => (
                        <button
                          key={`res-img-${idx}-${img.url}`}
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: img.url,
                              name: img.title || message.research!.query,
                              sourceUrl: img.sourceUrl,
                            })
                          }
                          className="group relative rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 hover:border-emerald-500/60 transition-all cursor-pointer shadow-md text-start"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden bg-neutral-950">
                            <img
                              src={img.url}
                              alt={img.title || "Search image"}
                              loading="lazy"
                              onError={() => markImageFailed(img.url)}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 py-2">
                            <p className="text-[11px] font-medium text-white truncate">
                              {img.title || img.label}
                            </p>
                            {img.label && (
                              <span className="text-[10px] text-emerald-300/90 font-mono truncate block">
                                {img.label}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* YouTube Video Results Row inside Web Search */}
              {message.research.mode === "search" &&
                message.research.videos &&
                message.research.videos.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                      <Play className="w-3.5 h-3.5 text-red-400 fill-red-400" />
                      <span>
                        {isEn
                          ? `YouTube Videos (${message.research.videos.length})`
                          : `مقاطع يوتيوب ذات صلة (${message.research.videos.length})`}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {message.research.videos.slice(0, 6).map((yt) => {
                        const isPlaying = activeYouTubeId === yt.videoId;
                        return (
                          <div
                            key={`yt-${yt.videoId}`}
                            className="group flex flex-col rounded-xl overflow-hidden bg-neutral-950/85 border border-neutral-800/90 hover:border-red-500/50 transition-all shadow-sm"
                          >
                            <div className="relative aspect-video w-full bg-black overflow-hidden">
                              {isPlaying ? (
                                <iframe
                                  src={`https://www.youtube-nocookie.com/embed/${yt.videoId}?autoplay=1`}
                                  title={yt.title}
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                  className="w-full h-full border-0"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setActiveYouTubeId(yt.videoId)}
                                  className="relative w-full h-full cursor-pointer"
                                >
                                  <img
                                    src={yt.thumbnail}
                                    alt={yt.title}
                                    loading="lazy"
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                                    <span className="w-11 h-11 rounded-full bg-red-600/95 group-hover:bg-red-500 shadow-lg flex items-center justify-center transition-transform group-hover:scale-110">
                                      <Play className="w-5 h-5 text-white fill-white ms-0.5" />
                                    </span>
                                  </div>
                                  <span className="absolute top-2 start-2 px-2 py-0.5 rounded-md bg-red-600/90 text-[10px] font-bold text-white">
                                    YouTube
                                  </span>
                                  {yt.publishedTime && (
                                    <span className="absolute bottom-2 end-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-medium text-neutral-200">
                                      {yt.publishedTime}
                                    </span>
                                  )}
                                </button>
                              )}
                            </div>
                            <a
                              href={yt.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2.5 flex items-start justify-between gap-2 hover:bg-neutral-900/80 transition-colors"
                            >
                              <span className="text-xs font-semibold text-neutral-100 group-hover:text-red-300 line-clamp-2 leading-snug">
                                {yt.title}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 text-neutral-500 group-hover:text-red-400 shrink-0 mt-0.5" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Professional Rich Source Cards with Uniform Thumbnails & Links (Web Search mode only) */}
              {message.research.mode === "search" && message.research.sources.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                    <Globe className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {isEn
                        ? `Sources & Links (${message.research.sources.length})`
                        : `المصادر والروابط (${message.research.sources.length})`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {message.research.sources.map((src, idx) => (
                      <a
                        key={`src-${idx}-${src.url}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col rounded-xl overflow-hidden bg-neutral-950/80 border border-neutral-800/90 hover:border-emerald-500/50 hover:bg-neutral-900/90 transition-all shadow-sm"
                      >
                        <div className="h-28 w-full overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-950 to-emerald-950/30 border-b border-neutral-800/70 flex items-center justify-center">
                          {src.image && !failedImages[src.image] ? (
                            <img
                              src={src.image}
                              alt={src.title}
                              loading="lazy"
                              onError={() => markImageFailed(src.image!)}
                              className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1.5 opacity-75">
                              {src.favicon && !failedImages[src.favicon] ? (
                                <img
                                  src={src.favicon}
                                  alt={src.domain}
                                  onError={() => markImageFailed(src.favicon!)}
                                  className="w-8 h-8 rounded-lg"
                                />
                              ) : (
                                <Globe className="w-7 h-7 text-emerald-400/70" />
                              )}
                              <span className="text-[10px] font-mono text-neutral-400" dir="ltr">
                                {src.domain}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-5 h-5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                {src.favicon && !failedImages[src.favicon] && (
                                  <img
                                    src={src.favicon}
                                    alt={src.domain}
                                    onError={() => markImageFailed(src.favicon!)}
                                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                                  />
                                )}
                                <span className="text-[11px] text-neutral-400 font-mono truncate" dir="ltr">
                                  {src.domain}
                                </span>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 text-neutral-500 group-hover:text-emerald-400 shrink-0 transition-colors" />
                            </div>
                            <h5 className="text-xs sm:text-[13px] font-semibold text-neutral-100 group-hover:text-emerald-300 line-clamp-2 transition-colors">
                              {src.title}
                            </h5>
                            {src.snippet && (
                              <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                                {src.snippet}
                              </p>
                            )}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Markdown Content */}
          <div className={`${proseSizeClasses} font-sans prose prose-invert max-w-none ${alignClass}`} dir={contentDir}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ node, inline, className, children, ...props }: any) {
                  const match = /language-(\w+)/.exec(className || "");
                  const codeString = String(children).replace(/\n$/, "");

                  if (!inline && (match || codeString.includes("\n"))) {
                    return (
                      <CodeBlock
                        language={match ? match[1] : "plaintext"}
                        value={codeString}
                        fontSize={fontSize}
                        onRunInSandbox={onRunInSandbox}
                        onAuditSecurity={onAuditSecurity}
                        uiLanguage={language}
                      />
                    );
                  }

                  return (
                    <code
                      className={`${inlineCodeClasses} mx-0.5 rounded-md bg-neutral-800/90 text-emerald-300 font-mono border border-neutral-700/60 font-medium`}
                      dir="ltr"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
                img({ src, alt }: any) {
                  if (!src) return null;
                  return (
                    <div className="group relative my-3 inline-block max-w-full rounded-2xl overflow-hidden border border-neutral-700/70 bg-neutral-950/80 shadow-2xl shadow-black/50">
                      <img
                        src={src}
                        alt={alt || "FGOM21 AI Vision"}
                        loading="lazy"
                        onClick={() => setLightboxImage({ src, name: alt || "FGOM21 AI Vision" })}
                        className="fgom-vision-reveal block max-w-full max-h-[540px] w-auto h-auto object-contain cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.01]"
                      />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          type="button"
                          onClick={() => setLightboxImage({ src, name: alt || "FGOM21 AI Vision" })}
                          title={isEn ? "Zoom" : "تكبير"}
                          className="p-2 rounded-xl bg-black/70 hover:bg-emerald-600/90 text-white backdrop-blur-md border border-white/15 transition-colors"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                        <a
                          href={src}
                          download={`FGOM21-AI-Vision-${Date.now()}.jpg`}
                          title={isEn ? "Download Image" : "حفظ الصورة"}
                          className="p-2 rounded-xl bg-black/70 hover:bg-emerald-600/90 text-white backdrop-blur-md border border-white/15 transition-colors"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  );
                },
                p({ children }) {
                  return <p className={`mb-4 last:mb-0 leading-inherit font-normal ${alignClass}`} dir={contentDir}>{children}</p>;
                },
                ul({ children }) {
                  return <ul className={`list-disc list-inside space-y-1.5 my-3 ${contentIsLtr ? "ml-2" : "mr-2"} ${alignClass}`} dir={contentDir}>{children}</ul>;
                },
                ol({ children }) {
                  return <ol className={`list-decimal list-inside space-y-1.5 my-3 ${contentIsLtr ? "ml-2" : "mr-2"} ${alignClass}`} dir={contentDir}>{children}</ol>;
                },
                li({ children }) {
                  return <li className={`leading-inherit text-neutral-100 ${alignClass}`} dir={contentDir}>{children}</li>;
                },
                h1({ children }) {
                  return <h1 className={h1Classes} dir={contentDir}>{children}</h1>;
                },
                h2({ children }) {
                  return <h2 className={h2Classes} dir={contentDir}>{children}</h2>;
                },
                h3({ children }) {
                  return <h3 className={h3Classes} dir={contentDir}>{children}</h3>;
                },
                table({ children }) {
                  return (
                    <div className="overflow-x-auto my-4 border border-neutral-800 rounded-xl" dir={contentDir}>
                      <table className={`min-w-full divide-y divide-neutral-800 ${tableClasses} ${alignClass}`}>
                        {children}
                      </table>
                    </div>
                  );
                },
                th({ children }) {
                  return (
                    <th className={`px-4 py-2.5 bg-neutral-900 font-semibold text-neutral-100 ${alignClass}`} dir={contentDir}>
                      {children}
                    </th>
                  );
                },
                td({ children }) {
                  return <td className={`px-4 py-2.5 border-t border-neutral-800/80 text-neutral-200 ${alignClass}`} dir={contentDir}>{children}</td>;
                },
                blockquote({ children }) {
                  return (
                    <blockquote
                      className={`${
                        contentIsLtr
                          ? "border-l-4 pl-4 rounded-r-lg"
                          : "border-r-4 pr-4 rounded-l-lg"
                      } border-emerald-500 bg-neutral-900/60 py-2 my-3 text-neutral-200 italic ${tableClasses} ${alignClass}`}
                      dir={contentDir}
                    >
                      {children}
                    </blockquote>
                  );
                },
              }}
            >
              {message.content
                .replace(/\[REQUEST_(?:SCREEN|CAMERA|UITARS|N8N|VSCODE|AGENT|GITHUB3D|SECURITY)\]/gi, "")
                .replace(/\[OPEN_IMAGE_STUDIO\]/g, "")
                .trim()}
            </ReactMarkdown>

            {isAssistant && message.content.includes("[OPEN_IMAGE_STUDIO]") && onOpenImageStudio && (
              <button
                type="button"
                onClick={onOpenImageStudio}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-neutral-200 text-neutral-950 text-sm font-bold shadow-lg transition-all active:scale-95 cursor-pointer not-prose"
              >
                <ImageIcon className="w-4 h-4" />
                <span>{isEn ? "Open FGOM21 Image Studio" : "افتح استوديو FGOM21 للصور"}</span>
              </button>
            )}

            {/* Pulsing indicator when streaming */}
            {message.isStreaming && (
              <span className="inline-block w-2.5 h-5 ml-1.5 bg-emerald-400 animate-pulse align-middle rounded-xs" />
            )}
          </div>

          {/* Interactive Brain-Driven Approve / Reject Card */}
          {(() => {
            let perm: LivePermissionRequest | undefined = message.permissionRequest;
            if (!perm && message.role === "assistant") {
              const tagMap: Array<{ rx: RegExp; target: LivePermissionTarget; ar: string; en: string }> = [
                {
                  rx: /\[REQUEST_SCREEN\]/i,
                  target: "screen",
                  ar: "السماح للذكاء الاصطناعي برؤية شاشتك ومساعدتك مباشرة.",
                  en: "Allow FGOM21 AI to view your screen and assist you live.",
                },
                {
                  rx: /\[REQUEST_CAMERA\]/i,
                  target: "camera",
                  ar: "السماح للذكاء الاصطناعي بفتح الكاميرا المباشرة.",
                  en: "Allow FGOM21 AI to open your live camera.",
                },
                {
                  rx: /\[REQUEST_UITARS\]/i,
                  target: "uitars",
                  ar: "مشاركة الشاشة وتشغيل وكيل UI-TARS لتحديد الأزرار والخطوات.",
                  en: "Share screen and run UI-TARS visual step analysis.",
                },
                {
                  rx: /\[REQUEST_N8N\]/i,
                  target: "n8n",
                  ar: "فتح لوحة التحكم بأتمتة n8n داخل المنصة.",
                  en: "Open n8n Workflow Automation Studio.",
                },
                {
                  rx: /\[REQUEST_VSCODE\]/i,
                  target: "vscode",
                  ar: "فتح استوديو الأكواد (VS Code) داخل المنصة.",
                  en: "Open VS Code Studio workspace.",
                },
                {
                  rx: /\[REQUEST_AGENT\]/i,
                  target: "agent",
                  ar: "تشغيل الوكيل البرمجي الذاتي لبناء المشروع.",
                  en: "Launch the Autonomous Coding Agent.",
                },
                {
                  rx: /\[REQUEST_GITHUB3D\]/i,
                  target: "github3d",
                  ar: "فتح مستعرض مستودعات GitHub ثلاثي الأبعاد (3D).",
                  en: "Open the 3D Holographic GitHub Explorer.",
                },
                {
                  rx: /\[REQUEST_SECURITY\]/i,
                  target: "security",
                  ar: "تشغيل فاحص الأمان والثغرات الشامل.",
                  en: "Launch the Security Audit Observatory.",
                },
              ];
              for (const item of tagMap) {
                if (item.rx.test(message.content)) {
                  perm = { target: item.target, reason: isEn ? item.en : item.ar, status: "pending" };
                  break;
                }
              }
            }
            if (!perm) return null;

            const metaMap: Record<LivePermissionTarget, { Icon: any; ar: string; en: string }> = {
              screen: { Icon: Monitor, ar: "طلب تفعيل مشاركة الشاشة المباشرة", en: "Live Screen Share Request" },
              camera: { Icon: Camera, ar: "طلب تفعيل الكاميرا المباشرة", en: "Live Camera Request" },
              uitars: { Icon: Crosshair, ar: "طلب تشغيل وكيل UI-TARS على الشاشة", en: "UI-TARS Visual Control Request" },
              n8n: { Icon: Workflow, ar: "طلب فتح أتمتة n8n", en: "n8n Automation Request" },
              vscode: { Icon: FileCode, ar: "طلب فتح استوديو الأكواد VS Code", en: "VS Code Studio Request" },
              agent: { Icon: Cpu, ar: "طلب تشغيل الوكيل البرمجي الذاتي", en: "Autonomous Agent Request" },
              github3d: { Icon: Layers, ar: "طلب فتح مستعرض GitHub 3D", en: "3D GitHub Explorer Request" },
              security: { Icon: ShieldCheck, ar: "طلب تشغيل فاحص الأمان", en: "Security Audit Request" },
            };
            const meta = metaMap[perm.target] || metaMap.screen;
            const PermIcon = meta.Icon;
            const permTitle = isEn ? meta.en : meta.ar;

            return (
              <div className="mt-3 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-neutral-900/95 via-cyan-950/25 to-neutral-900/95 p-3.5 shadow-lg shadow-black/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
                    <PermIcon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-neutral-100">{permTitle}</div>
                    <div className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed">{perm.reason}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {perm.status === "pending" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onPermissionAction?.(message.id, perm!.target, true)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-950/50 transition-all cursor-pointer active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{isEn ? "Approve" : "تفعيل"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPermissionAction?.(message.id, perm!.target, false)}
                        className="px-3 py-1.5 rounded-xl bg-neutral-800/90 hover:bg-red-950/60 border border-neutral-700 hover:border-red-500/40 text-neutral-300 hover:text-red-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isEn ? "Reject" : "رفض"}</span>
                      </button>
                    </>
                  ) : perm.status === "approved" ? (
                    <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>{isEn ? "Approved & Active" : "تم التفعيل"}</span>
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-xl bg-neutral-800/80 border border-neutral-700 text-neutral-400 text-xs font-semibold flex items-center gap-1.5">
                      <X className="w-3.5 h-3.5" />
                      <span>{isEn ? "Rejected" : "تم الرفض"}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Action Footer for Assistant Messages */}
          {isAssistant && !message.isStreaming && (
            <div className="flex items-center gap-2 pt-3 text-xs sm:text-sm text-neutral-400">
              <button
                type="button"
                onClick={handleCopyAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-neutral-800/80 text-neutral-400 hover:text-neutral-200 transition-colors font-sans"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400 font-medium">{isEn ? "Copied" : "تم نسخ الرد"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{isEn ? "Copy reply" : "نسخ الرد"}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
