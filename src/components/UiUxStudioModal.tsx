import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Palette, RefreshCw, X } from "lucide-react";

interface UiUxStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  onSendToChat?: (codePrompt: string) => void;
}

export const UiUxStudioModal: React.FC<UiUxStudioModalProps> = ({
  isOpen,
  onClose,
  language = "ar",
}) => {
  const isEn = language === "en";
  const [reloadKey, setReloadKey] = useState(0);

  if (!isOpen) return null;

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950"
      role="dialog"
      aria-modal="true"
      aria-label="FGOM21 UI/UX Studio"
    >
      {/* Clean Minimal Top Bar (Matching VS Code Studio — No Extra Tabs) */}
      <div className="h-12 px-3 sm:px-5 bg-neutral-950/95 border-b border-neutral-800/90 flex items-center justify-between gap-3 shrink-0">
        {/* Back to Platform */}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0"
        >
          {isEn ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          <span>{isEn ? "Back to Platform" : "العودة إلى المنصة"}</span>
        </button>

        {/* Center Clean Title */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-xs sm:text-sm font-extrabold tracking-wide text-white truncate">
            {isEn ? "FGOM21 UI / UX Studio" : "استوديو UI / UX"}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-emerald-300 transition-colors cursor-pointer"
            title={isEn ? "Reload Studio" : "إعادة تحميل الاستوديو"}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-red-500/20 border border-neutral-800 hover:border-red-500/50 text-neutral-300 hover:text-red-400 transition-all cursor-pointer"
            aria-label={isEn ? "Close" : "إغلاق"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Full-Screen Local Suika Figma-Style UI/UX Editor */}
      <iframe
        key={reloadKey}
        src={`/suika-studio/index.html?v=2&r=${reloadKey}`}
        title="FGOM21 UI/UX Studio"
        className="w-full flex-1 border-0 bg-white"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};
