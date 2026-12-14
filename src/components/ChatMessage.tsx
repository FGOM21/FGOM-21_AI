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
} from "lucide-react";
import { ChatMessage as ChatMessageType, ChatFontSize } from "../types";
import { CodeBlock } from "./CodeBlock";
import { BrandLogo } from "./BrandLogo";

interface ChatMessageProps {
  message: ChatMessageType;
  onRegenerate?: () => void;
  fontSize?: ChatFontSize;
  onRunInSandbox?: (code: string, language: string) => void;
  onAuditSecurity?: (code: string, language: string) => void;
  language?: "ar" | "en";
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onRegenerate,
  fontSize = "large",
  onRunInSandbox,
  onAuditSecurity,
  language = "ar",
}) => {
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string } | null>(null);
  const isAssistant = message.role === "assistant";
  const isEn = language === "en";
  // Auto-detect text direction for prose so English replies align left cleanly even in Arabic UI
  const arabicChars = (message.content.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (message.content.match(/[A-Za-z]/g) || []).length;
  const contentIsLtr = isEn ? arabicChars <= latinChars * 2 : latinChars > 30 && arabicChars < 10;
  const contentDir = contentIsLtr ? "ltr" : "rtl";
  const alignClass = contentIsLtr ? "text-left" : "text-right";

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy message:", err);
    }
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
      className={`py-6 px-4 sm:px-7 transition-colors ${
        isAssistant ? "bg-neutral-900/40 border-y border-neutral-900/90" : "bg-transparent"
      }`}
    >
      <div className="max-w-4xl mx-auto flex gap-4 sm:gap-5">
        {/* Avatar */}
        <div className="shrink-0 pt-0.5">
          {isAssistant ? (
            <BrandLogo size="md" />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-200">
              <User className="w-5 h-5" />
            </div>
          )}
        </div>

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

          {/* Fullscreen Image Lightbox */}
          {lightboxImage && (
            <div
              onClick={() => setLightboxImage(null)}
              className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center gap-3"
              >
                <div className="w-full flex items-center justify-between px-2">
                  <span className="text-sm font-medium text-neutral-200 flex items-center gap-2 truncate">
                    <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">{lightboxImage.name}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={lightboxImage.src}
                      download={lightboxImage.name}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isEn ? "Download" : "تحميل"}
                    </a>
                    <button
                      type="button"
                      onClick={() => setLightboxImage(null)}
                      className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <img
                  src={lightboxImage.src}
                  alt={lightboxImage.name}
                  className="max-h-[80vh] max-w-full rounded-2xl border border-white/10 shadow-2xl object-contain"
                />
              </div>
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
              {message.content}
            </ReactMarkdown>

            {/* Pulsing indicator when streaming */}
            {message.isStreaming && (
              <span className="inline-block w-2.5 h-5 ml-1.5 bg-emerald-400 animate-pulse align-middle rounded-xs" />
            )}
          </div>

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

              {onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-neutral-800/80 text-neutral-400 hover:text-neutral-200 transition-colors font-sans"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isEn ? "Regenerate" : "إعادة التوليد"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
