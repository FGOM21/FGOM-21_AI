import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  X,
  Cpu,
  Key,
  Check,
  Shield,
  Info,
  Sparkles,
  Terminal,
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Zap,
  Bot,
  Layers,
  Globe,
  Cloud,
  Binary,
  Headphones,
  Send,
  MessageSquare,
  HelpCircle,
  Lock,
  Upload,
  Image,
  RotateCcw,
  ServerOff,
  Star,
  GitFork,
  GitBranch,
  Copy,
  Code2,
  ArrowRight,
  ArrowLeft,
  Search,
  Menu,
  Download,
  HardDrive,
  FileText,
  LogOut,
  Sun,
  Moon,
  ChevronDown,
} from "lucide-react";
import { AppSettings, ModelInfo, AIProviderId, CustomApiKeys, ChatSession } from "../types";
import { AI_PROVIDERS } from "../data/providers";
import { WORLD_LANGUAGES, getSavedWorldLanguage, saveWorldLanguage } from "../data/languages";
import { StorySection } from "./StorySection";
import { BrandLogo, getStoredCustomLogo, setStoredCustomLogo } from "./BrandLogo";
import {
  exportAllSessionsBackup,
  exportAllSessionsMarkdown,
  parseSessionsBackup,
  generateRecoveryCode60,
  getSavedRecoveryCode,
  saveRecoveryCodeLocally,
  deriveVaultIdFromCode,
  encryptSessionsWithCode,
  decryptSessionsWithCode,
} from "../utils/storage";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  models: ModelInfo[];
  healthStatus: { hasGeminiKey: boolean; hasCloudflareKey: boolean } | null;
  sessions?: ChatSession[];
  onRestoreSessions?: (sessions: ChatSession[], mode: "merge" | "replace") => void;
  onExitToHome?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  models,
  healthStatus,
  sessions = [],
  onRestoreSessions,
  onExitToHome,
}) => {
  const [selectedProvider, setSelectedProvider] = useState<string>(
    settings.selectedProvider || "builtin"
  );
  const [apiKeys, setApiKeys] = useState<CustomApiKeys>(settings.apiKeys || {});
  const [activeCustomModel, setActiveCustomModel] = useState<string>(
    settings.activeCustomModel || ""
  );
  const [preferredModel, setPreferredModel] = useState(settings.preferredModel);
  const [developerModeDefault, setDeveloperModeDefault] = useState(settings.developerModeDefault);
  const [cfAccountId, setCfAccountId] = useState(
    settings.cfAccountId || settings.apiKeys?.cloudflareAccountId || ""
  );
  const [customSystemPrompt, setCustomSystemPrompt] = useState(settings.customSystemPrompt || "");

  // Active Tab: Keys, Appearance & Language, Backups, GitHub Repo, Support, Site Policy, or Founder Story
  const [activeTab, setActiveTab] = useState<"keys" | "appearance" | "backup" | "repo" | "support" | "privacy" | "story">("keys");
  const [worldLang, setWorldLang] = useState<string>(() => getSavedWorldLanguage() || (settings.language === "en" ? "en" : "ar"));
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [backupFeedback, setBackupFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [generatedCode60, setGeneratedCode60] = useState<string>(() => getSavedRecoveryCode());
  const [copiedCode60, setCopiedCode60] = useState(false);
  const [restoreCodeInput, setRestoreCodeInput] = useState("");
  const [isSyncingCode, setIsSyncingCode] = useState(false);
  const [isRestoringCode, setIsRestoringCode] = useState(false);
  const [language, setLanguage] = useState<"ar" | "en">(settings.language === "en" ? "en" : "ar");
  const isEn = language === "en";
  const [theme, setTheme] = useState<"dark" | "light">(settings.theme === "light" ? "light" : "dark");

  useEffect(() => {
    setTheme(settings.theme === "light" ? "light" : "dark");
  }, [settings.theme]);

  const handleToggleTheme = (nextTheme: "dark" | "light") => {
    setTheme(nextTheme);
    document.documentElement.classList.toggle("theme-light", nextTheme === "light");
    onSaveSettings({ ...settings, theme: nextTheme });
  };
  const [settingsSearch, setSettingsSearch] = useState("");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [copiedClone, setCopiedClone] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [repoInfo, setRepoInfo] = useState<{
    stars: number;
    forks: number;
    watchers: number;
    openIssues: number;
    language: string;
    defaultBranch: string;
    updatedAt: string;
    description: string;
  } | null>(null);
  const [repoLoading, setRepoLoading] = useState(false);

  const handleToggleLanguage = (nextLang: "ar" | "en") => {
    setLanguage(nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dir = nextLang === "en" ? "ltr" : "rtl";
    onSaveSettings({ ...settings, language: nextLang, aiLanguage: "auto" });
  };

  useEffect(() => {
    if (!isOpen || activeTab !== "repo" || repoInfo || repoLoading) return;
    setRepoLoading(true);
    fetch("https://api.github.com/repos/FGOM21/FGOM-21_AI")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.stargazers_count === "number") {
          setRepoInfo({
            stars: data.stargazers_count,
            forks: data.forks_count ?? 0,
            watchers: data.subscribers_count ?? data.watchers_count ?? 0,
            openIssues: data.open_issues_count ?? 0,
            language: data.language || "TypeScript",
            defaultBranch: data.default_branch || "main",
            updatedAt: data.updated_at ? new Date(data.updated_at).toLocaleDateString(isEn ? "en-US" : "ar-SA") : "",
            description: data.description || "",
          });
        }
      })
      .catch(() => {})
      .finally(() => setRepoLoading(false));
  }, [isOpen, activeTab, repoInfo, repoLoading, isEn]);
  const [customLogoNotice, setCustomLogoNotice] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("حجم ملف الشعار كبير جداً. يرجى اختيار صورة أقل من 2 ميغابايت.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setStoredCustomLogo(dataUrl);
      setCustomLogoNotice("تم اعتماد وتطبيق شعارك الخاص بنجاح على كامل الموقع!");
      setTimeout(() => setCustomLogoNotice(null), 3000);
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogo = () => {
    setStoredCustomLogo(null);
    setCustomLogoNotice("تمت استعادة الشعار الافتراضي للموقع بنجاح!");
    setTimeout(() => setCustomLogoNotice(null), 3000);
  };

  // Key visibility toggles
  const [showKey, setShowKey] = useState(false);

  // Testing Key State
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [savedSuccess, setSavedSuccess] = useState(false);

  // Live @earendil-works/pi-ai Model Catalog & OpenRouter OAuth PKCE State
  const [piCatalog, setPiCatalog] = useState<{
    engine: string;
    version: string;
    totalModels: number;
    providers: Record<
      string,
      {
        id: string;
        modelCount: number;
        defaultModel: string;
        models: Array<{ id: string; name: string; nameEn?: string; tag: string; tagEn: string; reasoning?: boolean }>;
      }
    >;
  } | null>(null);
  const [modelSearchQuery, setModelSearchQuery] = useState("");
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false);

  useEffect(() => {
    if (!isOpen || piCatalog) return;
    fetch("/api/pi-ai/catalog")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.providers) setPiCatalog(data);
      })
      .catch(() => {});
  }, [isOpen, piCatalog]);

  // Handle OpenRouter OAuth PKCE callback if returning with ?or_oauth=1&code=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const isOrOAuth = params.get("or_oauth") === "1";
    if (!code || !isOrOAuth) return;
    const verifier = sessionStorage.getItem("fgom21_or_pkce_verifier") || "";
    if (!verifier) return;
    sessionStorage.removeItem("fgom21_or_pkce_verifier");
    setIsConnectingOAuth(true);
    fetch("/api/auth/openrouter/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, codeVerifier: verifier }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && data?.key) {
          const nextKeys = { ...(settings.apiKeys || {}), openrouter: data.key };
          setApiKeys(nextKeys);
          setSelectedProvider("openrouter");
          onSaveSettings({
            ...settings,
            selectedProvider: "openrouter",
            apiKeys: nextKeys,
          });
          setTestResult({
            ok: true,
            message: isEn
              ? "Connected OpenRouter via OAuth successfully! Key saved locally in your browser."
              : "تم ربط OpenRouter بضغطة زر عبر OAuth بنجاح! حُفظ المفتاح محلياً في متصفحك فقط.",
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsConnectingOAuth(false);
        const cleanUrl = `${window.location.origin}${window.location.pathname}${window.location.hash || ""}`;
        window.history.replaceState({}, document.title, cleanUrl);
      });
  }, []);

  const handleOpenRouterOAuth = async () => {
    try {
      setIsConnectingOAuth(true);
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const verifier = btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      sessionStorage.setItem("fgom21_or_pkce_verifier", verifier);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      const callbackUrl = `${window.location.origin}/?or_oauth=1#app`;
      window.location.href = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(callbackUrl)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256`;
    } catch {
      setIsConnectingOAuth(false);
    }
  };

  // Support Ticket Form State
  const [ticketName, setTicketName] = useState("");
  const [ticketSubject, setTicketSubject] = useState("مشكلة تقنية في تشغيل الكود");
  const [ticketContact, setTicketContact] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);
  const [isSendingTicket, setIsSendingTicket] = useState(false);

  const handleSendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketMessage.trim() || !ticketContact.trim()) return;

    setIsSendingTicket(true);

    // Primary: Submit via server backend (relays to Formspree xdearyyg)
    try {
      const res = await fetch("/api/support/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ticketName,
          email: ticketContact,
          subject: ticketSubject,
          message: ticketMessage,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setTicketSuccess(data.ticketId || "TKT-" + Date.now().toString().slice(-6));
        setTicketMessage("");
        setTicketName("");
        setTicketContact("");
        setIsSendingTicket(false);
        return;
      }
    } catch (_) {}

    // Fallback: Direct Formspree AJAX submission from browser
    try {
      const ticketId = "TKT-" + Date.now().toString().slice(-6) + "-" + Math.floor(100 + Math.random() * 900);
      const fsRes = await fetch("https://formspree.io/f/xdearyyg", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          name: ticketName || "مستخدم FGOM21 AI",
          email: ticketContact,
          subject: ticketSubject,
          message: ticketMessage,
          ticketId,
          _subject: `[FGOM21 AI Support] ${ticketSubject} — ${ticketId}`,
        }),
      });

      if (fsRes.ok) {
        setTicketSuccess(ticketId);
        setTicketMessage("");
        setTicketName("");
        setTicketContact("");
      } else {
        const errData = await fsRes.json().catch(() => ({}));
        alert(errData.error || "تعذر إرسال التذكرة إلى Formspree. يرجى التأكد من صحة البريد الإلكتروني.");
      }
    } catch (err) {
      alert("تعذر الاتصال بخدمة Formspree. تحقق من الاتصال بالإنترنت ثم أعد المحاولة.");
    } finally {
      setIsSendingTicket(false);
    }
  };

  if (!isOpen) return null;

  const currentProviderDef =
    AI_PROVIDERS.find((p) => p.id === selectedProvider) || AI_PROVIDERS[0];

  // Helper to get key for current provider
  const getCurrentKey = (): string => {
    if (selectedProvider === "gemini") return apiKeys.gemini || "";
    if (selectedProvider === "openai") return apiKeys.openai || "";
    if (selectedProvider === "groq") return apiKeys.groq || "";
    if (selectedProvider === "deepseek") return apiKeys.deepseek || "";
    if (selectedProvider === "anthropic") return apiKeys.anthropic || "";
    if (selectedProvider === "openrouter") return apiKeys.openrouter || "";
    if (selectedProvider === "mistral") return apiKeys.mistral || "";
    if (selectedProvider === "cloudflare") return apiKeys.cloudflareToken || settings.cfApiToken || "";
    return "";
  };

  const updateCurrentKey = (value: string) => {
    setTestResult(null);
    setApiKeys((prev) => {
      const updated = { ...prev };
      if (selectedProvider === "gemini") updated.gemini = value;
      else if (selectedProvider === "openai") updated.openai = value;
      else if (selectedProvider === "groq") updated.groq = value;
      else if (selectedProvider === "deepseek") updated.deepseek = value;
      else if (selectedProvider === "anthropic") updated.anthropic = value;
      else if (selectedProvider === "openrouter") updated.openrouter = value;
      else if (selectedProvider === "mistral") updated.mistral = value;
      else if (selectedProvider === "cloudflare") updated.cloudflareToken = value;
      return updated;
    });
  };

  // Test the entered key
  const handleTestKey = async () => {
    const key = getCurrentKey().trim();
    if (!key && selectedProvider !== "builtin") {
      setTestResult({
        ok: false,
        message: "يرجى كتابة أو لصق مفتاح API أولاً لتتمكن من فحصه.",
      });
      return;
    }

    setIsTestingKey(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: selectedProvider,
          apiKey: key,
          accountId: cfAccountId.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.ok) {
        setTestResult({
          ok: true,
          message: data.message || "المفتاح صالح وشغال بنجاح مع الذكاء الاصطناعي!",
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || "المفتاح غير صالح أو لم يتم تفعيله بعد.",
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: "تعذر الاتصال بالخادم لفحص المفتاح. تحقق من الاتصال.",
      });
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleSave = () => {
    const chosenModel =
      activeCustomModel || currentProviderDef.defaultModel || preferredModel;

    onSaveSettings({
      ...settings,
      selectedProvider: selectedProvider as AIProviderId,
      apiKeys: {
        ...apiKeys,
        cloudflareAccountId: cfAccountId.trim(),
      },
      activeCustomModel: chosenModel,
      preferredModel,
      developerModeDefault,
      cfAccountId: cfAccountId.trim(),
      cfApiToken: apiKeys.cloudflareToken || settings.cfApiToken || "",
      customSystemPrompt: customSystemPrompt.trim(),
    });

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 800);
  };

  const renderProviderIcon = (providerId: string) => {
    switch (providerId) {
      case "builtin":
        return (
          <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </span>
        );
      case "gemini":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#4285F4]/15 border border-[#4285F4]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#4285F4]" fill="currentColor">
              <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
            </svg>
          </span>
        );
      case "openai":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#10A37F]/15 border border-[#10A37F]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#10A37F]" fill="currentColor">
              <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07zM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.65zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.85-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.68 8.1v-5.68a.79.79 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08L8.7 5.46a.8.8 0 0 0-.39.68v6.72zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3z" />
            </svg>
          </span>
        );
      case "groq":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#F55036]/15 border border-[#F55036]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#F55036]" fill="currentColor">
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
          </span>
        );
      case "deepseek":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#4D6BFE]/15 border border-[#4D6BFE]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#4D6BFE]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M8 13c1.2 2 6.8 2 8 0M9.5 9.5h.01M14.5 9.5h.01" />
            </svg>
          </span>
        );
      case "anthropic":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#D97757]/15 border border-[#D97757]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#D97757]" fill="currentColor">
              <path d="M12 2l2.1 6.7L20.8 6l-4.5 5.4L22 14.5l-6.9.7L17 22l-5-4.9L7 22l1.9-6.8L2 14.5l5.7-3.1L3.2 6l6.7 2.7L12 2z" />
            </svg>
          </span>
        );
      case "openrouter":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#06B6D4]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="5" cy="12" r="2.5" />
              <circle cx="19" cy="6" r="2.5" />
              <circle cx="19" cy="18" r="2.5" />
              <path d="M7.5 11.2 16.5 7M7.5 12.8 16.5 17" />
            </svg>
          </span>
        );
      case "cloudflare":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#F38020]/15 border border-[#F38020]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#F38020]" fill="currentColor">
              <path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" />
            </svg>
          </span>
        );
      case "mistral":
        return (
          <span className="w-7 h-7 rounded-lg bg-[#FF7000]/15 border border-[#FF7000]/30 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FF7000]" fill="currentColor">
              <path d="M3 4h4v4H3V4zm14 0h4v4h-4V4zM3 10h4v4H3v-4zm7 0h4v4h-4v-4zm7 0h4v4h-4v-4zM3 16h4v4H3v-4zm14 0h4v4h-4v-4z" />
            </svg>
          </span>
        );
      default:
        return (
          <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4 text-emerald-400" />
          </span>
        );
    }
  };

  const currentKeyVal = getCurrentKey();
  const isCustomKeyActive = Boolean(currentKeyVal.trim());

  const modalTabs = [
    {
      id: "keys" as const,
      label: isEn ? "AI Keys" : "مفاتيح الذكاء",
      icon: Key,
      title: isEn ? "AI Providers & API Keys" : "إعدادات مزودي الذكاء الاصطناعي والمفاتيح",
      subtitle: isEn
        ? "Choose your default AI engine or connect your personal API key"
        : "اختر المزود الافتراضي وأدخل مفتاح API لتشغيل كافة الميزات البرمجية مباشرة",
      badge: "API Keys",
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      id: "appearance" as const,
      label: isEn ? "Appearance & Language" : "المظهر واللغة",
      icon: Globe,
      title: isEn ? "Appearance & Platform Languages" : "المظهر ولغات المنصة",
      subtitle: isEn
        ? "Switch between Day/Night themes and pick your preferred language"
        : "بدّل بين الوضع الصباحي والليلي واختر لغتك المفضلة",
      badge: "",
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      id: "backup" as const,
      label: isEn ? "Chat Backups" : "النسخ الاحتياطي",
      icon: HardDrive,
      title: isEn ? "Conversations Backup & Restore" : "النسخ الاحتياطي واستعادة المحادثات",
      subtitle: isEn
        ? "Export all your local conversations securely to JSON or Markdown and restore them anytime"
        : "صدّر جميع محادثاتك المحلية إلى ملف آمن على جهازك واستعدها أو ادمجها في أي وقت",
      badge: isEn ? "Local Backup" : "نسخ احتياطي",
      accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    },
    {
      id: "repo" as const,
      label: isEn ? "GitHub Repo" : "المستودع",
      icon: GitBranch,
      title: isEn ? "FGOM21 AI Open-Source Repository" : "مستودع مشروع FGOM21 AI على GitHub",
      subtitle: isEn
        ? "Full open-source repository overview, live stats, and architecture"
        : "استعراض المستودع الرسمي المفتوح المصدر، الإحصاءات الحية، وبنية المنصة بالكامل",
      badge: "Open Source",
      accent: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    },
    {
      id: "support" as const,
      label: isEn ? "Support" : "الدعم الفني",
      icon: Headphones,
      title: isEn ? "Technical Support Center" : "مركز الدعم والمساعدة الفنية",
      subtitle: isEn
        ? "Contact the developer or submit a support ticket directly"
        : "تواصل مع المطور أو أرسل تذكرة برمجية لمتابعة أي استفسار أو مشكلة فوراً",
      badge: isEn ? "Direct Support" : "دعم فني مباشر",
      accent: "text-teal-400 bg-teal-500/10 border-teal-500/20",
    },
    {
      id: "privacy" as const,
      label: isEn ? "Privacy" : "سياسة الموقع",
      icon: Shield,
      title: isEn ? "Site Policy & Data Protection" : "سياسة الموقع وحماية البيانات",
      subtitle: isEn
        ? "Zero-database privacy charter and code security standards"
        : "ميثاق الأمان وحفظ الخصوصية وحماية الأكواد وحقوق الملكية الفكرية",
      badge: isEn ? "Security" : "ميثاق الأمان",
      accent: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    },
    {
      id: "story" as const,
      label: isEn ? "About Us" : "من نحن",
      icon: Sparkles,
      title: isEn ? "About Us — Founder Profile" : "من نحن — التعريف بالمؤسس",
      subtitle: isEn
        ? "Mohammed Yousef (20) • Web Developer & Cybersecurity Enthusiast"
        : "محمد يوسف (20 سنة) • المؤسس • تخصص البرمجة وتطوير الويب وهاوي الأمن السيبراني",
      badge: isEn ? "About Us" : "من نحن",
      accent: "text-[#00E676] bg-emerald-500/10 border-emerald-500/20",
    },
  ];

  const currentTabInfo = modalTabs.find((t) => t.id === activeTab) || modalTabs[0];
  const CurrentTabIcon = currentTabInfo.icon;

  const sidebarGroups: Array<{
    heading: string;
    items: Array<(typeof modalTabs)[number]["id"]>;
  }> = [
    {
      heading: isEn ? "Platform & AI" : "المنصة والذكاء",
      items: ["keys", "appearance", "backup"],
    },
    {
      heading: isEn ? "Project & Open Source" : "المشروع والمجتمع",
      items: ["repo", "story"],
    },
    {
      heading: isEn ? "Security & Support" : "الأمان والدعم",
      items: ["privacy", "support"],
    },
  ];

  const normalizedSearch = settingsSearch.trim().toLowerCase();

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className={`fixed inset-0 z-50 flex w-screen h-screen bg-neutral-950 overflow-hidden ${isEn ? "text-left" : "text-right"}`}
    >
      <div
        id="settings-modal"
        className="bg-neutral-950 w-full h-full flex flex-col md:flex-row overflow-hidden"
      >
        {/* Desktop Sidebar Navigation (Clean Modern Settings Layout) */}
        <aside className={`hidden md:flex md:w-72 shrink-0 flex-col bg-[#0a0a0c] ${isEn ? "border-r" : "border-l"} border-neutral-800/80`}>
          {/* Back to App */}
          <div className="p-4 pb-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-neutral-200 hover:bg-neutral-900 hover:text-white transition-colors cursor-pointer"
            >
              {isEn ? <ArrowLeft className="w-4 h-4 text-neutral-400" /> : <ArrowRight className="w-4 h-4 text-neutral-400" />}
              <span>{isEn ? "Back to Platform" : "الرجوع إلى المنصة"}</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="px-4 pb-5">
            <div className="settings-search-pill flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-neutral-900/90 border border-neutral-800 focus-within:border-emerald-500/50 transition-colors">
              <Search className="w-4 h-4 text-neutral-500 shrink-0" />
              <input
                type="text"
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                placeholder={isEn ? "Search settings..." : "البحث في الإعدادات..."}
                className="settings-search-input w-full bg-transparent text-xs text-neutral-100 placeholder-neutral-500 outline-none border-none"
              />
            </div>
          </div>

          {/* Grouped Sidebar Navigation */}
          <nav className="flex-1 overflow-y-auto px-3.5 pb-6 space-y-6">
            {sidebarGroups.map((group) => {
              const visibleTabs = group.items
                .map((id) => modalTabs.find((t) => t.id === id))
                .filter((t): t is (typeof modalTabs)[number] => Boolean(t))
                .filter(
                  (t) =>
                    !normalizedSearch ||
                    t.label.toLowerCase().includes(normalizedSearch) ||
                    t.title.toLowerCase().includes(normalizedSearch) ||
                    t.subtitle.toLowerCase().includes(normalizedSearch)
                );

              if (visibleTabs.length === 0) return null;

              return (
                <div key={group.heading} className="space-y-1.5">
                  <div className="px-3 pb-1 text-[11px] font-extrabold tracking-wide text-neutral-500">
                    {group.heading}
                  </div>
                  {visibleTabs.map((tab) => {
                    const TabIcon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                          isActive
                            ? "settings-nav-active bg-neutral-800/95 border-neutral-700/80 text-white shadow-sm"
                            : "border-transparent text-neutral-400 hover:bg-neutral-900/80 hover:text-neutral-100"
                        }`}
                      >
                        <TabIcon className={`w-4 h-4 shrink-0 ${isActive ? "text-emerald-400" : "text-neutral-400"}`} />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* Sidebar Bottom: Clean Exit Button Only (Appearance & Language now has its own dedicated tab) */}
          {onExitToHome && (
            <div className="p-4 border-t border-neutral-800/80">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExitToHome();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 hover:text-red-200 text-xs font-bold transition-all border border-red-500/25 hover:border-red-500/45 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? "Exit to Home Page" : "خروج للصفحة الرئيسية"}</span>
              </button>
            </div>
          )}
        </aside>

        {/* Mobile Slide-Over Sidebar Drawer with Smooth Spring Animation */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <div className="fixed inset-0 z-50 md:hidden flex" dir={isEn ? "ltr" : "rtl"}>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="fixed inset-0 bg-black/75 backdrop-blur-xs"
                onClick={() => setMobileSidebarOpen(false)}
              />
              <motion.aside
                initial={{ x: isEn ? "-100%" : "100%" }}
                animate={{ x: 0 }}
                exit={{ x: isEn ? "-100%" : "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
                className={`relative z-10 w-72 max-w-[85vw] h-full flex flex-col bg-[#0a0a0c] ${isEn ? "border-r" : "border-l"} border-neutral-800 shadow-2xl`}
              >
              <div className="p-4 pb-3 flex items-center justify-between gap-2 border-b border-neutral-800/80">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-neutral-200 hover:bg-neutral-900 cursor-pointer"
                >
                  {isEn ? <ArrowLeft className="w-4 h-4 text-neutral-400" /> : <ArrowRight className="w-4 h-4 text-neutral-400" />}
                  <span>{isEn ? "Back to Platform" : "الرجوع إلى المنصة"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
                  aria-label="إغلاق القائمة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 pb-4">
                <div className="settings-search-pill flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-neutral-900/90 border border-neutral-800 focus-within:border-emerald-500/50">
                  <Search className="w-4 h-4 text-neutral-500 shrink-0" />
                  <input
                    type="text"
                    value={settingsSearch}
                    onChange={(e) => setSettingsSearch(e.target.value)}
                    placeholder={isEn ? "Search settings..." : "البحث في الإعدادات..."}
                    className="settings-search-input w-full bg-transparent text-xs text-neutral-100 placeholder-neutral-500 outline-none border-none"
                  />
                </div>
              </div>

              <nav className="flex-1 overflow-y-auto px-3.5 pb-6 space-y-6">
                {sidebarGroups.map((group) => {
                  const visibleTabs = group.items
                    .map((id) => modalTabs.find((t) => t.id === id))
                    .filter((t): t is (typeof modalTabs)[number] => Boolean(t))
                    .filter(
                      (t) =>
                        !normalizedSearch ||
                        t.label.toLowerCase().includes(normalizedSearch) ||
                        t.title.toLowerCase().includes(normalizedSearch) ||
                        t.subtitle.toLowerCase().includes(normalizedSearch)
                    );
                  if (visibleTabs.length === 0) return null;
                  return (
                    <div key={group.heading} className="space-y-1.5">
                      <div className="px-3 pb-1 text-[11px] font-extrabold tracking-wide text-neutral-500">
                        {group.heading}
                      </div>
                      {visibleTabs.map((tab) => {
                        const TabIcon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(tab.id);
                              setMobileSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                              isActive
                                ? "settings-nav-active bg-neutral-800/95 border-neutral-700/80 text-white shadow-sm"
                                : "border-transparent text-neutral-400 hover:bg-neutral-900/80 hover:text-neutral-100"
                            }`}
                          >
                            <TabIcon className={`w-4 h-4 shrink-0 ${isActive ? "text-emerald-400" : "text-neutral-400"}`} />
                            <span className="truncate">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-neutral-800/80 space-y-3">
                {onExitToHome && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSidebarOpen(false);
                      onClose();
                      onExitToHome();
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 hover:text-red-200 text-xs font-bold transition-all border border-red-500/25 hover:border-red-500/45 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "Exit to Home Page" : "خروج للصفحة الرئيسية"}</span>
                  </button>
                )}
              </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Right/Left Content Column */}
        <div className="flex-1 min-w-0 flex flex-col bg-neutral-950 overflow-hidden">
          {/* Top Header — Aligned identically to content cards via max-w-5xl mx-auto */}
          <div className="border-b border-neutral-800/80 bg-neutral-950/95 shrink-0">
            <div className="max-w-5xl mx-auto w-full flex items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {/* Mobile-Only Sidebar Menu Button */}
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-emerald-500/40 text-xs font-bold shrink-0 cursor-pointer active:scale-95 transition-all"
                aria-label="فتح قائمة الإعدادات"
              >
                <Menu className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? "Menu" : "القائمة"}</span>
              </button>

              <div className={`hidden sm:flex p-2.5 rounded-xl border shrink-0 ${currentTabInfo.accent}`}>
                <CurrentTabIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <h2 className="text-xs sm:text-base font-extrabold text-neutral-100 truncate">
                    <span className="sm:hidden">{currentTabInfo.label}</span>
                    <span className="hidden sm:inline">{currentTabInfo.title}</span>
                  </h2>
                  {currentTabInfo.badge && (
                    <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold rounded-md bg-neutral-900 text-[#00E676] border border-emerald-500/30 shrink-0">
                      {currentTabInfo.badge}
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-xs text-neutral-400 mt-0.5 leading-relaxed line-clamp-1">
                  {currentTabInfo.subtitle}
                </p>
              </div>
            </div>

            {/* Mobile-Only Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white transition-colors shrink-0 cursor-pointer"
              title={isEn ? "Close" : "إغلاق النافذة"}
            >
              <X className="w-4 h-4" />
            </button>
            </div>
          </div>

          {/* Content Body — Unified max-w-5xl alignment + pb-28 clearance */}
          <div className="flex-1 overflow-y-auto pt-6 pb-28 px-4 sm:px-6 text-sm text-neutral-300">
            <div className="max-w-5xl mx-auto w-full space-y-6">
          {activeTab === "appearance" && (
            <div className="space-y-6 animate-in fade-in duration-150">
              {/* Section 1: Theme Appearance Cards */}
              <div className="p-5 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-neutral-100 flex items-center gap-2">
                    {theme === "light" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-400" />}
                    <span>{isEn ? "Platform Theme" : "مظهر المنصة"}</span>
                  </h3>
                  <p className="text-xs text-neutral-400">
                    {isEn
                      ? "Choose your preferred visual mode across the entire FGOM21 AI workspace."
                      : "اختر المظهر المريح لعينيك في كامل منصة FGOM21 AI."}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleTheme("dark")}
                    className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      theme === "dark"
                        ? "bg-emerald-500/12 border-emerald-500/50 shadow-sm"
                        : "bg-neutral-950/70 border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#09090b] border border-neutral-700 flex items-center justify-center shrink-0">
                        <Moon className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-neutral-100">
                          {isEn ? "Night Mode (Dark)" : "الوضع الليلي (داكن)"}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {isEn ? "Deep obsidian & emerald precision" : "داكن فخم ومريح للبرمجة الطويلة"}
                        </div>
                      </div>
                    </div>
                    {theme === "dark" && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleTheme("light")}
                    className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      theme === "light"
                        ? "bg-amber-500/12 border-amber-500/50 shadow-sm"
                        : "bg-neutral-950/70 border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-300 flex items-center justify-center shrink-0">
                        <Sun className="w-5 h-5 text-amber-500" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-neutral-100">
                          {isEn ? "Day Mode (Light)" : "الوضع الصباحي (فاتح)"}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {isEn ? "Crisp clean paper contrast" : "واجهة نهارية صافية وواضحة"}
                        </div>
                      </div>
                    </div>
                    {theme === "light" && <CheckCircle2 className="w-5 h-5 text-amber-500 shrink-0" />}
                  </button>
                </div>
              </div>

              {/* Section 2: Platform Languages Grid */}
              <div className="p-5 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-4">
                <div className="flex items-center justify-center">
                  <h3 className="text-sm font-extrabold text-neutral-100 flex items-center justify-center gap-2 text-center">
                    <Globe className="w-4 h-4 text-emerald-400" />
                    <span>{isEn ? "Platform Language" : "لغة المنصة"}</span>
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" data-no-translate="true">
                  {WORLD_LANGUAGES.map((lang) => {
                    const active = worldLang === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setWorldLang(lang.code);
                          saveWorldLanguage(lang.code);
                          handleToggleLanguage(lang.uiMode);
                        }}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "settings-lang-active bg-emerald-500/15 border-emerald-500/50 text-emerald-300 shadow-xs"
                            : "bg-neutral-950/60 border-neutral-800 text-neutral-300 hover:border-neutral-700 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-md bg-neutral-800/90 text-[10px] font-mono font-bold shrink-0">
                            {lang.short}
                          </span>
                          <div className="truncate text-start">
                            <div className="text-xs font-bold truncate">{lang.nativeName}</div>
                            <div className="text-[10px] text-neutral-400 truncate">{lang.englishName}</div>
                          </div>
                        </div>
                        {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === "keys" && (
            <>
          {/* Main Request Feature: Choose AI Provider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-neutral-200">
                {isEn ? "1. Choose the AI provider you want to use:" : "1. اختر الذكاء الاصطناعي الذي تريد استخدامه:"}
              </label>
              <span className="text-[11px] text-neutral-400">
                {isEn ? `${AI_PROVIDERS.length} global providers available` : `${AI_PROVIDERS.length} مزودات عالمية متاحة`}
              </span>
            </div>

            {/* Responsive AI Providers Grid: Clean 2-Column Grid on Mobile & Desktop */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3" dir={isEn ? "ltr" : "rtl"}>
              {AI_PROVIDERS.map((provider) => {
                const isSelected = selectedProvider === provider.id;
                const isBuiltin = provider.id === "builtin";
                const providerName = isEn && provider.nameEn ? provider.nameEn : provider.name;
                const providerBadge = isEn && provider.badgeEn ? provider.badgeEn : provider.badge;
                const providerDesc = isEn && provider.descriptionEn ? provider.descriptionEn : provider.description;

                const hasKeySaved =
                  isBuiltin ||
                  (provider.id === "gemini" && Boolean(apiKeys.gemini)) ||
                  (provider.id === "openai" && Boolean(apiKeys.openai)) ||
                  (provider.id === "groq" && Boolean(apiKeys.groq)) ||
                  (provider.id === "deepseek" && Boolean(apiKeys.deepseek)) ||
                  (provider.id === "anthropic" && Boolean(apiKeys.anthropic)) ||
                  (provider.id === "openrouter" && Boolean(apiKeys.openrouter)) ||
                  (provider.id === "mistral" && Boolean(apiKeys.mistral)) ||
                  (provider.id === "cloudflare" && Boolean(apiKeys.cloudflareToken || settings.cfApiToken));

                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => {
                      setSelectedProvider(provider.id);
                      setActiveCustomModel(provider.defaultModel);
                      setTestResult(null);
                    }}
                    className={`${isEn ? "text-left" : "text-right"} p-2.5 sm:p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-1.5 sm:gap-2 relative cursor-pointer active:scale-[0.98] overflow-hidden ${
                      isBuiltin ? "col-span-2 shadow-xs" : "col-span-1"
                    } ${
                      isSelected
                        ? "bg-emerald-950/40 border-emerald-500/70 shadow-xs shadow-emerald-900/30"
                        : "bg-neutral-950/80 border-neutral-800/90 hover:bg-neutral-900 hover:border-neutral-700"
                    }`}
                    dir={isEn ? "ltr" : "rtl"}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 w-full min-w-0">
                      <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                        <span className="shrink-0 mt-0.5 sm:mt-0">{renderProviderIcon(provider.id)}</span>
                        <span className="font-extrabold text-[11px] sm:text-xs text-neutral-100 font-sans leading-snug break-words">
                          {providerName}
                        </span>
                      </div>

                      {hasKeySaved ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="w-fit text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#00E676] font-bold flex items-center gap-1 shrink-0 border border-emerald-500/30">
                            <Check className="w-2.5 h-2.5" />
                            {isBuiltin
                              ? isEn ? "Built-in ✓" : "مدمج ✓"
                              : isEn ? "Active" : "مفعّل"}
                          </span>
                          {!isBuiltin && (
                            <span
                              role="button"
                              tabIndex={0}
                              title={isEn ? `Disable ${providerName}` : `إيقاف تفعيل ${providerName}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                const nextKeys = { ...apiKeys };
                                if (provider.id === "cloudflare") {
                                  nextKeys.cloudflareToken = "";
                                } else {
                                  (nextKeys as any)[provider.id] = "";
                                }
                                setApiKeys(nextKeys);
                                const nextProvider = selectedProvider === provider.id ? "builtin" : selectedProvider;
                                setSelectedProvider(nextProvider);
                                setTestResult(null);
                                onSaveSettings({
                                  ...settings,
                                  selectedProvider: nextProvider,
                                  apiKeys: nextKeys,
                                  ...(provider.id === "cloudflare" ? { cfApiToken: "" } : {}),
                                });
                              }}
                              className="text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 hover:bg-red-500/30 text-red-300 border border-red-500/30 font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
                            >
                              <X className="w-2.5 h-2.5" />
                              <span>{isEn ? "Disable" : "إيقاف"}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="w-fit text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-400 font-sans shrink-0 truncate max-w-full">
                          {providerBadge}
                        </span>
                      )}
                    </div>

                    <p className={`hidden sm:block text-xs text-neutral-400 leading-relaxed break-words ${isEn ? "text-left" : "text-right"} mt-0.5`}>
                      {providerDesc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Enter API Key for the chosen AI */}
          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Key className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="font-bold text-xs sm:text-sm text-neutral-100">
                  {selectedProvider === "builtin"
                    ? isEn ? "Built-in Cloud Engine (FGOM21 AI)" : "المحرك السحابي المدمج (FGOM21 AI)"
                    : isEn
                    ? `2. Enter API Key to activate (${currentProviderDef.nameEn || currentProviderDef.name})`
                    : `2. أدخل مفتاح API لتفعيل (${currentProviderDef.name})`}
                </h3>
              </div>

              {isCustomKeyActive && selectedProvider !== "builtin" && (
                <span className="text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-medium flex items-center gap-1.5 border border-emerald-500/30 whitespace-nowrap shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="sm:hidden">{isEn ? "Active" : "مفعّل وشغال"}</span>
                  <span className="hidden sm:inline">{isEn ? "API key is active & connected" : "مفتاح الربط مفعّل وشغال مع ذكاءك"}</span>
                </span>
              )}
            </div>

            {selectedProvider === "builtin" ? (
              <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs text-neutral-300 space-y-2">
                <p className="flex items-center gap-2 font-medium text-emerald-300">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  {isEn
                    ? "You are using the high-performance built-in cloud engine for free!"
                    : "أنت تستخدم المحرك السحابي المدمج عالي الكفاءة مجاناً!"}
                </p>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  {isEn
                    ? "This engine is equipped with Multi-Model Failover and runs 24/7 with no personal API keys required. If you prefer using your own Google, OpenAI, Groq, DeepSeek, or Claude account, select a provider above and enter your key."
                    : "هذا المحرك مجهّز بالكامل بخوادم متعددة المسارات الاحتياطية (Multi-Model Failover)، ويعمل على مدار الساعة دون الحاجة لتسجيل أي مفاتيح شخصية. إذا رغبت باستخدام حسابك الخاص على Google أو OpenAI أو Groq أو DeepSeek أو Claude، اختر المزود أعلاه وأدخل مفتاحك."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <p className="text-xs text-neutral-300 font-medium">
                    {isEn ? "Paste your Secret API Key below:" : "يرجى لصق رمز المفتاح الخاص بك (Secret API Key) هنا:"}
                  </p>
                  {currentProviderDef.keyHelpUrl && (
                    <a
                      href={currentProviderDef.keyHelpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 underline underline-offset-2"
                    >
                      {isEn ? "Get your API key from the official site" : "احصل على المفتاح من الموقع الرسمي مجاناً"}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* API Key Input Field */}
                {selectedProvider === "openrouter" && (
                  <div className="p-3 rounded-xl bg-gradient-to-l from-emerald-500/10 to-cyan-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-0.5">
                      <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isEn ? "1-Click Quick Connect (OAuth)" : "ربط سريع بضغطة زر (OAuth)"}</span>
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        {isEn
                          ? "Sign in with OpenRouter directly — no manual key copying needed."
                          : "اربط حساب OpenRouter تلقائياً بضغطة زر بدون نسخ مفاتيح يدوياً."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenRouterOAuth}
                      disabled={isConnectingOAuth}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold text-xs transition-all cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      {isConnectingOAuth ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" />
                      )}
                      <span>{isEn ? "Connect OpenRouter" : "ربط OpenRouter تلقائياً"}</span>
                    </button>
                  </div>
                )}

                <div className="relative flex items-center">
                  <input
                    type={showKey ? "text" : "password"}
                    placeholder={isEn && currentProviderDef.keyPlaceholderEn ? currentProviderDef.keyPlaceholderEn : currentProviderDef.keyPlaceholder}
                    value={currentKeyVal}
                    onChange={(e) => updateCurrentKey(e.target.value)}
                    className={`w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-2.5 ${isEn ? "pr-20" : "pl-20"} text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500/70 font-mono`}
                  />

                  <div className={`absolute ${isEn ? "right-2" : "left-2"} flex items-center gap-1.5`}>
                    {currentKeyVal && (
                      <button
                        type="button"
                        onClick={() => updateCurrentKey("")}
                        title={isEn ? "Clear key" : "مسح المفتاح"}
                        className="p-1 rounded hover:bg-neutral-800 text-neutral-500 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      title={showKey ? (isEn ? "Hide key" : "إخفاء المفتاح") : (isEn ? "Show key" : "إظهار المفتاح")}
                      className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 transition-colors"
                    >
                      {showKey ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Cloudflare Account ID if needed */}
                {selectedProvider === "cloudflare" && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[11px] text-neutral-400">
                      {isEn ? "Cloudflare Account ID:" : "معرف الحساب السحابي (Cloudflare Account ID):"}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 9a8b7c6d5e4f..."
                      value={cfAccountId}
                      onChange={(e) => setCfAccountId(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500/70 font-mono"
                    />
                  </div>
                )}

                {/* Test Key Button & Result Notification */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTestKey}
                    disabled={isTestingKey}
                    className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-xs font-medium text-neutral-200 transition-colors disabled:opacity-50"
                  >
                    {isTestingKey ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                        <span>{isEn ? "Testing key connection..." : "جاري فحص اتصال المفتاح..."}</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isEn ? "Test & Verify Key Now" : "فحص واختبار صلاحية المفتاح الآن"}</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-neutral-500">
                    {isEn
                      ? "Your key is stored locally in your browser and never saved on third-party servers."
                      : "يتم حفظ المفتاح محلياً في متصفحك ولا يتم تخزينه في أي خوادم طرف ثالث."}
                  </p>
                </div>

                {/* Test Feedback */}
                {testResult && (
                  <div
                    className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                      testResult.ok
                        ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                        : "bg-red-950/30 border-red-500/40 text-red-300"
                    }`}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <span className="leading-relaxed">{testResult.message}</span>
                  </div>
                )}

                {/* Select Specific Model for this provider (Powered by live @earendil-works/pi-ai catalog) */}
                {(() => {
                  const liveProvider = piCatalog?.providers?.[selectedProvider];
                  const dynamicList =
                    liveProvider && liveProvider.models.length > 0
                      ? liveProvider.models
                      : currentProviderDef.availableModels;
                  const filteredList = modelSearchQuery.trim()
                    ? dynamicList.filter(
                        (m) =>
                          m.id.toLowerCase().includes(modelSearchQuery.trim().toLowerCase()) ||
                          m.name.toLowerCase().includes(modelSearchQuery.trim().toLowerCase())
                      )
                    : dynamicList;
                  const effectiveDefault = liveProvider?.defaultModel || currentProviderDef.defaultModel;
                  return (
                    <div className="space-y-2.5 pt-2.5 border-t border-neutral-800/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-neutral-300">
                          {isEn ? "Preferred model for this provider:" : "النموذج المفضل لهذا المزود:"}
                        </label>
                        {piCatalog && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-bold text-emerald-300">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>
                              {isEn
                                ? `Live pi-ai v${piCatalog.version} • ${liveProvider?.modelCount || dynamicList.length} models`
                                : `محدّث تلقائياً via pi-ai • ${liveProvider?.modelCount || dynamicList.length} نموذج`}
                            </span>
                          </span>
                        )}
                      </div>

                      {dynamicList.length > 5 && (
                        <div className="relative">
                          <Search className={`w-3.5 h-3.5 text-neutral-500 absolute top-1/2 -translate-y-1/2 ${isEn ? "left-3" : "right-3"}`} />
                          <input
                            type="text"
                            value={modelSearchQuery}
                            onChange={(e) => setModelSearchQuery(e.target.value)}
                            placeholder={isEn ? "Search live models (e.g. gpt-5, claude, flash)..." : "ابحث في النماذج المحدثة (مثل flash, claude, gpt)..."}
                            className={`w-full bg-neutral-900 border border-neutral-800 rounded-xl py-1.5 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60 ${isEn ? "pl-8 pr-3" : "pr-8 pl-3"}`}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-0.5" dir={isEn ? "ltr" : "rtl"}>
                        {filteredList.map((m) => {
                          const isSelectedModel = (activeCustomModel || effectiveDefault) === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setActiveCustomModel(m.id)}
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border ${isEn ? "text-left" : "text-right"} transition-all cursor-pointer active:scale-[0.99] ${
                                isSelectedModel
                                  ? "bg-emerald-500/12 border-emerald-500/60 text-neutral-100 shadow-xs shadow-emerald-950/40"
                                  : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                    isSelectedModel ? "border-emerald-400 bg-emerald-500/20" : "border-neutral-600"
                                  }`}
                                >
                                  {isSelectedModel && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate font-sans">
                                    {isEn && m.nameEn ? m.nameEn : m.name}
                                  </div>
                                  <div className="text-[10px] text-neutral-500 font-mono truncate">{m.id}</div>
                                </div>
                              </div>
                              {(isEn ? m.tagEn || m.tag : m.tag) && (
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 whitespace-nowrap ${
                                    isSelectedModel
                                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                      : "bg-neutral-800 text-neutral-400"
                                  }`}
                                >
                                  {isEn && m.tagEn ? m.tagEn : m.tag}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Developer Mode Default */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-950 border border-neutral-800">
            <div>
              <p className="font-semibold text-xs text-neutral-200">
                {isEn
                  ? 'Enable "Developer Mode" by default'
                  : 'تفعيل "وضع المطور" (Developer Mode) افتراضياً'}
              </p>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                {isEn
                  ? "Instruct the AI to deliver deep engineering answers focused on Clean Architecture, Security, and Big-O."
                  : "توجيه الذكاء الاصطناعي لتقديم ردود معمقة تركز على معمارية البرمجيات، الأمان، و Big-O."}
              </p>
            </div>
            <input
              type="checkbox"
              checked={developerModeDefault}
              onChange={(e) => setDeveloperModeDefault(e.target.checked)}
              className={`w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0 ${isEn ? "ml-3" : "mr-3"}`}
            />
          </div>

          {/* Custom System Prompt */}
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-semibold text-neutral-200">
              {isEn
                ? "Custom System Instructions (Optional):"
                : "تعليمات نظام إضافية خاصة بك (Custom System Instructions):"}
            </label>
            <textarea
              dir={isEn ? "ltr" : "rtl"}
              rows={3}
              placeholder={
                isEn
                  ? "Example: Always write TypeScript with Tailwind CSS and keep explanations concise."
                  : "مثال: اكتب الأكواد باستخدام TypeScript مع Tailwind CSS وقدّم شرحاً مختصراً باللغة العربية."
              }
              value={customSystemPrompt}
              onChange={(e) => setCustomSystemPrompt(e.target.value)}
              className={`w-full min-h-[88px] bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-3 text-xs sm:text-sm ${isEn ? "text-left" : "text-right"} leading-relaxed text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-emerald-500/70 resize-y`}
            />
          </div>
        </>
      )}

      {/* 2. Technical Support Tab */}
      {activeTab === "support" && (
        <div className="space-y-5 animate-in fade-in duration-150" dir={isEn ? "ltr" : "rtl"}>
          <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-teal-950/20 to-neutral-900 border border-emerald-500/30 flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-neutral-100">
                {isEn ? "24/7 Direct Messaging & Technical Support" : "نظام المراسلة والدعم الفني المباشر (24/7)"}
              </h3>
              <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                {isEn
                  ? "Send your question or technical support ticket directly without leaving the platform. Messages are logged and routed straight to the developer."
                  : "أرسل استفسارك أو تذكرتك البرمجية مباشرة من هنا دون الخروج من المنصة. تُسجل الرسائل وتُوجه فورياً لفريق المطورين."}
              </p>
            </div>
          </div>

          {/* Feature Badges Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                <Send className="w-4 h-4" />
                <span>{isEn ? "Direct In-Platform Submission" : "إرسال مباشر من داخل المنصة"}</span>
              </div>
              <span className="text-xs text-neutral-300">
                {isEn ? "No external email client or extra apps required" : "بدون فتح برامج إضافية أو بريد خارجي"}
              </span>
              <span className="text-[10px] text-emerald-400/80 mt-0.5">
                {isEn ? "Fully secured & encrypted channel" : "تواصل آمن ومحمي بالكامل"}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-teal-400 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEn ? "Tracking & Fast Response" : "تتبع وسرعة الاستجابة"}</span>
              </div>
              <span className="text-xs text-neutral-300">
                {isEn ? "A unique ticket ID is generated immediately" : "يتم إنشاء رقم تذكرة فريد فورياً"}
              </span>
              <span className="text-[10px] text-teal-400/80 mt-0.5">
                {isEn ? "Accurate follow-up & rapid replies" : "متابعة دقيقة واستجابة سريعة"}
              </span>
            </div>
          </div>

          {/* Interactive Support Ticket Submission Form */}
          <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-neutral-200 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <span>
                  {isEn ? "Submit a Support Ticket or Direct Inquiry:" : "إرسال تذكرة دعم فني أو استفسار مباشر:"}
                </span>
              </h4>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">
                {isEn ? "Live" : "مباشر"}
              </span>
            </div>

            {ticketSuccess ? (
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 space-y-2 animate-in fade-in">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isEn ? "Ticket submitted successfully! Ticket ID: " : "تم إرسال تذكرتك بنجاح! رقم التذكرة: "}
                    <span className="font-mono text-white bg-emerald-900/60 px-2 py-0.5 rounded">{ticketSuccess}</span>
                  </span>
                </div>
                <p className="text-[11px] text-neutral-300 leading-relaxed">
                  {isEn
                    ? "Your message has been logged and routed directly to support. We will review your request and follow up at your provided email."
                    : "تم تسجيل رسالتك بنجاح في المنصة وتوجيهها مباشرة إلى الدعم. سيتم مراجعة طلبك والتواصل معك عبر بريدك الإلكتروني المدخل."}
                </p>
                <button
                  type="button"
                  onClick={() => setTicketSuccess(null)}
                  className="text-[11px] text-emerald-400 font-bold hover:underline pt-1 cursor-pointer block"
                >
                  {isEn ? "+ Send another message or ticket" : "+ إرسال رسالة أو تذكرة أخرى"}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendTicket} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                      {isEn ? "Full Dual Name:" : "اسم العميل الثنائي (الاسم الأول واسم العائلة):"}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={isEn ? "Enter your full dual name..." : "اكتب اسمك الثنائي كاملاً..."}
                      value={ticketName}
                      onChange={(e) => setTicketName(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                      {isEn ? "Email for Reply:" : "البريد الإلكتروني للرد عليك:"}
                    </label>
                    <input
                      type="email"
                      required
                      placeholder={isEn ? "e.g. user@domain.com" : "user@domain.com"}
                      dir="ltr"
                      value={ticketContact}
                      onChange={(e) => setTicketContact(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-neutral-300">
                    {isEn ? "Ticket Category / Topic:" : "نوع التذكرة / الموضوع:"}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir={isEn ? "ltr" : "rtl"}>
                    {[
                      {
                        value: "مشكلة تقنية في تشغيل الكود",
                        label: isEn ? "Technical / Code Issue" : "مشكلة تقنية بالكود",
                      },
                      {
                        value: "استفسار حول مفاتيح الذكاء الاصطناعي",
                        label: isEn ? "AI API Keys" : "مفاتيح الذكاء AI",
                      },
                      {
                        value: "اقتراح ميزة أو أداة جديدة",
                        label: isEn ? "Feature Request" : "اقتراح ميزة جديدة",
                      },
                      {
                        value: "استفسار برمجي عام",
                        label: isEn ? "General Inquiry" : "استفسار برمجي عام",
                      },
                    ].map((opt) => {
                      const active = ticketSubject === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setTicketSubject(opt.value)}
                          className={`flex items-center justify-center p-2.5 rounded-xl border text-center text-[11px] sm:text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${
                            active
                              ? "bg-emerald-500/15 border-emerald-500/60 text-emerald-300 shadow-xs shadow-emerald-950/40"
                              : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200"
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    {isEn ? "Message Details:" : "تفاصيل الرسالة أو الاستفسار:"}
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder={
                      isEn
                        ? "Describe your inquiry in detail or paste the relevant code/issue..."
                        : "اشرح استفسارك بالتفصيل أو ضع الأكواد أو المشكلة التي واجهتك..."
                    }
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSendingTicket || !ticketMessage.trim() || !ticketContact.trim()}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer shadow-md shadow-emerald-950/40"
                >
                  {isSendingTicket ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{isEn ? "Sending ticket to developer..." : "جاري إرسال التذكرة للمطور..."}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>{isEn ? "Submit Ticket Now (Direct from Platform)" : "إرسال التذكرة الآن (مباشر من المنصة)"}</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 3. Privacy Policy & Terms Tab */}
      {activeTab === "privacy" && (
        <div className="space-y-4 animate-in fade-in duration-150 text-xs text-neutral-300 leading-relaxed">
          <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-neutral-900 to-teal-950/30 border border-emerald-500/30 space-y-3">
            <h3 className="font-bold text-[13px] sm:text-sm text-neutral-100 flex items-center gap-2 leading-snug">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isEn ? "FGOM21 AI Privacy Charter & Security Policy" : "ميثاق الخصوصية والسياسة الأمنية في FGOM21 AI"}</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                <div className="text-neutral-400 text-[10px]">{isEn ? "Platform Accounts" : "حسابات المنصة"}</div>
                <div className="font-bold text-emerald-300 mt-0.5">{isEn ? "No Login Required" : "بدون تسجيل دخول"}</div>
              </div>
              <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                <div className="text-neutral-400 text-[10px]">
                  {isEn ? "App Builder & VS Code" : "باني التطبيقات و VS Code"}
                </div>
                <div className="font-bold text-teal-300 mt-0.5">
                  {isEn ? "Isolated & Private" : "معزول وخاص بك 100%"}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                <div className="text-neutral-400 text-[10px]">{isEn ? "Chat Storage" : "حفظ المحادثات"}</div>
                <div className="font-bold text-sky-300 mt-0.5">{isEn ? "LocalStorage Only" : "LocalStorage فقط"}</div>
              </div>
              <div className="p-2 rounded-lg bg-black/35 border border-white/[0.06]">
                <div className="text-neutral-400 text-[10px]">{isEn ? "Privacy & Security" : "الخصوصية والأمان"}</div>
                <div className="font-bold text-amber-300 mt-0.5">{isEn ? "Encrypted & Local" : "تشفير ومحلي بالكامل"}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "1. Zero-Database Architecture"
                    : "1. معمارية انعدام قواعد البيانات تماماً (Zero-Database Architecture)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "The platform maintains zero central databases for user accounts, chats, or code. Everything stays locally in your browser via LocalStorage and never leaves your device."
                  : "الموقع لا يحتوي على أي قواعد بيانات مركزية إطلاقاً لحفظ المستخدمين أو المحادثات أو الأكواد. كل شيء يبقى محلياً في متصفحك الشخصي عبر (LocalStorage) فقط ولا يغادر جهازك. انعدام قواعد البيانات = انعدام مخاطر تسريب البيانات 100%."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "2. Zero File Storage & Anti-Spyware"
                    : "2. انعدام تخزين الصور والملفات نهائياً ولا تجسس (Zero File Storage & Anti-Spyware)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "Uploaded images and code files are processed transiently in memory only. We never store your files on external storage servers, with zero spyware and zero tracking telemetry."
                  : "عند رفع صور أو ملفات برمجية لتحليلها، تتم المعالجة اللحظية في الذاكرة المؤقتة للمتصفح فقط دون حفظ. لا نقوم برفع أو حفظ أي صورة أو ملف على أي خوادم تخزين، والموقع خالي 100% من أي برمجيات تجسس أو تتبع (No Spyware, No Telemetry, Zero Cookies)."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "3. Your Code Is Never Used for AI Training"
                    : "3. عدم استخدام مدخلاتك لتدريب نماذج الذكاء الاصطناعي"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "We never use your conversations or source code to train any AI models; your ideas and projects remain 100% your private property."
                  : "لا نستخدم أي محادثة أو شيفرة برمجية يكتبها المستخدم لتدريب أي نماذج ذكاء اصطناعي؛ أفكارك ومشاريعك تظل ملكك الخاص بنسبة 100%."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "4. Full Intellectual Property & Commercial Freedom"
                    : "4. الملكية الفكرية وحرية الاستخدام التجاري والشخصي"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "All code, apps, and solutions generated via the platform belong exclusively to you for personal or commercial use with zero restrictions."
                  : "جميع الأكواد والتطبيقات والحلول البرمجية الناتجة عن المنصة هي ملك حصري لك بالكامل، ويحق لك بيعها أو دمجها في مشاريعك التجارية أو الشخصية دون قيود ودون إذن مسبق."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Key className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "5. Local API Keys Protection & Server-Side Secret Security"
                    : "5. حماية مفاتيح API الخاصة بك وأمان مفاتيح الخادم"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "Any custom API key you configure (Gemini, OpenAI, Anthropic, DeepSeek, OpenRouter, Mistral, or Groq) is stored locally in your browser only and synced securely with App Builder Studio — never saved to external databases. Platform server keys are strictly isolated server-side and never exposed to browsers."
                  : "أي مفتاح API خاص تضيفه (Gemini أو OpenAI أو Anthropic أو DeepSeek أو OpenRouter أو Mistral أو Groq) يُحفظ محلياً في متصفحك فقط وتتم مزامنته تلقائياً مع استوديو باني التطبيقات دون تخزينه في أي قواعد بيانات خارجية. كما أن مفاتيح الخادم السحابية محمية بالكامل على السيرفر ولا تُكشف أبداً في المتصفح."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "6. App Builder Studio Sandbox & Instant Project Deletion"
                    : "6. أمان استوديو باني التطبيقات والمعاينة المعزولة وحذف المشاريع"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "All App Builder previews (Desktop, Tablet & Mobile) run inside isolated frames with strict security policies. You can delete any project, design system, or session immediately at any time with one click, and switch platform languages instantly with zero ad tracking."
                  : "تعمل جميع معاينات استوديو باني التطبيقات (كمبيوتر وتابلت وجوال) في بيئة معزولة ومحمية، مع إمكانية حذف أي مشروع أو جلسة بالكامل في أي لحظة بضغطة زر واحدة، وتبديل فوري للغات المنصة بدون أي تتبع إعلاني."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-amber-400 leading-snug">
                <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "7. Strict Content Safety & Ethics Policy (100+ Blocked Rules)"
                    : "7. سياسة السلامة والأخلاق وحظر المحتوى غير اللائق (+100 قاعدة حماية)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "FGOM21 AI enforces over 100 strict safety rules that permanently block explicit/NSFW content, child exploitation, graphic violence, self-harm, terrorism, religious blasphemy, hate speech, illegal drugs, and forged documents. All valid chats stay 100% locally on your device."
                  : "تطبق منصة FGOM21 AI أكثر من 100 قاعدة حماية صارمة تمنع بشكل قاطع أي محتوى إباحي أو غير لائق، أو استغلال القُصّر، أو العنف والانتحار، أو الإرهاب والتطرف، أو الإساءة للمقدسات الدينية، أو خطاب الكراهية، أو المخدرات وتزوير الوثائق. كما تُحفظ جميع محادثاتك محلياً 100% على جهازك فقط."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-emerald-400 leading-snug">
                <Trash2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "8. Export or Erase Your Data Anytime"
                    : "8. حرية مسح وتصدير البيانات في أي لحظة"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "You have full control: export any conversation as Markdown or JSON, delete individual sessions, or wipe your entire history with one click."
                  : "تمنحك المنصة التحكم الكامل: يمكنك تصدير أي محادثة كملف Markdown، أو حذف أي جلسة، أو مسح سجل المحادثات بالكامل بضغطة زر واحدة دون ترك أي أثر في متصفحك."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-amber-500/25 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs text-amber-300 leading-snug">
                <Bot className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  {isEn
                    ? "9. n8n Automation Service Status (Temporarily Paused)"
                    : "9. حالة خدمة أتمتة n8n (متوقفة مؤقتاً للصيانة والتطوير)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn ? (
                  <>
                    The core FGOM21 AI platform does not require any user account or login. The account setup / sign-in screen inside the Automation section belongs exclusively to the official <strong className="text-neutral-200">n8n</strong> engine to manage your personal workflows and agents; FGOM21 AI never collects or shares these credentials with any third party.
                  </>
                ) : (
                  <>
                    المنصة الأساسية لا تطلب أي تسجيل دخول أو حساب مستخدم. شاشة إنشاء الحساب أو تسجيل الدخول داخل قسم الأتمتة هي خاصة بنظام <strong className="text-neutral-200">n8n الرسمي</strong> لإدارة مسارات الأتمتة والوكيل الخاص بك؛ ولا يتم إرسال بيانات هذا الحساب أو مشاركتها مع أي جهة خارجية.
                  </>
                )}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs leading-snug">
                <Code2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-200" />
                <span>
                  {isEn
                    ? "7. Official VS Code Studio Sign-In & Workspace Privacy"
                    : "7. تسجيل الدخول في منصة VS Code الرسمية وخصوصية مساحة العمل"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn ? (
                  <>
                    Any sign-in or password/account prompt inside the Code Studio (such as <strong className="text-neutral-200">Microsoft VS Code Web</strong>, GitHub, or Settings Sync) belongs exclusively to the official isolated VS Code workspace. FGOM21 AI <strong className="text-neutral-200">never intercepts, reads, or stores</strong> your VS Code, Microsoft, or GitHub credentials. All sessions remain isolated inside the workspace container, and we recommend signing out if you use a shared device.
                  </>
                ) : (
                  <>
                    أي شاشة تسجيل دخول أو ربط حساب داخل استوديو الأكواد (مثل <strong className="text-neutral-200">منصة VS Code الرسمية</strong> أو حساب Microsoft / GitHub أو مزامنة الإعدادات) تخص بيئة <strong className="text-neutral-200">VS Code الرسمية المعزولة</strong> فقط. منصة FGOM21 AI <strong className="text-neutral-200">لا تقرأ ولا تعترض ولا تخزّن</strong> كلمات المرور أو بيانات تسجيل الدخول الخاصة بك في VS Code بأي شكل من الأشكال، ونوصي بتسجيل الخروج بعد الانتهاء في حال استخدام جهاز مشترك.
                  </>
                )}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs leading-snug">
                <ServerOff className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-200" />
                <span>
                  {isEn
                    ? "8. Zero-Storage Support Tickets (Email-Only Delivery)"
                    : "8. نظام الدعم الفني بانعدام التخزين (إرسال بريدي مباشر بدون حفظ)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "Support tickets are transmitted directly via encrypted email with an instant confirmation receipt. Visitor names, email addresses, and messages are NEVER stored in any file or database on our servers."
                  : "عند إرسال تذكرة دعم فني، تُوجّه رسالتك مباشرة عبر البريد المشفّر مع إرسال إيصال تأكيد رسمي فوري لبريدك الإلكتروني؛ ولا يتم حفظ اسمك أو بريدك أو نص رسالتك في أي ملف أو قاعدة بيانات على الخادم نهائياً."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs leading-snug">
                <Headphones className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-200" />
                <span>
                  {isEn
                    ? "9. Live Voice, Screen Share & Camera Privacy"
                    : "9. خصوصية البث المباشر لايف (الصوت ومشاركة الشاشة والكاميرا)"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "Live sessions process voice, screen frames, and camera input strictly in real time during your active session. Nothing is recorded or archived on our servers, and you can stop sharing instantly with one click."
                  : "تعمل جلسات البث المباشر (الصوت ومشاركة الشاشة والكاميرا) بمعالجة لحظية فورية فقط أثناء الجلسة النشطة؛ لا يتم تسجيل أو أرشفة أي صوت أو لقطات شاشة على الخادم، ويمكنك إيقاف المشاركة فوراً بضغطة زر."}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-neutral-100 flex items-start gap-1.5 text-[11px] sm:text-xs leading-snug">
                <Layers className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-200" />
                <span>
                  {isEn
                    ? "10. Standalone UI/UX Studio, Hosting & Database Workspaces"
                    : "10. خصوصية استوديو UI / UX ومساري النشر وقواعد البيانات المستقلين"}
                </span>
              </h4>
              <p className="text-neutral-400 text-[11px] sm:text-xs leading-relaxed">
                {isEn
                  ? "UI/UX Studio, Project Hosting, and the Database Assistant each operate in dedicated, isolated workspaces with full Arabic/English and Day/Night mode support while keeping your designs and schemas private."
                  : "يعمل استوديو التصميم UI / UX، وصفحة نشر واستضافة المشاريع، وصفحة مساعد قواعد البيانات في مساحات معزولة ومستقلة بالكامل مع دعم الوضع الصباحي والليلي، مع الحفاظ على خصوصية تصاميمك ومخططات مشاريعك."}
              </p>
            </div>
          </div>

          {/* Interactive FAQ Accordion into Privacy Tab */}
          <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3" dir={isEn ? "ltr" : "rtl"}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-xs sm:text-sm text-neutral-100 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isEn ? "Frequently Asked Questions & Technical Policy" : "الأسئلة الشائعة والسياسة التقنية"}</span>
              </h4>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                {isEn ? "10 FAQs" : "10 أسئلة"}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {[
                {
                  tag: isEn ? "General" : "عام",
                  q: isEn ? "Do I need to pay any fees or create an account to use the platform?" : "هل أحتاج لدفع أي رسوم أو إنشاء حساب لاستخدام المنصة؟",
                  a: isEn
                    ? "No — the platform is 100% free with zero login required. It works immediately out of the box with a built-in AI engine, and you can optionally add your own API keys anytime."
                    : "لا، المنصة مجانية 100% وتعمل فوراً بدون تسجيل دخول وبمحرك ذكاء اصطناعي مدمج، كما يمكنك إضافة مفتاحك الخاص اختيارياً في أي وقت لاستخدام مزودين أو نماذج إضافية.",
                },
                {
                  tag: isEn ? "App Builder" : "باني التطبيقات",
                  q: isEn
                    ? "How does the interactive App Builder Studio work?"
                    : "كيف يعمل استوديو باني التطبيقات التفاعلي؟",
                  a: isEn
                    ? "App Builder Studio lets you generate full responsive websites and apps from a prompt, preview them live across Desktop, Tablet, and Mobile frames, apply DESIGN.md design systems and plugins, export clean code, and delete any project anytime with one click."
                    : "يتيح لك استوديو باني التطبيقات بناء مواقع وتطبيقات متكاملة بمجرد وصف فكرتك، مع معاينة فورية متجاوبة للكمبيوتر والتابلت والجوال، واستخدام أنظمة التصميم (DESIGN.md) والإضافات الجاهزة، وتصدير كود نظيف أو حذف أي مشروع في أي وقت بضغطة زر.",
                },
                {
                  tag: isEn ? "API Keys" : "مفاتيح API",
                  q: isEn
                    ? "How are my custom API keys protected and synced across the platform?"
                    : "كيف تتم حماية ومزامنة مفاتيح API الخاصة بي داخل المنصة؟",
                  a: isEn
                    ? "Your keys (Gemini, OpenAI, Anthropic, DeepSeek, OpenRouter, Mistral, or Groq) are stored strictly locally in your browser (LocalStorage) and automatically synced with App Builder Studio — never saved to external databases. Platform server secrets remain isolated server-side and are never exposed to browsers."
                    : "مفاتيحك الخاصة (Gemini أو OpenAI أو Anthropic أو DeepSeek أو OpenRouter أو Mistral أو Groq) تُحفظ محلياً على جهازك فقط عبر (LocalStorage) وتتم مزامنتها تلقائياً مع استوديو باني التطبيقات دون تخزينها في أي قواعد بيانات خارجية. أما مفاتيح الخادم السرية فتبقى محمية بالكامل على السيرفر ولا تُكشف أبداً للمتصفح.",
                },
                {
                  tag: isEn ? "Languages" : "اللغات",
                  q: isEn
                    ? "How does instant multi-language switching work?"
                    : "كيف يعمل نظام تبديل اللغات العالمي السريع؟",
                  a: isEn
                    ? "You can switch the entire interface smoothly across global languages (Arabic RTL, English, Japanese, German, French, Spanish, Chinese, Hindi, and more) powered by a fast parallel translation engine with smart instant caching and zero ad tracking."
                    : "يمكنك تبديل لغة واجهة المنصة بالكامل بسلاسة بين لغات عالمية متعددة (العربية، الإنجليزية، اليابانية، الألمانية، الفرنسية، الإسبانية، الصينية وغيرها) عبر محرك ترجمة متوازي سريع مع تخزين ذكي فوري وبدون أي تتبع إعلاني.",
                },
                {
                  tag: isEn ? "n8n Automation" : "الأتمتة n8n",
                  q: isEn
                    ? "What is the current status of the n8n Automation section?"
                    : "ما هي حالة قسم الأتمتة (n8n) حالياً؟",
                  a: isEn
                    ? "The n8n cloud workflow automation service is temporarily paused for maintenance and infrastructure upgrades. Once re-enabled, it runs in an isolated environment while FGOM21 AI itself remains 100% login-free."
                    : "خدمة أتمتة n8n السحابية متوقفة مؤقتاً حالياً لأعمال الصيانة وتطوير الخادم. وعند إعادة تفعيلها تعمل في بيئة معزولة تماماً، بينما تظل منصة FGOM21 AI نفسها بدون أي تسجيل دخول.",
                },
                {
                  tag: isEn ? "Code Studio" : "استوديو الأكواد",
                  q: isEn
                    ? "How does the embedded official VS Code Studio work?"
                    : "كيف يعمل استوديو الأكواد (VS Code) الرسمي المدمج؟",
                  a: isEn
                    ? "Code Studio runs in a dedicated, isolated official VS Code Web workspace. Any sign-in (such as workspace password, GitHub, or Microsoft account) is handled strictly by VS Code itself and is never stored or accessed by FGOM21 AI."
                    : "يعمل استوديو الأكواد عبر بيئة VS Code الرسمية في مسار مخصص ومعزول بالكامل عن كود المنصة. أي تسجيل دخول يظهر داخله (مثل كلمة مرور المساحة أو ربط حساب GitHub/Microsoft) يخص منصة VS Code الرسمية وحدها ولا تقوم FGOM21 AI بقراءته أو تخزينه نهائياً.",
                },
                {
                  tag: "GitHub",
                  q: isEn
                    ? "What does the GitHub Repository Inspector offer?"
                    : "ماذا يقدم مستكشف مستودعات GitHub ثلاثي الأبعاد؟",
                  a: isEn
                    ? "It lets you inspect any public repository, browse the file tree and source code, generate a unified AI digest (Repomix-style), and explore the interactive 3D architecture graph and layer diagram."
                    : "يتيح لك فحص أي مستودع عام، تصفح شجرة الملفات وقراءة الأكواد، توليد حزمة موحدة للذكاء الاصطناعي بأسلوب Repomix، واستعراض الخريطة ثلاثية الأبعاد (3D) ومخطط الطبقات.",
                },
                {
                  tag: isEn ? "Security" : "الأمان",
                  q: isEn
                    ? "How does the OWASP Security & Vulnerability Scanner work?"
                    : "كيف يعمل فاحص الأمان والثغرات البرمجية (OWASP)؟",
                  a: isEn
                    ? "It audits source code for vulnerabilities (such as SQLi, XSS, and leaked secrets), highlights exact affected lines, helps patch them automatically, and inspects external websites and their security headers."
                    : "يفحص الكود البرمجي بدقة لاكتشاف الثغرات (مثل SQLi و XSS وتسريب المفاتيح والأسرار) مع تحديد الأسطر المتأثرة وتأمين الكود تلقائياً داخل المحرر، كما يتيح فحص أمان المواقع الخارجية وترويساتها.",
                },
                {
                  tag: isEn ? "Deploy & DB" : "النشر والقواعد",
                  q: isEn
                    ? "How do Site Deployment and the Database Assistant work?"
                    : "كيف تعمل مساحة النشر واستضافة المواقع ومساعد قواعد البيانات؟",
                  a: isEn
                    ? "You can deploy static websites directly using your personal hosting key and get an instant live URL, plus use the Database Assistant to connect and query databases effortlessly."
                    : "يمكنك رفع مواقعك الثابتة مباشرة عبر مفتاح الاستضافة الشخصي والحصول على رابط مباشر، بالإضافة لاستخدام مساعد قواعد البيانات لربط واستعلام قواعد البيانات بسهولة.",
                },
                {
                  tag: isEn ? "Backups" : "النسخ الاحتياطي",
                  q: isEn
                    ? "How can I save my chats or transfer them to another device?"
                    : "كيف يمكنني حفظ محادثاتي أو نقلها إلى جهاز آخر؟",
                  a: isEn
                    ? "From the Chat Backups tab in Settings, you can export all conversations as JSON or Markdown, or generate and refresh an AES-256 encrypted 60-character transfer key anytime to restore them on any other device."
                    : "من تبويب (النسخ الاحتياطي) في الإعدادات يمكنك تصدير جميع محادثاتك كملف JSON أو Markdown، أو توليد وتحديث كود استعادة عشوائي مشفّر (AES-256) من 60 خانة في أي وقت لنقلها واستعادتها على أي جهاز آخر.",
                },
              ].map((item, idx) => {
                const isExpanded = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className={`rounded-xl border transition-colors ${
                      isExpanded
                        ? "bg-neutral-900/80 border-emerald-500/35"
                        : "bg-neutral-900/40 border-neutral-800/80 hover:border-neutral-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isExpanded ? null : idx)}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                        isEn ? "text-left" : "text-right"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-bold shrink-0">
                          {item.tag}
                        </span>
                        <span className="font-bold text-neutral-100 text-xs truncate sm:whitespace-normal">
                          {item.q}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-emerald-400 shrink-0 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : "rotate-0"
                        }`}
                      />
                    </button>
                    {isExpanded && (
                      <div className="px-3 pb-3 pt-1 text-[11px] sm:text-xs text-neutral-300 leading-relaxed border-t border-neutral-800/60">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 1.5 Chat Backup & Restore Tab */}
      {activeTab === "backup" && (() => {
        const totalMessages = sessions.reduce((acc, s) => acc + (s.messages?.length || 0), 0);
        const approxBytes = new Blob([JSON.stringify(sessions)]).size;
        const sizeLabel =
          approxBytes >= 1024 * 1024
            ? `${(approxBytes / (1024 * 1024)).toFixed(2)} MB`
            : `${Math.max(1, Math.round(approxBytes / 1024))} KB`;

        const handleBackupFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;

          const reader = new FileReader();
          reader.onload = () => {
            try {
              const raw = typeof reader.result === "string" ? reader.result : "";
              const { sessions: parsed } = parseSessionsBackup(raw);
              if (onRestoreSessions) {
                onRestoreSessions(parsed, restoreMode);
              }
              setBackupFeedback({
                type: "success",
                text: isEn
                  ? `Successfully ${restoreMode === "merge" ? "merged" : "restored"} ${parsed.length} conversation(s)!`
                  : restoreMode === "merge"
                    ? `تم دمج ${parsed.length} محادثة بنجاح مع محادثاتك الحالية!`
                    : `تم استعادة ${parsed.length} محادثة بنجاح!`,
              });
            } catch (err: any) {
              setBackupFeedback({
                type: "error",
                text: err?.message || (isEn ? "Invalid backup file." : "ملف النسخة الاحتياطية غير صالح."),
              });
            }
          };
          reader.onerror = () => {
            setBackupFeedback({
              type: "error",
              text: isEn ? "Failed to read the selected file." : "تعذرت قراءة الملف المحدد.",
            });
          };
          reader.readAsText(file, "utf-8");
        };

        const handleGenerateAndSyncCode = async (reuseExisting = false) => {
          setIsSyncingCode(true);
          setBackupFeedback(null);
          try {
            const code60 = reuseExisting && generatedCode60.length === 60
              ? generatedCode60
              : generateRecoveryCode60();

            // Always allow generating/rotating a brand-new 60-char key even when 0 chats exist
            if (sessions.length === 0) {
              setGeneratedCode60(code60);
              saveRecoveryCodeLocally(code60);
              setBackupFeedback({
                type: "success",
                text: reuseExisting
                  ? isEn
                    ? "Your 60-character key is ready — once you start chatting, click Update to sync your conversations."
                    : "كود الـ 60 خانة جاهز ومفعّل — بمجرد بدء أي محادثة اضغط «تحديث النسخة» لحفظها سحابياً."
                  : isEn
                  ? "Generated a brand-new 60-character recovery key! Keep it safe — it will encrypt your chats whenever you sync."
                  : "تم توليد وتحديث كود جديد بالكامل (60 خانة)! احفظه في مكان آمن وسيُستخدم لتشفير وحفظ محادثاتك.",
              });
              return;
            }

            const encrypted = await encryptSessionsWithCode(sessions, code60);

            const res = await fetch("/api/backup/save", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                vaultId: encrypted.vaultId,
                iv: encrypted.iv,
                ciphertext: encrypted.ciphertext,
                sessionsCount: sessions.length,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "تعذر حفظ النسخة الاحتياطية المشفّرة.");
            }

            setGeneratedCode60(code60);
            saveRecoveryCodeLocally(code60);
            setBackupFeedback({
              type: "success",
              text: reuseExisting
                ? isEn
                  ? `Updated ${sessions.length} conversation(s) on your current 60-character key!`
                  : `تم تحديث وحفظ ${sessions.length} محادثة على نفس كود الـ 60 خانة بنجاح!`
                : isEn
                ? `Generated a new 60-character key & encrypted ${sessions.length} conversation(s) with AES-256!`
                : `تم توليد كود جديد وتشفير وحفظ ${sessions.length} محادثة بنجاح! انسخ الكود الجديد واحتفظ به.`,
            });
          } catch (err: any) {
            setBackupFeedback({
              type: "error",
              text: err?.message || (isEn ? "Failed to create encrypted backup code." : "تعذر إنشاء كود النسخ الاحتياطي."),
            });
          } finally {
            setIsSyncingCode(false);
          }
        };

        const handleActivateRestoreCode = async () => {
          const cleanCode = restoreCodeInput.replace(/\s+/g, "").trim();
          if (cleanCode.length !== 60 || !/^[A-Za-z0-9]{60}$/.test(cleanCode)) {
            setBackupFeedback({
              type: "error",
              text: isEn
                ? `Recovery key must be exactly 60 English letters & numbers (currently ${cleanCode.length}).`
                : `يجب أن يتكون الكود من 60 خانة بالضبط (أحرف إنجليزية وأرقام) — المدخل حالياً ${cleanCode.length} خانة.`,
            });
            return;
          }

          setIsRestoringCode(true);
          setBackupFeedback(null);
          try {
            const vaultId = await deriveVaultIdFromCode(cleanCode);
            const res = await fetch("/api/backup/load", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ vaultId }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "لم يتم العثور على نسخة احتياطية لهذا الكود.");
            }

            const decryptedSessions = await decryptSessionsWithCode(data.iv, data.ciphertext, cleanCode);
            if (onRestoreSessions) {
              onRestoreSessions(decryptedSessions, restoreMode);
            }
            setGeneratedCode60(cleanCode);
            saveRecoveryCodeLocally(cleanCode);
            setRestoreCodeInput("");
            setBackupFeedback({
              type: "success",
              text: isEn
                ? `Activated! Restored ${decryptedSessions.length} conversation(s) to this device.`
                : `تم التفعيل بنجاح! تمت استعادة ${decryptedSessions.length} محادثة إلى هذا الجهاز فوراً.`,
            });
          } catch (err: any) {
            setBackupFeedback({
              type: "error",
              text: err?.message || (isEn ? "Failed to restore from code." : "تعذرت استعادة المحادثات من هذا الكود."),
            });
          } finally {
            setIsRestoringCode(false);
          }
        };

        return (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Live Local Storage Metrics */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center gap-1">
                <span className="text-[11px] text-neutral-400">
                  {isEn ? "Conversations" : "عدد المحادثات"}
                </span>
                <span className="text-xl font-black font-mono text-cyan-300">
                  {sessions.length}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center gap-1">
                <span className="text-[11px] text-neutral-400">
                  {isEn ? "Total Messages" : "إجمالي الرسائل"}
                </span>
                <span className="text-xl font-black font-mono text-emerald-300">
                  {totalMessages}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center gap-1">
                <span className="text-[11px] text-neutral-400">
                  {isEn ? "Local Size" : "حجم البيانات"}
                </span>
                <span className="text-base sm:text-xl font-black font-mono text-violet-300" dir="ltr">
                  {sizeLabel}
                </span>
              </div>
            </div>

            {backupFeedback && (
              <div
                className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-bold ${
                  backupFeedback.type === "success"
                    ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                    : "bg-red-950/50 border-red-500/40 text-red-300"
                }`}
              >
                {backupFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{backupFeedback.text}</span>
              </div>
            )}

            {/* 🔐 60-Character Encrypted Transfer Key Section (Move Chats to Any New Device) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-950/35 via-neutral-950 to-violet-950/35 border border-emerald-500/35 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
                  <Key className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold text-neutral-100">
                      {isEn ? "60-Character Encrypted Transfer Key" : "كود النقل السحابي المشفّر (60 خانة)"}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                      AES-256 E2EE
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {isEn
                      ? "Generate a random 60-character English & numbers key. Enter it on any new device to instantly restore all your conversations without creating an account."
                      : "أنشئ كوداً عشوائياً من 60 خانة (أحرف إنجليزية وأرقام) مشفّراً بالكامل؛ ثم ضعه في أي جهاز جديد لتنتقل إليه جميع محادثاتك فوراً بدون تسجيل دخول."}
                  </p>
                </div>
              </div>

              {/* Generate / Update 60-Char Code */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isSyncingCode}
                    onClick={() => handleGenerateAndSyncCode(false)}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer shadow-sm shadow-emerald-900/30"
                  >
                    {isSyncingCode ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {generatedCode60
                        ? isEn ? "Refresh & Generate New Key (60)" : "تحديث وتوليد كود جديد (60 خانة)"
                        : isEn ? "Generate 60-Char Backup Key" : "توليد كود 60 خانة وحفظ المحادثات"}
                    </span>
                  </button>

                  {generatedCode60 && (
                    <button
                      type="button"
                      disabled={isSyncingCode}
                      onClick={() => handleGenerateAndSyncCode(true)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? "Sync Chats to Current Key" : "تحديث النسخة على نفس الكود"}</span>
                    </button>
                  )}
                </div>

                {generatedCode60 && (
                  <div className="p-3.5 rounded-xl bg-black/70 border border-emerald-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-emerald-300 font-bold">
                        {isEn ? "Your Active 60-Character Key (Keep Safe):" : "كود الاستعادة الخاص بك (احفظه في مكان آمن):"}
                      </span>
                      <span className="font-mono text-neutral-400" dir="ltr">
                        {generatedCode60.length} / 60
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 font-mono text-xs text-emerald-300 break-all select-all text-center leading-relaxed tracking-wide"
                    >
                      {generatedCode60}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedCode60);
                        setCopiedCode60(true);
                        setTimeout(() => setCopiedCode60(false), 2000);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      {copiedCode60 ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode60 ? (isEn ? "Key Copied!" : "تم نسخ الكود!") : (isEn ? "Copy 60-Char Key" : "نسخ كود الـ 60 خانة")}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Activate / Restore on New Device */}
              <div className="pt-3 border-t border-neutral-800/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="font-bold text-neutral-200">
                    {isEn ? "Have a 60-char key from another device?" : "هل لديك كود 60 خانة من جهاز آخر؟ ضعه هنا للتفعيل:"}
                  </label>
                  <span className="text-[11px] font-mono text-neutral-400 shrink-0" dir="ltr">
                    {restoreCodeInput.replace(/\s+/g, "").length} / 60
                  </span>
                </div>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={restoreCodeInput}
                  onChange={(e) => setRestoreCodeInput(e.target.value)}
                  placeholder="Paste your 60-character recovery key here (A-Z, a-z, 0-9)..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-emerald-500 font-mono text-xs text-neutral-100 placeholder-neutral-600 outline-none resize-none break-all"
                />
                <button
                  type="button"
                  disabled={isRestoringCode || restoreCodeInput.replace(/\s+/g, "").length === 0}
                  onClick={handleActivateRestoreCode}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {isRestoringCode ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isEn ? "Decrypting & Restoring..." : "جاري فك التشفير واستعادة المحادثات..."}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{isEn ? "Activate Key & Restore All Chats" : "تفعيل الكود واستعادة جميع المحادثات"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Export Section */}
            <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-neutral-100">
                    {isEn ? "Export Full Backup" : "إنشاء وتنزيل نسخة احتياطية"}
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {isEn
                      ? "Download all your conversations in one portable file so you never lose your work when clearing browser cache or switching devices."
                      : "احفظ نسخة كاملة من محادثاتك على جهازك بضغطة زر؛ حتى لا تفقد عملك عند مسح المتصفح أو الانتقال إلى جهاز آخر."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={sessions.length === 0}
                  onClick={() => {
                    exportAllSessionsBackup(sessions);
                    setBackupFeedback({
                      type: "success",
                      text: isEn
                        ? `Exported ${sessions.length} conversation(s) as JSON backup.`
                        : `تم تنزيل نسخة احتياطية كاملة (${sessions.length} محادثة) بصيغة JSON.`,
                    });
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{isEn ? "Download JSON Backup" : "تنزيل نسخة احتياطية (.json)"}</span>
                </button>

                <button
                  type="button"
                  disabled={sessions.length === 0}
                  onClick={() => {
                    exportAllSessionsMarkdown(sessions);
                    setBackupFeedback({
                      type: "success",
                      text: isEn
                        ? `Exported ${sessions.length} conversation(s) as readable Markdown.`
                        : `تم تصدير جميع المحادثات كملف نصي مقروء (.md).`,
                    });
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed border border-neutral-700 text-neutral-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{isEn ? "Export Readable Markdown" : "تصدير كملف نصي (.md)"}</span>
                </button>
              </div>
            </div>

            {/* Restore Section */}
            <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-neutral-100">
                    {isEn ? "Restore from Backup File" : "استعادة نسخة احتياطية (.json)"}
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {isEn
                      ? "Choose whether to merge imported chats with your existing ones or replace them completely."
                      : "اختر طريقة الاستعادة ثم ارفع ملف النسخة الاحتياطية السابق بصيغة JSON."}
                  </p>
                </div>
              </div>

              {/* Restore Mode Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRestoreMode("merge")}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center ${
                    restoreMode === "merge"
                      ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                      : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {isEn ? "Merge with current (Safe)" : "دمج مع الحالية (آمن)"}
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreMode("replace")}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center ${
                    restoreMode === "replace"
                      ? "bg-amber-500/15 border-amber-500/50 text-amber-300"
                      : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {isEn ? "Replace all chats" : "استبدال جميع المحادثات"}
                </button>
              </div>

              <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-neutral-800 hover:border-emerald-500/50 bg-neutral-900/40 hover:bg-neutral-900/70 transition-all cursor-pointer text-center">
                <Upload className="w-5 h-5 text-emerald-400" />
                <span className="text-xs font-bold text-neutral-200">
                  {isEn ? "Click to select .json backup file" : "اضغط لاختيار ملف النسخة الاحتياطية (.json)"}
                </span>
                <span className="text-[11px] text-neutral-500">
                  {isEn ? "100% processed locally in your browser" : "تتم المعالجة محلياً 100% داخل متصفحك بدون رفع لأي خادم"}
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleBackupFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        );
      })()}

      {/* 2. GitHub Repository Tab */}
      {activeTab === "repo" && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Custom FGOM21 AI × GitHub Hero Banner Card (Always Crisp, Zero Broken External Image) */}
          <div className="rounded-2xl border border-violet-500/30 bg-neutral-950 overflow-hidden shadow-lg">
            <div className="relative w-full px-5 sm:px-7 py-7 sm:py-8 bg-gradient-to-br from-emerald-950/50 via-neutral-950 to-violet-950/60 border-b border-neutral-800 overflow-hidden">
              <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full bg-violet-500/15 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

              <div className="relative flex flex-col sm:flex-row items-center justify-between gap-5">
                <div className="flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 text-center sm:text-start">
                  <div className="shrink-0">
                    <div className="sm:hidden">
                      <BrandLogo size="lg" />
                    </div>
                    <div className="hidden sm:block">
                      <BrandLogo size="xl" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] sm:text-[11px] font-mono text-emerald-400 font-bold tracking-wider uppercase" dir="ltr">
                      OFFICIAL OPEN-SOURCE REPOSITORY
                    </div>
                    <h3 className="text-lg sm:text-2xl font-black text-white tracking-tight font-mono" dir="ltr">
                      FGOM21 / FGOM-21_AI
                    </h3>
                    <p className="text-[11px] sm:text-xs text-neutral-300 leading-relaxed max-w-md mx-auto sm:mx-0">
                      {isEn
                        ? "AI Developer Studio • Live Sandbox • Security Observatory"
                        : "استوديو الذكاء الاصطناعي للمطورين • معاينة حية • مرصد أمان شامل"}
                    </p>
                  </div>
                </div>

                {/* Official GitHub Mark + Open Source Pill — Exact Same Height & Pill Shape */}
                <div className="flex items-center justify-center gap-2.5 flex-wrap shrink-0 pt-1 sm:pt-0">
                  <div className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-black/55 border border-white/15" dir="ltr">
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white shrink-0" aria-hidden="true">
                      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                    </svg>
                    <span className="text-xs font-bold text-white leading-none">GitHub</span>
                    <span className="text-[10px] font-mono text-neutral-400 leading-none">Public</span>
                  </div>
                  <span className="inline-flex items-center justify-center h-9 px-3.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold leading-none">
                    {isEn ? "Open Source" : "مفتوح المصدر"}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-center sm:text-start">
                <p className="text-xs text-neutral-300 leading-relaxed max-w-2xl mx-auto sm:mx-0">
                  {isEn
                    ? "FGOM21 AI is a full-stack AI developer studio featuring Live Sandbox, OWASP Code & URL Security Observatory, Autonomous Builder, and 9 AI providers with Zero-Database privacy."
                    : "منصة FGOM21 AI مفتوحة المصدر بالكامل: تجمع استوديو المعاينة الحية، فاحص أمان الأكواد والروابط، الوكيل البرمجي الذاتي، ودعم 9 مزودي ذكاء اصطناعي مع خصوصية Zero-Database."}
                </p>

                <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <a
                    href="https://github.com/FGOM21/FGOM-21_AI"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "Open on GitHub" : "فتح المستودع"}</span>
                  </a>
                  <a
                    href="https://github.com/FGOM21/FGOM-21_AI"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "Star" : "نجمة"}</span>
                  </a>
                </div>
              </div>

              {/* Live GitHub Metrics — Centered & Balanced on Mobile */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center sm:items-start sm:text-start gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                    <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{isEn ? "Stars" : "النجوم"}</span>
                  </div>
                  <div className="text-lg font-black font-mono text-neutral-100">
                    {repoLoading ? "..." : repoInfo ? repoInfo.stars : "★"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center sm:items-start sm:text-start gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                    <GitFork className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{isEn ? "Forks" : "النسخ (Forks)"}</span>
                  </div>
                  <div className="text-lg font-black font-mono text-neutral-100">
                    {repoLoading ? "..." : repoInfo ? repoInfo.forks : "0"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center sm:items-start sm:text-start gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                    <Code2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{isEn ? "Language" : "اللغة الرئيسية"}</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-emerald-300" dir="ltr">
                    {repoInfo?.language || "TypeScript"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 flex flex-col items-center justify-center text-center sm:items-start sm:text-start gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                    <GitBranch className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    <span>{isEn ? "Branch" : "الفرع الرئيسي"}</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-violet-300" dir="ltr">
                    {repoInfo?.defaultBranch || "main"}
                  </div>
                </div>
              </div>

              {/* Tech Stack — Symmetrical Centered Alignment on Mobile */}
              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-bold text-neutral-200 text-center sm:text-start">
                  {isEn ? "Project Tech Stack:" : "التقنيات المبنية بها المنصة:"}
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  {["React 19", "TypeScript", "Vite", "Tailwind CSS v4", "Node.js", "Express", "Docker", "Helmet & Arcjet"].map((tech) => (
                    <span
                      key={tech}
                      dir="ltr"
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] font-mono text-neutral-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              {/* Quick Clone Command */}
              <div className="p-3 sm:p-3.5 rounded-xl bg-black/60 border border-neutral-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5" dir="ltr">
                <code className="text-[11px] font-mono text-emerald-300 break-all text-center sm:text-left leading-relaxed select-all">
                  git clone https://github.com/FGOM21/FGOM-21_AI.git
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText("git clone https://github.com/FGOM21/FGOM-21_AI.git");
                    setCopiedClone(true);
                    setTimeout(() => setCopiedClone(false), 2000);
                  }}
                  className="flex items-center justify-center gap-1.5 w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs sm:text-[11px] font-bold text-neutral-200 shrink-0 cursor-pointer transition-colors"
                >
                  {copiedClone ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedClone ? (isEn ? "Copied" : "تم النسخ") : (isEn ? "Copy Command" : "نسخ الأمر")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Founder & Platform Story Tab */}
      {activeTab === "story" && (
        <StorySection language={language} />
      )}
          </div>
        </div>

        {/* Sticky Footer — Shown ONLY on editable settings tab ('keys') */}
        {activeTab === "keys" && (
          <div className="border-t border-neutral-800/80 bg-neutral-950/95 shrink-0">
            <div className="max-w-5xl mx-auto w-full flex items-center justify-between px-4 sm:px-6 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-semibold text-neutral-300 transition-colors cursor-pointer"
              >
                {isEn ? "Cancel" : "إلغاء"}
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-1.5 px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-sm cursor-pointer"
              >
                {savedSuccess ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{isEn ? "Saved Successfully!" : "تم التفعيل والحفظ بنجاح!"}</span>
                  </>
                ) : (
                  <span>{isEn ? "Save & Apply Settings" : "حفظ وتفعيل الإعدادات"}</span>
                )}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

