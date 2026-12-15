import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Code2, RefreshCw, X } from "lucide-react";

interface VsCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSandbox?: () => void;
  vscodePath?: string;
  language?: "ar" | "en";
}

export const DEFAULT_VSCODE_URL =
  "https://fgom21-vscode-studio.onrender.com/?folder=/home/coder";

export const VsCodeModal: React.FC<VsCodeModalProps> = ({
  isOpen,
  onClose,
  vscodePath,
  language = "ar",
}) => {
  const [reloadKey, setReloadKey] = useState(0);
  if (!isOpen) return null;

  const isEn = language === "en";
  const targetUrl = vscodePath?.trim() || DEFAULT_VSCODE_URL;

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950"
      role="dialog"
      aria-modal="true"
      aria-label="FGOM21 Code Studio"
    >
      {/* Professional Top Navigation Bar */}
      <div className="h-12 px-3 sm:px-5 bg-neutral-950/95 border-b border-neutral-800/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 shadow-sm">
        {/* Return to Platform Button */}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm shadow-emerald-950/50 active:scale-[0.98] shrink-0"
        >
          {isEn ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          <span>{isEn ? "Back to Platform" : "العودة إلى المنصة"}</span>
        </button>

        {/* Center Service Badge */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-xs sm:text-sm font-extrabold tracking-wide bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent truncate">
            {isEn ? "FGOM21 Code Studio" : "استوديو الأكواد VS Code"}
          </span>
          <span
            className="hidden md:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-900 text-neutral-300 border border-neutral-800"
            dir="ltr"
          >
            VS Code Web
          </span>
        </div>

        {/* Right Controls: Reload + Professional Close (X) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-emerald-300 transition-colors cursor-pointer"
            title={isEn ? "Reload workspace" : "إعادة تحميل الاستوديو"}
            aria-label={isEn ? "Reload workspace" : "إعادة تحميل الاستوديو"}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-red-500/20 border border-neutral-800 hover:border-red-500/50 text-neutral-300 hover:text-red-400 transition-all duration-150 cursor-pointer active:scale-95"
            aria-label={isEn ? "Close VS Code" : "إغلاق استوديو الأكواد"}
            title={isEn ? "Close" : "إغلاق"}
          >
            <X className="w-4 h-4 stroke-[2.25]" />
          </button>
        </div>
      </div>

      {/* Embedded VS Code Studio (Same Page) */}
      <iframe
        key={reloadKey}
        src={targetUrl}
        title="FGOM21 VS Code Studio"
        className="w-full flex-1 border-0 bg-[#1e1e1e]"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};
