import React, { useState } from "react";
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
} from "lucide-react";
import { ChatSession } from "../types";
import { exportSessionMarkdown } from "../utils/storage";
import { BrandLogo } from "./BrandLogo";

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
  onOpenGuide?: () => void;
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
  onOpenGuide,
  language = "ar",
}) => {
  const isEn = language === "en";
  const [searchTerm, setSearchTerm] = useState("");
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
        className={`fixed top-0 bottom-0 z-40 w-[260px] sm:w-[280px] md:w-72 bg-neutral-950 border-neutral-800 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isEn ? "left-0 border-r" : "right-0 border-l"
        } ${
          isOpen ? "translate-x-0" : isEn ? "-translate-x-full" : "translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="p-2.5 sm:p-3.5 border-b border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-neutral-100 text-sm sm:text-base tracking-wide font-mono">
                  FGOM21 AI
                </span>
              </div>
            </div>
          </div>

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
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm transition-all shadow-md shadow-emerald-950/40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" />
            <span className="whitespace-nowrap truncate">{isEn ? "New Coding Chat" : "محادثة برمجية جديدة"}</span>
          </button>

          {/* Core Tools Hub Grid */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {onOpenSandbox && (
              <button
                type="button"
                aria-label={isEn ? "Open Code Studio" : "فتح استوديو الأكواد"}
                aria-haspopup="dialog"
                onClick={() => {
                  onOpenSandbox();
                  if (window.innerWidth < 1024) onClose();
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-gradient-to-br from-emerald-950/70 to-neutral-900 hover:from-emerald-900/70 hover:to-neutral-850 border border-emerald-500/25 hover:border-emerald-400/50 text-emerald-200 text-[11px] sm:text-xs font-semibold transition-all duration-200 shadow-sm shadow-emerald-950/30 hover:shadow-emerald-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 cursor-pointer min-w-0 active:scale-[0.98]"
                title={
                  isEn
                    ? studioOpensCodeServer
                      ? "Open VS Code workspace inside the platform"
                      : "Open Monaco editor with live browser preview"
                    : studioOpensCodeServer
                    ? "فتح مساحة VS Code داخل المنصة"
                    : "فتح محرر Monaco بواجهة شبيهة بـ VS Code مع تشغيل ومعاينة مباشرة في المتصفح."
                }
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0" />
                <span className="whitespace-nowrap truncate">{isEn ? "Code Studio" : "استوديو الأكواد"}</span>
              </button>
            )}

            {onOpenAgent && (
              <button
                type="button"
                onClick={() => {
                  onOpenAgent();
                  if (window.innerWidth < 1024) onClose();
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-neutral-900/90 hover:bg-neutral-850 border border-neutral-800 text-teal-300 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer min-w-0"
              >
                <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{isEn ? "AI Agent" : "الوكيل الذاتي"}</span>
              </button>
            )}

            {onOpenSecurity && (
              <button
                type="button"
                onClick={() => {
                  onOpenSecurity();
                  if (window.innerWidth < 1024) onClose();
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-neutral-900/90 hover:bg-neutral-850 border border-neutral-800 text-red-300 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer min-w-0"
              >
                <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{isEn ? "Security Audit" : "فاحص الأمان"}</span>
              </button>
            )}

            {onOpenGitHub && (
              <button
                type="button"
                onClick={() => {
                  onOpenGitHub();
                  if (window.innerWidth < 1024) onClose();
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-neutral-900/90 hover:bg-neutral-850 border border-neutral-800 text-blue-300 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer min-w-0"
              >
                <GitBranch className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{isEn ? "GitHub Repo" : "مستودع GitHub"}</span>
              </button>
            )}

            {onOpenDeployments && (
              <button
                type="button"
                onClick={() => {
                  onOpenDeployments();
                  if (window.innerWidth < 1024) onClose();
                }}
                className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-neutral-900/90 hover:bg-neutral-850 border border-neutral-800 text-violet-300 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer min-w-0"
                title={isEn ? "Manage projects, hosting deployments, and databases" : "إدارة المشاريع والنشر وربط قواعد البيانات"}
              >
                <Rocket className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{isEn ? "Deploy & Databases" : "النشر وقواعد البيانات"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search Chats */}
        {sessions.length > 2 && (
          <div className="px-3 pb-2">
            <div className="relative">
              <Search className={`w-4 h-4 absolute top-2.5 text-neutral-500 ${isEn ? "left-3" : "right-3"}`} />
              <input
                type="text"
                placeholder={isEn ? "Search conversations..." : "بحث في المحادثات..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full bg-neutral-900 border border-neutral-800 rounded-lg py-1.5 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60 ${
                  isEn ? "pl-9 pr-3" : "pr-9 pl-3"
                }`}
              />
            </div>
          </div>
        )}

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto px-2 space-y-1 py-1">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-12 px-4 text-neutral-500 text-xs">
              {sessions.length === 0 ? (
                <div className="space-y-2">
                  <MessageSquare className="w-8 h-8 mx-auto opacity-30 text-neutral-400" />
                  <p>{isEn ? "No conversations yet." : "لا توجد محادثات سابقة بعد."}</p>
                  <p className="text-[11px] text-neutral-600">
                    {isEn
                      ? "Your chats are saved automatically in your browser."
                      : "تبدأ محادثتك وتُحفظ تلقائياً في ذاكرة المتصفح."}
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
                    <MessageSquare
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        isActive ? "text-emerald-400" : "text-neutral-500"
                      }`}
                    />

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
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-neutral-900/60 hover:bg-neutral-900 text-neutral-300 text-xs transition-colors border border-neutral-800/80 cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap truncate">{isEn ? "AI & Platform Settings" : "إعدادات الذكاء الاصطناعي"}</span>
            </div>
            <span className="text-[10px] text-neutral-500 font-mono">v1.0</span>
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
