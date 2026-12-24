import React, { useState } from "react";
import {
  X,
  Ticket,
  Bot,
  Send,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Zap,
  Sparkles,
  LifeBuoy,
  Copy,
  Check,
  Search,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

interface SupportTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  onOpenAiAssistant?: (prompt: string) => void;
}

type TicketPriority = "low" | "medium" | "high" | "critical";

interface TicketItem {
  id: string;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: "open" | "in_progress" | "resolved";
  createdAt: string;
  aiDiagnosis: string;
}

export const SupportTicketModal: React.FC<SupportTicketModalProps> = ({
  isOpen,
  onClose,
  language = "ar",
  onOpenAiAssistant,
}) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("technical");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedTicketId, setCopiedTicketId] = useState<string | null>(null);
  const [nameError, setNameError] = useState("");

  // Saved Tickets in state/localStorage
  const [tickets, setTickets] = useState<TicketItem[]>(() => {
    try {
      const saved = localStorage.getItem("fgom21_support_tickets_v1");
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [
      {
        id: "#TICKET-2026-8941",
        subject: "استفسار عن ربط خادم n8n وتفعيل الـ Task Runners",
        category: "automation",
        priority: "medium",
        status: "resolved",
        createdAt: new Date().toLocaleDateString("ar-SA"),
        aiDiagnosis:
          "تم تشخيص الطلب: ينبغي تفعيل N8N_RUNNERS_MODE=internal في Dockerfile لضمان التجاوب السريع على السيرفر السحابي.",
      },
    ];
  });

  const [activeTicket, setActiveTicket] = useState<TicketItem | null>(tickets[0] || null);

  if (!isOpen) return null;

  const isEn = language === "en";

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError("");

    const cleanName = fullName.trim();
    const nameWords = cleanName.split(/\s+/).filter(Boolean);
    if (nameWords.length < 2) {
      setNameError(
        isEn
          ? "Please enter your full dual name (First Name & Last Name, e.g. Mohammed Al-Yousef)"
          : "يرجى كتابة اسم العميل الثنائي كاملاً (الاسم الأول واسم العائلة، مثل: محمد يوسف)"
      );
      return;
    }

    if (!subject.trim() || !description.trim() || !email.trim()) return;

    setIsSubmitting(true);

    try {
      // Send real POST call to Nodemailer support endpoint /api/support/ticket
      const res = await fetch("/api/support/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: cleanName,
          customer_email: email.trim(),
          subject: subject.trim(),
          message: description.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      const generatedTicketId = data.ticket_number || data.ticketId || `#TICKET-2026-${Math.floor(1000 + Math.random() * 9000)}`;

      const newTicket: TicketItem = {
        id: generatedTicketId,
        subject: `${cleanName} — ${subject.trim()}`,
        category,
        priority: (data.priority?.toLowerCase() as TicketPriority) || priority,
        status: "in_progress",
        createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "ar-SA"),
        aiDiagnosis: data.suggested_solution || data.summary || "تم استلام التذكرة بنجاح وإرسال إيصال التأكيد عبر البريد الإلكتروني.",
      };

      const updated = [newTicket, ...tickets];
      setTickets(updated);
      try {
        localStorage.setItem("fgom21_support_tickets_v1", JSON.stringify(updated));
      } catch (_) {}

      setActiveTicket(newTicket);
      setSubject("");
      setDescription("");
      setIsSubmitting(false);

      if (onOpenAiAssistant) {
        const prompt = `لقد قمت بإنشاء تذكرة دعم فني جديدة باسم العميل الثنائي (${cleanName}) برقم التذكرة (${generatedTicketId}):
اسم العميل: ${cleanName}
البريد الإلكتروني: ${email.trim()}
الموضوع: ${subject.trim()}
التصنيف: ${category}
الرسالة: ${description.trim()}
يرجى مخاطبة العميل باسمه الثنائي وتوليد حل وقالب كود مصحح فوراً.`;
        onClose();
        onOpenAiAssistant(prompt);
      }
    } catch (err) {
      setIsSubmitting(false);
    }
  };

  const handleCopyTicket = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedTicketId(id);
    setTimeout(() => setCopiedTicketId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-neutral-900 border border-neutral-800 shadow-2xl overflow-hidden"
        dir={isEn ? "ltr" : "rtl"}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>{isEn ? "AI Automated Support & Ticket System" : "وكيل الدعم الفني وتوليد تذاكر الصيانة الذكية"}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  #TICKET AI
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                {isEn
                  ? "Generate instant support tickets, track resolution status, and get automated AI diagnosis."
                  : "إنشاء وتتبع تذاكر الدعم البرمجي تلقائياً مع الحصول على تشخيص فوري ومباشر من الذكاء الاصطناعي."}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Form (7 cols): Create Ticket */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
              <h3 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? "Create New Support Ticket" : "إنشاء تذكرة دعم فني جديدة (#TICKET)"}</span>
              </h3>
              <p className="text-xs text-neutral-400 mb-4">
                {isEn
                  ? "Fill in your issue details to generate an official tracking ticket number and AI solution."
                  : "اكتب تفاصيل الاستفسار أو المشكلة ليتم توليد رقم تذكرة رسمية وحلها عبر الذكاء الاصطناعي."}
              </p>

              <form onSubmit={handleCreateTicket} className="space-y-3">
                {nameError && (
                  <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{nameError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      {isEn ? "Full Dual Customer Name (Required)" : "اسم العميل الثنائي (الاسم الأول واسم العائلة):"}
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (nameError) setNameError("");
                      }}
                      placeholder={isEn ? "e.g., Mohammed Al-Yousef" : "مثال: محمد يوسف أو أحمد المحمد"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      {isEn ? "Customer Email (For Confirmation)" : "البريد الإلكتروني لتأكيد البريد والرد:"}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isEn ? "e.g., fgom900@gmail.com" : "مثال: fgom900@gmail.com"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    {isEn ? "Ticket Subject" : "عنوان المشكلة أو الطلب:"}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={isEn ? "e.g., Error deploying n8n server on Render" : "مثال: خطأ في ربط خادم n8n أو تعثر الـ API..."}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      {isEn ? "Category" : "التصنيف:"}
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-200 text-xs focus:outline-none focus:border-emerald-500"
                    >
                      <option value="technical">مشكلة تقنية / سيرفر</option>
                      <option value="automation">أتمتة المسارات (n8n)</option>
                      <option value="security">أمان وفحص OWASP</option>
                      <option value="vscode">استوديو VS Code</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      {isEn ? "Priority" : "درجة الأهمية:"}
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TicketPriority)}
                      className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-200 text-xs focus:outline-none focus:border-emerald-500"
                    >
                      <option value="low">منخفضة (Low)</option>
                      <option value="medium">متوسطة (Medium)</option>
                      <option value="high">عالية (High)</option>
                      <option value="critical">طوارئ أمنية (Critical)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    {isEn ? "Detailed Description" : "وصف تفصيلي وسجلات الخطأ:"}
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={isEn ? "Paste error logcat or describe what happened..." : "اكتب التفاصيل أو انسخ كود الخطأ ليتم تحليله واستخراج العلاج البرمجي..."}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs focus:outline-none focus:border-emerald-500 transition-colors resize-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !subject.trim() || !description.trim()}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-950/40"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isEn ? "Generating Ticket & AI Diagnosis..." : "جاري إنشاء التذكرة والتشخيص..."}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{isEn ? "Generate Support Ticket (#TICKET)" : "إنشاء رقم التذكرة والحل الذكي"}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Right Column (5 cols): Active & Previous Tickets List */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
              <h3 className="text-sm font-bold text-white mb-2 flex items-center justify-between">
                <span>{isEn ? "My Active Tickets" : "قائمة التذاكر المسجلة"}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-900 text-emerald-400 font-mono">
                  {tickets.length} تذاكر
                </span>
              </h3>

              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveTicket(t)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      activeTicket?.id === t.id
                        ? "bg-emerald-500/10 border-emerald-500/30 text-white"
                        : "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700 text-neutral-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyTicket(t.id);
                        }}
                        className="text-xs font-mono font-bold text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <span>{t.id}</span>
                        {copiedTicketId === t.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3 text-neutral-400" />
                        )}
                      </button>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300">
                        {t.status === "resolved" ? "تم الحل ✅" : "جاري المعالجة ⚡"}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold truncate mb-1">{t.subject}</h4>
                    <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                      {t.aiDiagnosis}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Troubleshooting Action */}
            {activeTicket && (
              <div className="p-4 rounded-2xl bg-neutral-950 border border-emerald-500/20 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <Bot className="w-4 h-4" />
                  <span>التشخيص الذكي لـ ({activeTicket.id})</span>
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  {activeTicket.aiDiagnosis}
                </p>
                <button
                  onClick={() => {
                    const prompt = `أريد متابعة التذكرة رقم (${activeTicket.id}): ${activeTicket.subject}. يرجى تقديم كود تصحيحي شامل ومفصل بالعربية.`;
                    onClose();
                    onOpenAiAssistant?.(prompt);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>مناقشة الحل وحل المشكلة في الشات</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
