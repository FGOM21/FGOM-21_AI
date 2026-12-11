import React from "react";
import { Workflow, X } from "lucide-react";

interface AutonomousAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInSandbox?: (html: string, css: string, js: string) => void;
  onSendToChat?: (text: string) => void;
}

export const AutonomousAgentModal: React.FC<AutonomousAgentModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="n8n"
    >
      <div className="h-11 px-3 sm:px-4 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Workflow className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-center gap-2 min-w-0" dir="ltr">
            <span className="text-xs sm:text-sm font-extrabold tracking-wide bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent truncate">
              n8n
            </span>
            <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700/80">
              Automation
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-neutral-800/80 hover:bg-red-500/15 border border-neutral-700/70 hover:border-red-500/40 text-neutral-300 hover:text-red-400 transition-all duration-150 cursor-pointer shrink-0"
          aria-label="إغلاق n8n"
          title="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <iframe
        src="/FGOM21-AI/n8n/"
        title="n8n"
        className="w-full flex-1 border-0 bg-[#11131a]"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};
