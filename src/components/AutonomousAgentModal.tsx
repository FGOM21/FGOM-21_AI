import React, { useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Workflow, X } from "lucide-react";

interface AutonomousAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  n8nPath?: string;
  onOpenInSandbox?: (html: string, css: string, js: string) => void;
  onSendToChat?: (text: string) => void;
  language?: "ar" | "en";
}

export const DEFAULT_N8N_URL = "https://fgom21-n8n-engine-3hjm.onrender.com/setup";

export const AutonomousAgentModal: React.FC<AutonomousAgentModalProps> = ({
  isOpen,
  onClose,
  n8nPath,
  language = "ar",
}) => {
  const [reloadKey, setReloadKey] = useState(0);
  if (!isOpen) return null;

  const isEn = language === "en";
  const targetUrl = n8nPath?.trim() || DEFAULT_N8N_URL;

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950"
      role="dialog"
      aria-modal="true"
      aria-label="FGOM21 Automation Engine"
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
            <Workflow className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-xs sm:text-sm font-extrabold tracking-wide bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent truncate">
            {isEn ? "FGOM21 Automation (n8n)" : "الوكيل الذاتي والأتمتة (n8n)"}
          </span>
          <span
            className="hidden md:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-900 text-neutral-300 border border-neutral-800"
            dir="ltr"
          >
            n8n · Automation
          </span>
        </div>

        {/* Right Controls: Reload + Professional Close (X) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-emerald-300 transition-colors cursor-pointer"
            title={isEn ? "Reload n8n" : "إعادة تحميل n8n"}
            aria-label={isEn ? "Reload n8n" : "إعادة تحميل n8n"}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-red-500/20 border border-neutral-800 hover:border-red-500/50 text-neutral-300 hover:text-red-400 transition-all duration-150 cursor-pointer active:scale-95"
            aria-label={isEn ? "Close n8n" : "إغلاق n8n"}
            title={isEn ? "Close" : "إغلاق"}
          >
            <X className="w-4 h-4 stroke-[2.25]" />
          </button>
        </div>
      </div>

      {/* Embedded n8n Automation Engine (Same Page) */}
      <iframe
        key={reloadKey}
        src={targetUrl}
        title="FGOM21 n8n Automation"
        className="w-full flex-1 border-0 bg-[#11131a]"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};
