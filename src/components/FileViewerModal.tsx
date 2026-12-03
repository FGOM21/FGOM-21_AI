import React from "react";
import { X, FileCode, Copy, Check, Maximize2, Minimize2 } from "lucide-react";
import { CodeFile } from "../types";
import { formatFileSize } from "../utils/fileParser";

interface FileViewerModalProps {
  file: CodeFile | null;
  onClose: () => void;
}

export const FileViewerModal: React.FC<FileViewerModalProps> = ({ file, onClose }) => {
  const [copied, setCopied] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);

  React.useEffect(() => {
    setCopied(false);
    setIsExpanded(false);
  }, [file?.id]);

  React.useEffect(() => {
    if (!file) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const lines = file.content.split("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-xs animate-in fade-in duration-150 sm:p-4">
      <div
        id="file-viewer-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`معاينة ${file.name}`}
        className={`flex min-h-0 w-full flex-col overflow-hidden border border-neutral-800 bg-neutral-900 shadow-2xl transition-[width,height,border-radius] duration-200 ${
          isExpanded
            ? "h-[calc(100dvh-1rem)] max-h-none max-w-none rounded-xl"
            : "h-[min(90dvh,900px)] max-h-[90dvh] max-w-7xl rounded-2xl"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-800 bg-neutral-900/90 px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-neutral-100 text-sm sm:text-base" title={file.name}>{file.name}</h3>
              <p className="text-xs text-neutral-400 flex items-center gap-2 mt-0.5 font-mono">
                <span>{file.language.toUpperCase()}</span>
                <span>•</span>
                <span>{file.lines} سطر</span>
                <span>•</span>
                <span>{formatFileSize(file.size)}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsExpanded((expanded) => !expanded)}
              aria-label={isExpanded ? "تصغير المعاينة" : "تكبير المعاينة"}
              title={isExpanded ? "تصغير المعاينة" : "تكبير المعاينة"}
              className="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100"
            >
              {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              id="copy-file-content-btn"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg bg-neutral-800 px-2.5 py-1.5 text-xs text-neutral-200 transition-colors hover:bg-neutral-700 sm:px-3"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-neutral-400" />
                  <span>نسخ المحتوى</span>
                </>
              )}
            </button>
            <button
              id="close-file-modal-btn"
              onClick={onClose}
              className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* File Content / Image Preview */}
        <div className="min-h-0 flex-1 overflow-auto bg-neutral-950 p-3 font-mono text-xs leading-relaxed sm:p-4 sm:text-sm" dir="ltr">
          {file.isImage && file.dataUrl ? (
            <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-3 p-1 sm:p-3">
              <img
                src={file.dataUrl}
                alt={file.name}
                className="min-h-0 max-h-full max-w-full flex-1 object-contain rounded-xl border border-neutral-800 shadow-2xl"
              />
              <p className="shrink-0 text-center text-xs text-neutral-400 font-sans" dir="rtl">
                سيقوم الذكاء الاصطناعي بتحليل هذه الصورة وتوليد الكود والتصميم المطابق لها بدقة.
              </p>
            </div>
          ) : (
            <div className="flex">
              <div className="select-none pr-4 mr-4 border-r border-neutral-800 text-neutral-600 text-right min-w-[2.5rem]">
                {lines.map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <div className="text-neutral-200 flex-1 whitespace-pre">
                {file.content}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
