import React, { useState } from "react";
import {
  X,
  ExternalLink,
  Github,
  Code2,
  Cpu,
  ShieldCheck,
  Zap,
  Globe,
  Database,
  Workflow,
  Sparkles,
  Lock,
  UserCheck,
  CheckCircle2,
  Copy,
  Check,
  Terminal,
  Layers,
  HelpCircle,
} from "lucide-react";

interface EcosystemLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  onOpenSandbox?: () => void;
  onOpenAgent?: () => void;
  onOpenSecurity?: () => void;
  onOpenGitHub?: () => void;
  onOpenFlowMap?: () => void;
  onOpenDatabase?: () => void;
}

export const EcosystemLinksModal: React.FC<EcosystemLinksModalProps> = ({
  isOpen,
  onClose,
  language = "ar",
  onOpenSandbox,
  onOpenAgent,
  onOpenSecurity,
  onOpenGitHub,
  onOpenFlowMap,
  onOpenDatabase,
}) => {
  const [activeTab, setActiveTab] = useState<"ecosystem" | "privacy" | "about" | "faq">("ecosystem");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  if (!isOpen) return null;

  const isEn = language === "en";

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const ecosystemItems = [
    {
      id: "main-platform",
      title: isEn ? "FGOM21 AI Core Platform" : "منصة FGOM21 AI الرئيسية (الواجهة والسيرفر الموحد)",
      desc: isEn
        ? "Unified AI Software Engineering Platform with multi-model streaming, Arcjet security, and WebContainer sandbox."
        : "المحيط البرمجي الشامل لتطوير البرمجيات مع معالجة تدفق الذكاء الاصطناعي ودرع Arcjet وبيئة التشغيل المباشرة.",
      url: "https://fgom21-ai-7jgc.onrender.com/",
      localUrl: "http://localhost:3001/",
      githubRepo: "https://github.com/FGOM21/FGOM-21_AI",
      badge: isEn ? "Core Platform" : "الخدمة الرئيسية",
      color: "emerald",
      icon: Cpu,
    },
    {
      id: "vscode-isolated",
      title: isEn ? "FGOM21 VS Code Web Studio (Isolated Repo)" : "استوديو الأكواد VS Code Web (المستودع المعزول)",
      desc: isEn
        ? "Dedicated standalone VS Code Web studio repository pre-configured with Dockerfile & Render specifications."
        : "خادم ومحرر الأكواد المعزول الجاهز للنشر المباشر بكامل قدرات وإضافات محرر VS Code السحابي.",
      url: "https://vscode.dev",
      githubRepo: "https://github.com/FGOM21/FGOM-21-VS-Code-",
      action: onOpenSandbox,
      badge: isEn ? "Code Studio" : "استوديو الكود",
      color: "blue",
      icon: Code2,
    },
    {
      id: "n8n-isolated",
      title: isEn ? "FGOM21 n8n Automation Engine (Isolated Repo)" : "خادم أتمتة المسارات n8n (المستودع المعزول)",
      desc: isEn
        ? "Dedicated n8n Workflow Automation repository with Task Runners & Native Python Runner execution."
        : "مستودع أتمتة المسارات ومحرك الربط المباشر مع دعم تشغيل سكربتات بايثون وJavaScript المعزولة.",
      url: "https://n8n.io",
      githubRepo: "https://github.com/FGOM21/FGOM-21-n8n-",
      action: onOpenFlowMap,
      badge: isEn ? "Workflow Engine" : "محرك الأتمتة",
      color: "amber",
      icon: Workflow,
    },
    {
      id: "security-audit",
      title: isEn ? "OWASP Security Audit & SAST Scanner" : "فاحص الأمان وجودة الأكواد معايير OWASP Top 10",
      desc: isEn
        ? "Hybrid Python + AI vulnerability detection for SQLi, XSS, HSTS, and encryption hardening."
        : "فاحص امني هجين يكتشف ثغرات الأكواد وحقن SQL وXSS وضعف التشفير مع تقديم حلول مصححة فورية.",
      action: onOpenSecurity,
      badge: isEn ? "Security Shield" : "درع الأمان",
      color: "red",
      icon: ShieldCheck,
    },
    {
      id: "autonomous-agent",
      title: isEn ? "Autonomous Software Architect Agent" : "باني وهائل الوكلاء الذاتيين (Autonomous Agent)",
      desc: isEn
        ? "Deconstructs prompts, builds folder hierarchies, and generates complete multi-file projects instantly."
        : "وكيل برمجي تفاعلي يقوم بهندسة بنية المشاريع وتوليد جميع الملفات المكونة للمشروع وإدارتها تلقائياً.",
      action: onOpenAgent,
      badge: isEn ? "Autonomous AI" : "الوكيل الذاتي",
      color: "teal",
      icon: Sparkles,
    },
    {
      id: "github-inspector",
      title: isEn ? "GitHub Repository Inspector & Code Pusher" : "محلل ومفتش مستودعات GitHub المباشر",
      desc: isEn
        ? "Inspects tree architecture, reads READMEs, runs security audits, and pushes commits seamlessly."
        : "يقرأ بنية مستودعات GitHub وشجرة ملفاتها ويعرض إحصائياتها مع إمكانية تحديثها وإضافة التعديلات.",
      action: onOpenGitHub,
      githubRepo: "https://github.com/FGOM21/FGOM-21_AI",
      badge: isEn ? "GitHub Integration" : "تكامل Git",
      color: "violet",
      icon: Github,
    },
    {
      id: "db-assistant",
      title: isEn ? "Database Schema Builder & JWT Auth Generator" : "مساعد قواعد البيانات وتصاميم الهياكل (Schemas)",
      desc: isEn
        ? "Visual SQL builder for PostgreSQL, MySQL, Supabase, Prisma, and JWT token authentication code."
        : "مصمم ومولد جداول قواعد البيانات العلاقاتية والأمان لـ Supabase, PostgreSQL, Prisma مع كود التشفير.",
      action: onOpenDatabase,
      badge: isEn ? "Database Hub" : "قواعد البيانات",
      color: "cyan",
      icon: Database,
    },
    {
      id: "flow-map",
      title: isEn ? "Interactive Architecture & Flow Map" : "مخطط البنية والمسارات التفاعلية (Interactive FlowMap)",
      desc: isEn
        ? "Visual node graph mapping frontend pages, backend REST APIs, and database models interactively."
        : "خريطة تفاعلية بالرسوم لعرض تدفق الصفحات والـ APIs ونماذج البيانات داخل التطبيقات بشكل بصري.",
      action: onOpenFlowMap,
      badge: isEn ? "Architecture Visualizer" : "خريطة البنية",
      color: "indigo",
      icon: Layers,
    },
    {
      id: "code-sandbox",
      title: isEn ? "WebContainer Live Code Execution Sandbox" : "بيئة المعاينة وتجربة الأكواد الحية (Sandbox)",
      desc: isEn
        ? "Zero-install browser execution for HTML, Tailwind CSS, JavaScript, and React components."
        : "منصة تشغيل فورية داخل المتصفح لتجربة واجهات HTML وJS وReact مع نافذة التنبيهات والمعاينة الحية.",
      action: onOpenSandbox,
      badge: isEn ? "Live Playground" : "التشغيل المباشر",
      color: "pink",
      icon: Terminal,
    },
    {
      id: "multi-ai-engine",
      title: isEn ? "Multi-Engine AI Failover Pipeline" : "محرك الذكاء الاصطناعي متعدد الموردين مع التوليد السريع",
      desc: isEn
        ? "Automatic failover across NVIDIA NIM, Groq LPUs, Cloudflare Workers AI, and Google Gemini."
        : "نظام تحويل تلقائي احتياطي ذكي لضمان استمرارية الاستجابة وبأعلى سرعة مع حماية ضد انقطاع المفاتيح.",
      url: "https://fgom21-ai-7jgc.onrender.com/api/health",
      badge: isEn ? "AI Orchestrator" : "موجّه الذكاء",
      color: "orange",
      icon: Zap,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-neutral-900 border border-neutral-800 shadow-2xl overflow-hidden"
        dir={isEn ? "ltr" : "rtl"}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                {isEn ? "FGOM21 AI Ecosystem & Transparency Hub" : "منظومة FGOM21 AI - مركز الخدمات والمستودعات والشفافية"}
              </h2>
              <p className="text-xs text-neutral-400">
                {isEn
                  ? "Direct access to standalone services, open repositories, zero-DB privacy specs, and guides."
                  : "دليل الخدمات المعزولة، روابط المستودعات المفتوحة، سياسة الخصوصية، والتوثيق التقني الشامل."}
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

        {/* Mode Tabs Navigation */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-neutral-800/80 bg-neutral-950/40 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab("ecosystem")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "ecosystem"
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-950/30"
                : "bg-neutral-800/50 border border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>{isEn ? "10 Ecosystem Links & Repos" : "الروابط والمستودعات الـ 10"}</span>
          </button>

          <button
            onClick={() => setActiveTab("privacy")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "privacy"
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-950/30"
                : "bg-neutral-800/50 border border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>{isEn ? "Zero-DB Privacy & Trust" : "الأمان والخصوصية Zero-DB"}</span>
          </button>

          <button
            onClick={() => setActiveTab("about")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "about"
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-950/30"
                : "bg-neutral-800/50 border border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>{isEn ? "About Founder & Vision" : "عن المطور والمنصة (FGOM21)"}</span>
          </button>

          <button
            onClick={() => setActiveTab("faq")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "faq"
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-950/30"
                : "bg-neutral-800/50 border border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{isEn ? "FAQ & Business Model" : "نموذج العمل والأسئلة الشائعة"}</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === "ecosystem" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ecosystemItems.map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between p-4 rounded-2xl bg-neutral-950 border border-neutral-800/90 hover:border-neutral-700/80 transition-all group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-emerald-400 group-hover:scale-105 transition-transform">
                            <ItemIcon className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            {item.badge}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-white mb-1 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-neutral-400 leading-relaxed mb-3">
                        {item.desc}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-900">
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isEn ? "Live Link" : "الرابط المباشر"}</span>
                        </a>
                      )}

                      {item.githubRepo && (
                        <a
                          href={item.githubRepo}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 text-xs font-medium transition-colors"
                        >
                          <Github className="w-3.5 h-3.5" />
                          <span>{isEn ? "GitHub Repo" : "المستودع الرسمي"}</span>
                        </a>
                      )}

                      {item.action && (
                        <button
                          onClick={() => {
                            onClose();
                            item.action?.();
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5 text-amber-400" />
                          <span>{isEn ? "Launch Tool" : "تشغيل الأداة محلياً"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-neutral-950 border border-emerald-500/20 space-y-3">
                <div className="flex items-center gap-3">
                  <Lock className="w-6 h-6 text-emerald-400" />
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {isEn ? "Zero-Database Architecture & Data Privacy" : "معمارية الخصوصية الصارمة (Zero-Database Architecture)"}
                    </h3>
                    <p className="text-xs text-neutral-400">
                      {isEn ? "Complete end-to-end user privacy guaranteed." : "ضمان الحماية والخصوصية المطلقة لبيانات ومشاريع المطورين."}
                    </p>
                  </div>
                </div>
                <div className="space-y-2 text-xs text-neutral-300 leading-relaxed pt-2 border-t border-neutral-900">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      {isEn
                        ? "No Chat History Stored on External Servers: All sessions and prompt histories are stored exclusively in your local browser storage (localStorage)."
                        : "عدم تخزين المحادثات سحابياً: تُحفظ جميع الجلسات والمشاريع محلياً في متصفحك الخاص فقط (localStorage) ولا تلمس أي قاعدة بيانات خارجية."}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      {isEn
                        ? "API Keys Encrypted Client-side: Your custom LLM API keys (Gemini, Groq, OpenRouter) are kept strictly in browser memory."
                        : "تشفير المفاتيح محلياً: مفاتيحك الخاصة (API Keys) تظل محفوطة في متصفحك فقط ولا يُعاد إرسالها أو تخزينها على السيرفر."}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      {isEn
                        ? "Arcjet Security Filter Protection: All Express backend streams are shielded with Arcjet SQLi, XSS, and bot detection filters."
                        : "حماية متقدمة بدرع Arcjet: يتم فحص وحماية اتصالات الخادم ضد هجمات SQLi وXSS عبر محرك Arcjet المباشر."}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "about" && (
            <div className="p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 text-xl">
                  FG21
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isEn ? "FGOM21 Platform & Founder" : "عن المنصة والمطور (Mohammed Yousef / FGOM21)"}
                  </h3>
                  <p className="text-xs text-neutral-400">
                    {isEn ? "Arabic AI Software Engineering Platform Founder & Architect" : "تطوير وهندسة: محمد يوسف (FGOM21)"}
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {isEn
                  ? "FGOM21 AI is built to empower software engineers with specialized Arabic/English AI workflows, automated code sandboxing, n8n pipeline orchestration, security SAST auditing, and seamless full-stack application lifecycle tools."
                  : "تم بناء منصة FGOM21 AI لتمكين مهندسي ومطوري البرمجيات في العالم العربي عبر بيئة هندسية شاملة تجمع بين الذكاء الاصطناعي التدفقي، استوديو الأكواد السحابي، أتمتة المسارات، وفحص الأمان الهجين."}
              </p>
            </div>
          )}

          {activeTab === "faq" && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
                <h4 className="text-sm font-bold text-white mb-1">
                  {isEn ? "Is the FGOM21 AI platform free to use?" : "هل المنصة مجانية للاستخدام؟"}
                </h4>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {isEn
                    ? "Yes! FGOM21 AI provides built-in multi-model AI fallbacks, code sandbox execution, and developer tools completely free of charge. You can also supply your own API keys for unlimited usage."
                    : "نعم! المنصة توفر وصولاً مجانياً كاملاً للمطورين مع دعم محركات الذكاء التلقائية واستوديو الأكواد وأدوات الأمان. كما يمكنك إضافة مفاتيحك الخاصة لاستخدام غير محدود."}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
                <h4 className="text-sm font-bold text-white mb-1">
                  {isEn ? "How are external services like VS Code and n8n integrated?" : "كيف يتم ربط خوادم VS Code و n8n المستقلة؟"}
                </h4>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {isEn
                    ? "Each service runs either as a dedicated microservice repository or inside embedded web containers, allowing 1-click execution without port conflicts."
                    : "تعمل الخدمات إما كمستودعات معزولة ومستقلة أو محاطة بواجهات تفاعلية مباشرة داخل المنصة لضمان الاستقرار وسهولة الاستخدام."}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
