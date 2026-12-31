import React, { useState, useEffect } from "react";
import {
  Plus,
  MessageSquare,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  Settings,
  Download,
  Terminal,
  Shield,
  Layers,
  Play,
  Bot,
  ShieldAlert,
  GitBranch,
  Languages,
  Rocket,
  Database,
  ChevronDown,
  Palette,
  PanelRight,
  Image as ImageIcon,
  Radar,
  Blocks,
} from "lucide-react";
import { ChatSession } from "../types";
import { exportSessionMarkdown } from "../utils/storage";
import { BrandLogo } from "./BrandLogo";
import { getSavedWorldLanguage, getUiStrings } from "../data/languages";

interface SidebarProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onClearAllSessions: () => void;
  onOpenSettings: () => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenSandbox?: () => void;
  studioOpensCodeServer?: boolean;
  onOpenAgent?: () => void;
  onOpenSecurity?: () => void;
  onOpenGitHub?: () => void;
  onOpenDeployments?: () => void;
  onOpenDatabases?: () => void;
  onOpenUiUx?: () => void;
  onOpenImageStudio?: () => void;
  isImageStudioActive?: boolean;
  onOpenResearcher?: () => void;
  isResearcherActive?: boolean;
  onOpenAppBuilder?: () => void;
  isAppBuilderActive?: boolean;
  onOpenGuide?: () => void;
  desktopCollapsed?: boolean;
  onToggleDesktopCollapse?: () => void;
  language?: "ar" | "en";
}

export const Sidebar: React.FC<SidebarProps> = ({
  sessions,
  currentSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onRenameSession,
  onClearAllSessions,
  onOpenSettings,
  isOpen,
  onClose,
  onOpenSandbox,
  studioOpensCodeServer = false,
  onOpenAgent,
  onOpenSecurity,
  onOpenGitHub,
  onOpenDeployments,
  onOpenDatabases,
  onOpenUiUx,
  onOpenImageStudio,
  isImageStudioActive = false,
  onOpenResearcher,
  isResearcherActive = false,
  onOpenAppBuilder,
  isAppBuilderActive = false,
  onOpenGuide,
  desktopCollapsed = false,
  onToggleDesktopCollapse,
  language = "ar",
}) => {
  const isEn = language === "en";
  const [worldLang, setWorldLang] = useState<string>(() => getSavedWorldLanguage() || language);
  useEffect(() => {
    const sync = () => setWorldLang(getSavedWorldLanguage() || language);
    sync();
    window.addEventListener("fgom21:lang-changed", sync);
    return () => window.removeEventListener("fgom21:lang-changed", sync);
  }, [language]);
  const ui = getUiStrings(worldLang);
  const [searchTerm, setSearchTerm] = useState("");
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const startRename = (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
    setEditingId(session.id);
    setEditingTitle(session.title);
  };

  const saveRename = (id: string, e: React.MouseEvent | React.FormEvent) => {
    e.stopPropagation();
    if (editingTitle.trim()) {
      onRenameSession(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const promptDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
    setConfirmDeleteId(id);
  };

  const cancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
  };

  const confirmDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteSession(id);
    setConfirmDeleteId(null);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden backdrop-blur-xs"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        id="app-sidebar"
        className={`fixed top-0 bottom-0 z-40 w-[260px] sm:w-[280px] bg-neutral-950 border-neutral-800 flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:translate-x-0 shrink-0 ${
          isEn ? "left-0 border-r" : "right-0 border-l"
        } ${
          isOpen ? "translate-x-0" : isEn ? "-translate-x-full" : "translate-x-full"
        } ${
          desktopCollapsed
            ? "lg:w-0 lg:min-w-0 lg:overflow-hidden lg:border-0 lg:opacity-0 lg:pointer-events-none"
            : "lg:w-72 lg:opacity-100"
        }`}
      >
        {/* Brand Header */}
        <div className="p-3 sm:p-4 border-b border-neutral-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center min-w-0">
            <span className="font-black text-neutral-100 text-base sm:text-lg tracking-tight font-mono whitespace-nowrap">
              FGOM21 AI
            </span>
          </div>

          {onToggleDesktopCollapse && (
            <button
              type="button"
              onClick={onToggleDesktopCollapse}
              title={isEn ? "Collapse sidebar" : "إخفاء القائمة الجانبية"}
              aria-label={isEn ? "Collapse sidebar" : "إخفاء القائمة الجانبية"}
              className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg hover:bg-neutral-900 text-neutral-400 hover:text-white transition-all cursor-pointer active:scale-95 shrink-0"
            >
              <PanelRight className="w-[18px] h-[18px]" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-900 text-neutral-400 hover:text-neutral-200 lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-2.5 sm:p-3.5 pb-2 space-y-2">
          <button
            id="new-chat-btn"
            type="button"
            onClick={() => {
              onNewChat();
              if (window.innerWidth < 1024) onClose();
            }}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs sm:text-sm transition-all duration-200 shadow-sm shadow-emerald-950/50 active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" />
            <span className="whitespace-nowrap truncate">{ui.newChat}</span>
          </button>

          {(onOpenResearcher || onOpenAppBuilder) && (
            <div className="pt-4 pb-2 space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {ui.creativeStudio}
              </div>

              {onOpenResearcher && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenResearcher();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer bg-transparent ${
                    isResearcherActive
                      ? "text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Radar className={`w-[18px] h-[18px] shrink-0 ${isResearcherActive ? "text-emerald-400" : "text-neutral-400"}`} />
                  <span className="truncate">{ui.researcher}</span>
                </button>
              )}

              {onOpenAppBuilder && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAppBuilder();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer bg-transparent ${
                    isAppBuilderActive
                      ? "text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Blocks className={`w-[18px] h-[18px] shrink-0 ${isAppBuilderActive ? "text-cyan-400" : "text-neutral-400"}`} />
                  <span className="truncate">{ui.appBuilder}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Clean shadcn-style Collapsible Platform & Tools Tree */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setToolsExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer"
          >
            <span>{ui.platformTools}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${toolsExpanded ? "rotate-0" : "-rotate-90"}`} />
          </button>

          {toolsExpanded && (
            <div className={`mt-1 space-y-0.5 ${isEn ? "border-l border-neutral-800/90 ml-2 pl-2" : "border-r border-neutral-800/90 mr-2 pr-2"}`}>
              {onOpenUiUx && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenUiUx();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "UI / UX Studio" : "استوديو UI / UX"}</span>
                </button>
              )}

              {onOpenSandbox && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenSandbox();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-blue-400 drop-shadow-[0_0_6px_rgba(96,165,250,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "VS Code Studio" : "استوديو الأكواد"}</span>
                </button>
              )}

              {/* Temporarily hidden while n8n migrates to dedicated 2GB+ RAM server */}
              {false && onOpenAgent && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAgent();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-purple-400 drop-shadow-[0_0_6px_rgba(192,132,252,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "AI Agent" : "الوكيل الذاتي"}</span>
                </button>
              )}

              {onOpenSecurity && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenSecurity();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 drop-shadow-[0_0_6px_rgba(251,113,133,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "Security Audit" : "فاحص الأمان"}</span>
                </button>
              )}

              {onOpenGitHub && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenGitHub();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "GitHub 3D" : "مستودع GitHub"}</span>
                </button>
              )}

              {onOpenDeployments && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenDeployments();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <Rocket className="w-3.5 h-3.5 text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "Deploy & Hosting" : "نشر واستضافة"}</span>
                </button>
              )}

              {onOpenDatabases && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenDatabases();
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold text-neutral-300 hover:text-white hover:bg-neutral-900/90 transition-colors cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.55)] shrink-0" />
                  <span className="truncate">{isEn ? "Databases" : "قواعد البيانات"}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Always-Visible Sleek Search Chats Bar */}
        <div className="px-3 pb-2.5">
          <div className="relative">
            <Search className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 text-neutral-500 ${isEn ? "left-3" : "right-3"}`} />
            <input
              type="text"
              placeholder={isEn ? "Search conversations..." : "بحث في المحادثات..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full bg-neutral-900/90 border border-neutral-800 rounded-xl py-2 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60 transition-colors ${
                isEn ? "pl-9 pr-8" : "pr-9 pl-8"
              }`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className={`absolute top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200 cursor-pointer ${
                  isEn ? "right-2.5" : "left-2.5"
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto px-2 space-y-1 py-1">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-12 px-4 text-neutral-500 text-xs">
              {sessions.length === 0 ? (
                <div className="space-y-2">
                  <MessageSquare className="w-8 h-8 mx-auto opacity-30 text-neutral-400" />
                  <p>{ui.noChats}</p>
                  <p className="text-[11px] text-neutral-600">
                    {ui.noChatsHint}
                  </p>
                </div>
              ) : (
                <p>{isEn ? "No matching conversations." : "لا توجد نتائج تطابق بحثك."}</p>
              )}
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isActive = session.id === currentSessionId;
              const isEditing = editingId === session.id;

              return (
                <div
                  key={session.id}
                  onClick={() => {
                    if (!isEditing) {
                      onSelectSession(session.id);
                      if (window.innerWidth < 1024) onClose();
                    }
                  }}
                  className={`group relative flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                    isActive
                      ? "bg-neutral-800/90 text-neutral-100 sm:font-medium border border-neutral-700/60 shadow-xs"
                      : "text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/80"
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    {session.kind === "image" ? (
                      <ImageIcon
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isActive ? "text-violet-400" : "text-violet-400/75"
                        }`}
                      />
                    ) : session.kind === "research" ? (
                      <Radar
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isActive ? "text-emerald-400" : "text-emerald-400/75"
                        }`}
                      />
                    ) : session.kind === "app" ? (
                      <Blocks
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isActive ? "text-cyan-400" : "text-cyan-400/75"
                        }`}
                      />
                    ) : (
                      <MessageSquare
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isActive ? "text-emerald-400" : "text-neutral-500"
                        }`}
                      />
                    )}

                    {isEditing ? (
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveRename(session.id, e);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        className="bg-neutral-900 border border-emerald-500 rounded px-2 py-1 text-xs text-neutral-100 focus:outline-none w-full"
                      />
                    ) : (
                      <div
                        className={`flex-1 min-w-0 ${isEn ? "text-left" : "text-right"} text-[11px] sm:text-xs font-normal leading-relaxed text-neutral-200 whitespace-normal break-words`}
                        title={session.title}
                      >
                        {session.title}
                      </div>
                    )}
                  </div>

                  {/* Actions (Export, Rename, Delete) */}
                  <div className="flex items-center gap-0.5 shrink-0 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={(e) => saveRename(session.id, e)}
                          className="p-1 hover:bg-neutral-700 text-emerald-400 rounded-lg transition-colors cursor-pointer"
                          title={isEn ? "Save name" : "حفظ التسمية"}
                          aria-label={isEn ? "Save name" : "حفظ التسمية"}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          className="p-1 hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 rounded-lg transition-colors cursor-pointer"
                          title={isEn ? "Cancel rename" : "إلغاء التسمية"}
                          aria-label={isEn ? "Cancel rename" : "إلغاء التسمية"}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : confirmDeleteId === session.id ? (
                      <div className="flex items-center gap-1 bg-red-950/80 border border-red-500/40 rounded-lg px-1.5 py-0.5" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[10px] text-red-200 font-sans">{isEn ? "Delete?" : "حذف؟"}</span>
                        <button
                          type="button"
                          onClick={(e) => confirmDelete(session.id, e)}
                          className="p-1 hover:bg-red-800 text-red-300 hover:text-white rounded transition-colors cursor-pointer"
                          title={isEn ? "Confirm delete" : "تأكيد الحذف"}
                        >
                          <Check className="w-3 h-3 text-emerald-400" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelDelete}
                          className="p-1 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 rounded transition-colors cursor-pointer"
                          title={isEn ? "Cancel delete" : "إلغاء الحذف"}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            exportSessionMarkdown(session);
                          }}
                          className="p-1 hover:bg-neutral-700/80 text-neutral-400 hover:text-neutral-200 rounded-lg transition-colors cursor-pointer"
                          title={isEn ? "Export as Markdown" : "تصدير كملف Markdown"}
                          aria-label={isEn ? "Export as Markdown" : "تصدير كملف Markdown"}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => startRename(session, e)}
                          className="p-1 hover:bg-neutral-700/80 text-neutral-400 hover:text-neutral-200 rounded-lg transition-colors cursor-pointer"
                          title={isEn ? "Rename" : "إعادة التسمية"}
                          aria-label={isEn ? "Rename" : "إعادة التسمية"}
                        >
                          <Edit2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => promptDelete(session.id, e)}
                          className="p-1 hover:bg-red-950/40 text-neutral-400 hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                          title={isEn ? "Delete chat" : "حذف المحادثة"}
                          aria-label={isEn ? "Delete chat" : "حذف المحادثة"}
                        >
                          <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Area */}
        <div className="p-2.5 sm:p-3.5 border-t border-neutral-800/80 bg-neutral-950/90 space-y-2">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-900/70 hover:bg-neutral-800/90 text-neutral-200 text-xs font-medium transition-all border border-neutral-800/80 hover:border-emerald-500/30 cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap truncate">{isEn ? "AI & Platform Settings" : "إعدادات الذكاء الاصطناعي"}</span>
            </div>
            <span dir="ltr" className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-neutral-800 text-neutral-300 shrink-0">
              v2.1
            </span>
          </button>

          {sessions.length > 0 && (
            confirmClearAll ? (
              <div className="flex items-center justify-between p-2 rounded-lg bg-red-950/40 border border-red-500/40 text-xs">
                <span className="text-[11px] text-red-200">{isEn ? "Clear all chats?" : "مسح كل المحادثات؟"}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllSessions();
                      setConfirmClearAll(false);
                    }}
                    className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    {isEn ? "Yes, clear" : "نعم، امسح"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] transition-colors cursor-pointer"
                  >
                    {isEn ? "Cancel" : "إلغاء"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="hidden w-full text-center py-1 text-[11px] text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
              >
                {isEn ? "Clear all chat history" : "مسح سجل المحادثات بالكامل"}
              </button>
            )
          )}
        </div>
      </aside>
    </>
  );
};
