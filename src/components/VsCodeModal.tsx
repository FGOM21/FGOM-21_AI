import React, { useState } from "react";
import { Code2, X, Globe, Terminal, MonitorCheck, ExternalLink, Play } from "lucide-react";

interface VsCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSandbox?: () => void;
  vscodePath?: string;
}

export const VsCodeModal: React.FC<VsCodeModalProps> = ({
  isOpen,
  onClose,
  onSwitchToSandbox,
  vscodePath = "/vscode/",
}) => {
  const [activeTab, setActiveTab] = useState<"vscode-web" | "local" | "sandbox">("vscode-web");
  const [customServerUrl, setCustomServerUrl] = useState("https://vscode.dev");

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-neutral-950/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="FGOM21 VS Code Studio"
    >
      {/* Top Studio Bar */}
      <div className="h-12 px-3 sm:px-4 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0 shadow-sm shadow-emerald-950/50">
            <Code2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-center gap-2 min-w-0" dir="ltr">
            <span className="text-xs sm:text-sm font-extrabold tracking-wide bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent truncate">
              FGOM21 AI
            </span>
            <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 border border-neutral-700/80">
              VS Code Web
            </span>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="hidden md:flex items-center gap-1 bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-xs" dir="rtl">
            <button
              type="button"
              onClick={() => setActiveTab("vscode-web")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                activeTab === "vscode-web"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>VS Code سحابي (أونلاين)</span>
            </button>

            {onSwitchToSandbox && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToSandbox();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium text-neutral-400 hover:text-white transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-teal-400" />
                <span>استوديو FGOM21 المباشر</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("local")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                activeTab === "local"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>السيرفر المحلي (8081)</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://vscode.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-750 text-neutral-300 text-xs font-medium border border-neutral-700 transition-colors"
          >
            <span>فتح في نافذة مستقلة</span>
            <ExternalLink className="w-3 h-3 text-neutral-400" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-neutral-800/80 hover:bg-red-500/15 border border-neutral-700/70 hover:border-red-500/40 text-neutral-300 hover:text-red-400 transition-all duration-150 cursor-pointer shrink-0"
            aria-label="إغلاق VS Code"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main View Area */}
      <div className="w-full flex-1 bg-[#1e1e1e] relative">
        {activeTab === "vscode-web" && (
          <iframe
            src="https://vscode.dev"
            title="Microsoft VS Code Web"
            className="w-full h-full border-0"
            allow="clipboard-read; clipboard-write"
          />
        )}

        {activeTab === "local" && (
          <iframe
            src={vscodePath}
            title="Local Microsoft VS Code"
            className="w-full h-full border-0"
            allow="clipboard-read; clipboard-write"
          />
        )}
      </div>
    </div>
  );
};
