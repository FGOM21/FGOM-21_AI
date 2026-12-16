import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import {
  Send,
  Loader2,
  StopCircle,
  FileCode,
  ShieldAlert,
  ArrowDown,
  Sparkles,
  Info,
  Key,
  Plus,
  Mic,
  MicOff,
} from "lucide-react";
import {
  ChatMessage as ChatMessageType,
  ChatSession,
  CodeFile,
  ModelInfo,
  AppSettings,
  ChatFontSize,
} from "./types";
import {
  loadSessions,
  saveSessions,
  getCurrentSessionId,
  setCurrentSessionId,
  loadSettings,
  saveSettings,
  exportSessionMarkdown,
} from "./utils/storage";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { ChatMessage } from "./components/ChatMessage";
import { FileUploadArea } from "./components/FileUploadArea";
import { PromptSuggestions } from "./components/PromptSuggestions";
import { SplashScreen } from "./components/SplashScreen";
import { AI_PROVIDERS } from "./data/providers";

const CODE_SERVER_URL = import.meta.env.VITE_CODE_SERVER_URL?.trim() || "";
const N8N_SERVICE_URL = import.meta.env.VITE_N8N_URL?.trim() || "";

// Lazy-loaded heavy modals for fast initial load & better SEO / Core Web Vitals
const FileViewerModal = lazy(() => import("./components/FileViewerModal").then((m) => ({ default: m.FileViewerModal })));
const SettingsModal = lazy(() => import("./components/SettingsModal").then((m) => ({ default: m.SettingsModal })));
const CodeSandboxModal = lazy(() => import("./components/CodeSandboxModal").then((m) => ({ default: m.CodeSandboxModal })));
const VsCodeModal = lazy(() => import("./components/VsCodeModal").then((m) => ({ default: m.VsCodeModal })));
const AutonomousAgentModal = lazy(() => import("./components/AutonomousAgentModal").then((m) => ({ default: m.AutonomousAgentModal })));
const SecurityAuditModal = lazy(() => import("./components/SecurityAuditModal").then((m) => ({ default: m.SecurityAuditModal })));
const GitHubInspectorModal = lazy(() => import("./components/GitHubInspectorModal").then((m) => ({ default: m.GitHubInspectorModal })));
const InteractiveFlowMapModal = lazy(() => import("./components/InteractiveFlowMapModal").then((m) => ({ default: m.InteractiveFlowMapModal })));
const DeploymentHubModal = lazy(() => import("./components/DeploymentHubModal").then((m) => ({ default: m.DeploymentHubModal })));
const OnboardingGuideModal = lazy(() => import("./components/OnboardingGuideModal").then((m) => ({ default: m.OnboardingGuideModal })));

const DEFAULT_MODELS: ModelInfo[] = [
  {
    id: "llama-3.1-8b",
    name: "Llama 3.1 8B",
    provider: "Cloudflare Workers AI",
    badge: "الأساسي / مجاني وسريع",
    description: "نموذج ميتا فائق السرعة والمثالي لحل المسائل البرمجية اليومية وكتابة الدوال بسرعة.",
  },
  {
    id: "qwen-2.5-coder",
    name: "Qwen 2.5 Coder",
    provider: "Alibaba Cloud / Cloudflare",
    badge: "متخصص الأكواد",
    description: "نموذج استثنائي في كتابة الشيفرات المعقدة، اختبارات الوحدة، وإعادة الهيكلة.",
  },
  {
    id: "mistral-7b",
    name: "Mistral 7B",
    provider: "Mistral AI",
    badge: "منطق دقيق",
    description: "نموذج ذو كفاءة ومنطق حسابي قوي في الخوارزميات وتحسين الأداء.",
  },
  {
    id: "kimi-code",
    name: "Kimi Code",
    provider: "Moonshot AI",
    badge: "مشاريع وسياق ضخم",
    description: "مخصص للمشاريع الكبيرة وتتبع تدفق البيانات وتحليل الملفات المتعددة.",
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    provider: "Google",
    badge: "أداء فائق واستقرار",
    description: "أحدث نماذج جوجل السريعة مع دقة تحليل عالية واستيعاب للملفات الكبيرة.",
  },
];

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions());
  const [currentSessionId, setCurrentSessionIdState] = useState<string | null>(() =>
    getCurrentSessionId()
  );
  const [settings, setAppSettings] = useState<AppSettings>(() => loadSettings());
  const [models, setModels] = useState<ModelInfo[]>(DEFAULT_MODELS);
  const [activeModel, setActiveModel] = useState<string>(
    () => settings.preferredModel || "llama-3.1-8b"
  );
  const [developerMode, setDeveloperMode] = useState<boolean>(
    () => settings.developerModeDefault
  );
  const [fontSize, setFontSize] = useState<ChatFontSize>(() => {
    const saved = localStorage.getItem("fgom21_chat_font_size");
    if (saved === "normal" || saved === "large" || saved === "xlarge") {
      return saved as ChatFontSize;
    }
    return "large"; // Default to comfortable, large font size for clear reading
  });

  const handleFontSizeChange = (size: ChatFontSize) => {
    setFontSize(size);
    localStorage.setItem("fgom21_chat_font_size", size);
  };

  const [inputPrompt, setInputPrompt] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<CodeFile[]>([]);
  const fileUploadTriggerRef = useRef<(() => void) | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const speechRecognitionRef = useRef<any>(null);
  const voiceBaseTextRef = useRef("");
  const [previewModalFile, setPreviewModalFile] = useState<CodeFile | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // ⚡ 4 Core Feature Modals State:
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [vscodeModalOpen, setVscodeModalOpen] = useState(false);
  const [sandboxInitialCode, setSandboxInitialCode] = useState<{ html?: string; css?: string; js?: string }>({});
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [deploymentHubOpen, setDeploymentHubOpen] = useState(false);
  const [deploymentHubPath, setDeploymentHubPath] = useState<"hosting" | "database" | "accounts">("hosting");
  const [flowMapOpen, setFlowMapOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !sessionStorage.getItem("fgom21_splash_viewed");
    } catch (_) {
      return false;
    }
  });

  // Sync document language & RTL/LTR direction from user settings
  useEffect(() => {
    const lang = settings.language === "en" ? "en" : "ar";
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  }, [settings.language]);

  useEffect(() => {
    document.documentElement.classList.remove("theme-light");
  }, []);

  // OAuth providers return the customer to the workspace after consent. Reopen
  // the relevant panel so the successful connection is immediately visible.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const integration = query.get("integration");
    if (!integration) return;

    setDeploymentHubPath(integration === "supabase" ? "accounts" : "hosting");
    setDeploymentHubOpen(true);
  }, []);

  const [healthStatus, setHealthStatus] = useState<{
    hasGeminiKey: boolean;
    hasCloudflareKey: boolean;
  } | null>(null);

  // Auto-launch platform guide for first-time visitors
  useEffect(() => {
    try {
      const guideSeen = localStorage.getItem("fgom21_guide_seen");
      if (!guideSeen) {
        const timer = setTimeout(() => {
          setGuideModalOpen(true);
        }, 2200);
        return () => clearTimeout(timer);
      }
    } catch (_) {}
  }, []);

  // List of AI keys that the user has entered in settings
  const enteredAIKeys = useMemo(() => {
    const list: {
      providerId: string;
      providerName: string;
      keyMask: string;
      isCurrent: boolean;
    }[] = [];

    const selectedProv = settings.selectedProvider || "builtin";

    if (settings.apiKeys?.gemini?.trim()) {
      const k = settings.apiKeys.gemini.trim();
      list.push({
        providerId: "gemini",
        providerName: "Google Gemini",
        keyMask: k.length > 8 ? `${k.slice(0, 5)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "gemini",
      });
    }
    if (settings.apiKeys?.openai?.trim()) {
      const k = settings.apiKeys.openai.trim();
      list.push({
        providerId: "openai",
        providerName: "OpenAI (ChatGPT)",
        keyMask: k.length > 8 ? `${k.slice(0, 6)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "openai",
      });
    }
    if (settings.apiKeys?.groq?.trim()) {
      const k = settings.apiKeys.groq.trim();
      list.push({
        providerId: "groq",
        providerName: "Groq",
        keyMask: k.length > 8 ? `${k.slice(0, 4)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "groq",
      });
    }
    if (settings.apiKeys?.deepseek?.trim()) {
      const k = settings.apiKeys.deepseek.trim();
      list.push({
        providerId: "deepseek",
        providerName: "DeepSeek AI",
        keyMask: k.length > 8 ? `${k.slice(0, 4)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "deepseek",
      });
    }
    if (settings.apiKeys?.anthropic?.trim()) {
      const k = settings.apiKeys.anthropic.trim();
      list.push({
        providerId: "anthropic",
        providerName: "Anthropic Claude",
        keyMask: k.length > 8 ? `${k.slice(0, 6)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "anthropic",
      });
    }
    if (settings.apiKeys?.openrouter?.trim()) {
      const k = settings.apiKeys.openrouter.trim();
      list.push({
        providerId: "openrouter",
        providerName: "OpenRouter",
        keyMask: k.length > 8 ? `${k.slice(0, 7)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "openrouter",
      });
    }
    if (settings.apiKeys?.mistral?.trim()) {
      const k = settings.apiKeys.mistral.trim();
      list.push({
        providerId: "mistral",
        providerName: "Mistral AI",
        keyMask: k.length > 8 ? `${k.slice(0, 7)}...${k.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "mistral",
      });
    }
    const cfToken = (settings.apiKeys?.cloudflareToken || settings.cfApiToken || "").trim();
    if (cfToken) {
      list.push({
        providerId: "cloudflare",
        providerName: "Cloudflare Workers AI",
        keyMask: cfToken.length > 8 ? `${cfToken.slice(0, 4)}...${cfToken.slice(-4)}` : "••••••••",
        isCurrent: selectedProv === "cloudflare",
      });
    }

    return list;
  }, [settings.apiKeys, settings.cfApiToken, settings.selectedProvider]);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync sessions to LocalStorage
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  // Sync current session id to LocalStorage
  useEffect(() => {
    setCurrentSessionId(currentSessionId);
  }, [currentSessionId]);

  // Fetch backend models and health on mount
  useEffect(() => {
    fetch("/api/models")
      .then((res) => res.json())
      .then((data) => {
        if (data?.models && Array.isArray(data.models)) {
          setModels(data.models);
        }
      })
      .catch((err) => console.warn("Could not fetch models:", err));

    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        setHealthStatus({
          hasGeminiKey: Boolean(data?.hasGeminiKey),
          hasCloudflareKey: Boolean(data?.hasCloudflareKey),
        });
      })
      .catch((err) => console.warn("Could not check health:", err))
      .finally(() => {
        setTimeout(() => setIsInitialLoading(false), 900);
      });
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        220
      )}px`;
    }
  }, [inputPrompt]);

  // Current session
  const currentSession = sessions.find((s) => s.id === currentSessionId);
  const messages = currentSession?.messages || [];

  // Scroll to bottom helper
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    scrollToBottom("smooth");
  }, [messages.length, isLoading]);

  // Create new session
  const handleNewChat = () => {
    const newSession: ChatSession = {
      id: `session-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: "محادثة برمجية جديدة",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      model: activeModel,
      developerMode,
      messages: [],
    };
    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionIdState(newSession.id);
    setUploadedFiles([]);
    setInputPrompt("");
    if (textareaRef.current) textareaRef.current.focus();
  };

  // Delete a session
  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (currentSessionId === id) {
        setCurrentSessionIdState(next.length > 0 ? next[0].id : null);
      }
      return next;
    });
  };

  // Rename a session
  const handleRenameSession = (id: string, newTitle: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: newTitle } : s))
    );
  };

  // Clear all sessions
  const handleClearAllSessions = () => {
    setSessions([]);
    setCurrentSessionIdState(null);
  };

  // Clear current chat
  const handleClearCurrentChat = () => {
    if (!currentSessionId) return;
    setSessions((prev) =>
      prev.map((s) => (s.id === currentSessionId ? { ...s, messages: [] } : s))
    );
    setUploadedFiles([]);
  };

  // Save Settings
  const handleSaveSettings = (newSettings: AppSettings) => {
    setAppSettings(newSettings);
    saveSettings(newSettings);
    setActiveModel(newSettings.preferredModel);
    setDeveloperMode(newSettings.developerModeDefault);
  };

  // Send message
  const handleSendMessage = async (customPrompt?: string) => {
    const promptToSend = (customPrompt || inputPrompt).trim();
    if (!promptToSend && uploadedFiles.length === 0) return;
    if (isLoading) return;

    // Get or create active session
    let targetSessionId = currentSessionId;
    let targetSession = sessions.find((s) => s.id === targetSessionId);

    if (!targetSession) {
      const newSession: ChatSession = {
        id: `session-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        title: promptToSend.substring(0, 32) || "تحليل ملفات المشروع",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        model: activeModel,
        developerMode,
        messages: [],
      };
      setSessions((prev) => [newSession, ...prev]);
      targetSessionId = newSession.id;
      setCurrentSessionIdState(newSession.id);
      targetSession = newSession;
    } else if (targetSession.messages.length === 0 && targetSession.title === "محادثة برمجية جديدة") {
      // Auto-title from first user message
      const smartTitle = promptToSend.substring(0, 36) || "تحليل مشروع برمجي";
      handleRenameSession(targetSession.id, smartTitle);
    }

    const currentFiles = [...uploadedFiles];
    const userMessage: ChatMessageType = {
      id: `msg-${Date.now()}-user`,
      role: "user",
      content: promptToSend || `تحليل ${currentFiles.length} ملفات برمجية مرفقة للمشروع.`,
      timestamp: Date.now(),
      files: currentFiles.map((f) => ({
        name: f.name,
        size: f.size,
        language: f.language,
        isImage: f.isImage,
        dataUrl: f.dataUrl,
      })),
    };

    const assistantMessageId = `msg-${Date.now()}-assistant`;
    const initialAssistantMessage: ChatMessageType = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      modelUsed: models.find((m) => m.id === activeModel)?.name || "Llama 3.1 8B",
      developerMode,
      isStreaming: true,
    };

    // Update session with new user message & empty streaming assistant message
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id === targetSessionId) {
          return {
            ...s,
            updatedAt: Date.now(),
            messages: [...s.messages, userMessage, initialAssistantMessage],
          };
        }
        return s;
      })
    );

    setInputPrompt("");
    setUploadedFiles([]); // Clear attached files for next message
    setIsLoading(true);

    // Prepare payload for backend
    const conversationMessages = [
      ...(targetSession?.messages || []).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user", content: userMessage.content },
    ];

    abortControllerRef.current = new AbortController();

    try {
      // Resolve active provider and custom API key from user settings
      const currentProvider = settings.selectedProvider || "builtin";
      let currentCustomKey = "";
      if (currentProvider === "gemini") currentCustomKey = settings.apiKeys?.gemini || "";
      else if (currentProvider === "openai") currentCustomKey = settings.apiKeys?.openai || "";
      else if (currentProvider === "groq") currentCustomKey = settings.apiKeys?.groq || "";
      else if (currentProvider === "deepseek") currentCustomKey = settings.apiKeys?.deepseek || "";
      else if (currentProvider === "anthropic") currentCustomKey = settings.apiKeys?.anthropic || "";
      else if (currentProvider === "openrouter") currentCustomKey = settings.apiKeys?.openrouter || "";
      else if (currentProvider === "mistral") currentCustomKey = settings.apiKeys?.mistral || "";
      else if (currentProvider === "cloudflare") currentCustomKey = settings.apiKeys?.cloudflareToken || settings.cfApiToken || "";

      // Persistent Smart AI Long-Term Memory across sessions (up to 60 remembered facts & searches)
      let memoryContext = "";
      try {
        const memKey = "fgom21_ai_memory_v1";
        const stored: string[] = JSON.parse(localStorage.getItem(memKey) || "[]");
        const lastUserText = String(conversationMessages[conversationMessages.length - 1]?.content || "");
        const cleanPrompt = lastUserText.replace(/\s+/g, " ").trim();
        if (cleanPrompt.length >= 6 && cleanPrompt.length <= 260) {
          const updated = [cleanPrompt, ...stored.filter((item) => item !== cleanPrompt)].slice(0, 60);
          localStorage.setItem(memKey, JSON.stringify(updated));
          memoryContext = updated.slice(1, 25).map((m, i) => `${i + 1}. ${m}`).join("\n");
        } else if (stored.length > 0) {
          memoryContext = stored.slice(0, 25).map((m, i) => `${i + 1}. ${m}`).join("\n");
        }
      } catch (_) {}

      // Try streaming endpoint
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversationMessages,
          model: activeModel,
          developerMode,
          memoryContext,
          language: "auto",
          customSystemPrompt: settings.customSystemPrompt || "",
          provider: currentProvider,
          apiKey: currentCustomKey,
          customModel: settings.activeCustomModel || "",
          cfAccountId: settings.cfAccountId || settings.apiKeys?.cloudflareAccountId || "",
          files: currentFiles.map((f) => ({
            name: f.name,
            content: f.content,
            size: f.size,
            type: f.language,
            isImage: f.isImage,
            dataUrl: f.dataUrl,
            mimeType: f.mimeType,
          })),
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok || !response.body) {
        let errDetails = "";
        try {
          const errJson = await response.json();
          errDetails = errJson.error || "";
        } catch (_) {}
        throw new Error(errDetails || `خطأ في استجابة الخادم (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let hasReceivedError = false;
      let finalModelName = "";

      // ✍️ Smooth Typewriter Character Queue (حرف حرف بسلاسة واحترافية)
      const charQueue: string[] = [];
      let displayedContent = "";
      let isNetworkStreamDone = false;
      let typewriterTimer: any = null;

      const finishTypingPromise = new Promise<void>((resolve) => {
        typewriterTimer = setInterval(() => {
          if (abortControllerRef.current?.signal.aborted) {
            clearInterval(typewriterTimer);
            resolve();
            return;
          }

          if (charQueue.length > 0) {
            // Write letter-by-letter smoothly. Dynamically adapt if queue has a burst
            const takeCount = charQueue.length > 80 ? 28 : charQueue.length > 20 ? 14 : 6;
            const nextLetters = charQueue.splice(0, takeCount).join("");
            displayedContent += nextLetters;

            setSessions((prev) =>
              prev.map((s) => {
                if (s.id === targetSessionId) {
                  return {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === assistantMessageId
                        ? {
                            ...m,
                            content: displayedContent,
                            isStreaming: true,
                            modelUsed: finalModelName || m.modelUsed,
                          }
                        : m
                    ),
                  };
                }
                return s;
              })
            );

            // Auto-scroll seamlessly with the typed characters
            if (chatContainerRef.current) {
              chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
            }
          } else if (isNetworkStreamDone) {
            clearInterval(typewriterTimer);
            resolve();
          }
        }, 16); // ~60fps smooth letter-by-letter typewriter pace
      });

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;

          const dataStr = trimmed.slice(5).trim();
          if (dataStr === "[DONE]") {
            break;
          }

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.error) {
              displayedContent = `⚠️ ${parsed.error}`;
              charQueue.length = 0;
              hasReceivedError = true;
              break;
            }
            if (parsed.status) {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === targetSessionId
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMessageId
                            ? { ...m, researchStatus: String(parsed.status) }
                            : m
                        ),
                      }
                    : s
                )
              );
            }
            if (parsed.research) {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === targetSessionId
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMessageId
                            ? { ...m, research: parsed.research, researchStatus: undefined }
                            : m
                        ),
                      }
                    : s
                )
              );
            }
            if (parsed.text) {
              if (parsed.modelUsed) finalModelName = parsed.modelUsed;
              // Push characters into typewriter queue for natural smooth typing
              for (let i = 0; i < parsed.text.length; i++) {
                charQueue.push(parsed.text[i]);
              }
            }
          } catch (e) {
            // non-json chunk
          }
        }

        if (hasReceivedError) {
          break;
        }
      }

      // Mark network stream done and wait for remaining queued characters to type out smoothly
      isNetworkStreamDone = true;
      await finishTypingPromise;

      // Mark streaming as completed
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id === targetSessionId) {
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === assistantMessageId
                  ? {
                      ...m,
                      content:
                        displayedContent ||
                        "تمت معالجة الطلب ولكن لم يتم إرجاع نص كافٍ.",
                      isStreaming: false,
                      researchStatus: undefined,
                      error: hasReceivedError,
                      modelUsed: finalModelName || m.modelUsed,
                    }
                  : m
              ),
            };
          }
          return s;
        })
      );
    } catch (err: any) {
      if (err.name === "AbortError") {
        console.log("Chat generation stopped by user.");
      } else {
        console.error("Chat error:", err);
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id === targetSessionId) {
              return {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMessageId
                    ? {
                        ...m,
                        content: `⚠️ عذراً، حدث خطأ أثناء معالجة الطلب: ${
                          err?.message || "يرجى المحاولة مجدداً."
                        }`,
                        isStreaming: false,
                        error: true,
                      }
                    : m
                ),
              };
            }
            return s;
          })
        );
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  // Stop Generation
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      try {
        speechRecognitionRef.current?.stop();
      } catch (_) {}
    };
  }, []);

  const handleToggleVoiceInput = () => {
    setVoiceError("");
    const isEnglishUi = settings.language === "en";

    if (isListening) {
      try {
        speechRecognitionRef.current?.stop();
      } catch (_) {}
      setIsListening(false);
      return;
    }

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setVoiceError(
        isEnglishUi
          ? "Voice input is not supported in this browser. Try Chrome, Edge, or Safari."
          : "الإدخال الصوتي غير مدعوم في هذا المتصفح. جرّب Chrome أو Edge أو Safari."
      );
      setTimeout(() => setVoiceError(""), 4500);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = isEnglishUi ? "en-US" : "ar-SA";
      recognition.continuous = true;
      recognition.interimResults = true;

      voiceBaseTextRef.current = inputPrompt.trim() ? `${inputPrompt.trim()} ` : "";

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = "";
        let interimTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalTranscript += piece + " ";
          } else {
            interimTranscript += piece;
          }
        }
        const combined = `${voiceBaseTextRef.current}${finalTranscript}${interimTranscript}`.trimStart();
        setInputPrompt(combined);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          setVoiceError(
            isEnglishUi
              ? "Microphone permission denied. Please allow mic access in your browser."
              : "تم رفض إذن المايكروفون. يرجى السماح بالوصول للمايكروفون من إعدادات المتصفح."
          );
          setTimeout(() => setVoiceError(""), 4500);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch (_) {
      setIsListening(false);
    }
  };

  // Instant comprehensive analysis for uploaded images and files
  const handleInstantAnalyze = () => {
    if (uploadedFiles.length === 0 || isLoading) return;
    const imageFiles = uploadedFiles.filter((f) => f.isImage);
    const nonImageFiles = uploadedFiles.filter((f) => !f.isImage);
    const fileNames = uploadedFiles.map((f) => f.name).join("، ");

    let prompt = "";
    if (imageFiles.length > 0 && nonImageFiles.length === 0) {
      prompt = `قم بإجراء تحليل بصري وتقني شامل للصور المرفقة (${imageFiles.length} صورة: ${fileNames}):
1. وصف دقيق ومفصل لمحتوى كل صورة وما يظهر فيها.
2. استخراج أي نصوص أو أكواد أو رسائل خطأ ظاهرة بدقة.
3. تشخيص أي مشاكل تقنية أو تصميمية أو أمنية واضحة.
4. تقديم خطوات عملية وحلول مباشرة ومحسّنة بالعربية.`;
    } else if (imageFiles.length > 0 && nonImageFiles.length > 0) {
      prompt = `قم بإجراء تحليل شامل متكامل يجمع بين الصور المرفقة (${imageFiles.length}) والملفات المرفقة (${nonImageFiles.length}) [${fileNames}]:
1. تحليل محتوى الصور واستخراج التفاصيل والأخطاء أو الواجهات الظاهرة.
2. مراجعة الملفات المرفقة من حيث البنية، الجودة، المنطق، والأمان.
3. ربط النتائج معاً وتقديم ملخص تنفيذي وحلول عملية واضحة بالعربية.`;
    } else {
      prompt = `قم بإجراء تحليل شامل واحترافي للملفات المرفقة (${nonImageFiles.length} ملفات: ${fileNames}):
1. ملخص شامل لهدف كل ملف وبنيته.
2. اكتشاف أي أخطاء برمجية أو منطقية أو مشاكل أداء أو ثغرات أمنية.
3. نقاط القوة والتحسينات المقترحة مع أمثلة وحلول عملية واضحة بالعربية.`;
    }

    handleSendMessage(prompt);
  };

  // Regenerate last assistant response
  const handleRegenerate = () => {
    if (!currentSession || messages.length === 0 || isLoading) return;
    const lastUserIndex = messages.map((m) => m.role).lastIndexOf("user");
    if (lastUserIndex === -1) return;

    const lastUserMsg = messages[lastUserIndex];
    // Remove all messages after lastUserIndex
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id === currentSession.id) {
          return {
            ...s,
            messages: s.messages.slice(0, lastUserIndex),
          };
        }
        return s;
      })
    );

    setTimeout(() => {
      handleSendMessage(lastUserMsg.content);
    }, 50);
  };

  const uiLang: "ar" | "en" = settings.language === "en" ? "en" : "ar";
  const isEn = uiLang === "en";
  const uiDir = isEn ? "ltr" : "rtl";

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-950 text-neutral-100 font-sans relative" dir={uiDir}>
      {/* Sidebar with Chat Sessions */}
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={(id) => setCurrentSessionIdState(id)}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onClearAllSessions={handleClearAllSessions}
        onOpenSettings={() => setSettingsModalOpen(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenSandbox={() => setVscodeModalOpen(true)}
        studioOpensCodeServer={true}
        onOpenAgent={() => setAgentModalOpen(true)}
        onOpenSecurity={() => setSecurityModalOpen(true)}
        onOpenGitHub={() => setGithubModalOpen(true)}
        onOpenDeployments={() => setDeploymentHubOpen(true)}
        onOpenGuide={() => setGuideModalOpen(true)}
        language={uiLang}
      />

      {/* Main Chat Workspace */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-neutral-950">
        {/* Top Header */}
        <Header
          onToggleSidebar={() => setSidebarOpen(true)}
          models={models}
          selectedModel={activeModel}
          onSelectModel={(modelId) => setActiveModel(modelId)}
          developerMode={developerMode}
          onToggleDeveloperMode={() => setDeveloperMode(!developerMode)}
          chatTitle={currentSession?.title || (isEn ? "New Coding Chat" : "محادثة برمجية جديدة")}
          onExportMarkdown={() => currentSession && exportSessionMarkdown(currentSession)}
          onClearChat={handleClearCurrentChat}
          hasMessages={messages.length > 0}
          fontSize={fontSize}
          onChangeFontSize={handleFontSizeChange}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onOpenGuide={() => setGuideModalOpen(true)}
          language={uiLang}
          onToggleLanguage={(nextLang) => handleSaveSettings({ ...settings, language: nextLang })}
          activeProviderName={
            AI_PROVIDERS.find((p) => p.id === settings.selectedProvider)?.name ||
            (isEn ? "Built-in Engine" : "المحرك المدمج")
          }
          hasCustomKey={Boolean(
            (settings.selectedProvider === "gemini" && settings.apiKeys?.gemini) ||
            (settings.selectedProvider === "openai" && settings.apiKeys?.openai) ||
            (settings.selectedProvider === "groq" && settings.apiKeys?.groq) ||
            (settings.selectedProvider === "deepseek" && settings.apiKeys?.deepseek) ||
            (settings.selectedProvider === "anthropic" && settings.apiKeys?.anthropic) ||
            (settings.selectedProvider === "openrouter" && settings.apiKeys?.openrouter) ||
            (settings.selectedProvider === "mistral" && settings.apiKeys?.mistral) ||
            (settings.selectedProvider === "cloudflare" && (settings.apiKeys?.cloudflareToken || settings.cfApiToken))
          )}
        />

        {/* Developer Mode Banner Notification */}
        {developerMode && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 flex items-center justify-between text-xs text-amber-300">
            <div className="flex items-center gap-2 max-w-4xl mx-auto w-full">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
              <span>
                {isEn ? (
                  <><strong>Developer Mode Active:</strong> You will receive deep engineering responses focused on Clean Architecture, OWASP Security Audit, and Big-O complexity.</>
                ) : (
                  <><strong>وضع المطور مفعّل:</strong> ستحصل على إجابات معمقة تركز على التصميم المعماري (Clean Architecture)، التدقيق الأمني (Security Audit)، وحساب تعقيد الـ Big-O.</>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Chat Messages or Prompt Suggestions */}
        <div ref={chatContainerRef} className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="min-h-full flex flex-col justify-center py-8">
              <PromptSuggestions
                onSelectPrompt={(prompt) => {
                  setInputPrompt(prompt);
                  textareaRef.current?.focus();
                }}
                onOpenDeploymentPath={(path) => {
                  setDeploymentHubPath(path);
                  setDeploymentHubOpen(true);
                }}
                onOpenFlowMap={() => setFlowMapOpen(true)}
                language={uiLang}
              />
            </div>
          ) : (
            <div className="divide-y divide-neutral-900 pb-8">
              {messages.map((message, idx) => {
                const isLast = idx === messages.length - 1;
                return (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    fontSize={fontSize}
                    language={uiLang}
                    onRunInSandbox={(code, lang) => {
                      if (lang === "css") {
                        setSandboxInitialCode({ html: `<div class="card">اختبار تنسيق CSS</div>`, css: code, js: "" });
                      } else if (lang === "javascript" || lang === "js" || lang === "ts") {
                        setSandboxInitialCode({
                          html: `<div id="app"></div>`,
                          css: `body { background: #0a0a0a; color: #fff; font-family: sans-serif; padding: 2rem; direction: rtl; }`,
                          js: code,
                        });
                      } else {
                        setSandboxInitialCode({ html: code, css: "", js: "" });
                      }
                      setSandboxOpen(true);
                    }}
                    onAuditSecurity={() => {
                      setSecurityModalOpen(true);
                    }}
                    onRegenerate={
                      isLast && message.role === "assistant" && !isLoading
                        ? handleRegenerate
                        : undefined
                    }
                  />
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input & File Upload Area — Floating clean composer */}
        <div className="shrink-0 bg-transparent px-3 pb-3 pt-1 sm:px-4 sm:pb-4 lg:px-6 lg:pb-5">
          <div className="mx-auto max-w-6xl space-y-2">
            {/* File Upload Zone / Attached Files (compact mode: triggered via '+' button inside input) */}
            <FileUploadArea
              files={uploadedFiles}
              onFilesChange={setUploadedFiles}
              onPreviewFile={(f) => setPreviewModalFile(f)}
              onInstantAnalyze={handleInstantAnalyze}
              disabled={isLoading}
              language={uiLang}
              compact={true}
              triggerRef={fileUploadTriggerRef}
            />

            {/* Voice Status / Error Indicator */}
            {isListening && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 animate-in fade-in duration-150">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping shrink-0" />
                  <span className="font-semibold">
                    {isEn ? "Listening... Speak clearly in English or Arabic" : "جاري الاستماع... تكلّم الآن وسيتحول صوتك إلى نص"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 transition-colors cursor-pointer"
                >
                  {isEn ? "Stop" : "إيقاف"}
                </button>
              </div>
            )}
            {voiceError && (
              <p role="alert" className="px-2 text-[11px] text-amber-300">
                {voiceError}
              </p>
            )}

            {/* Input Box */}
            <div className={`relative rounded-3xl border bg-neutral-900/95 backdrop-blur-md shadow-2xl shadow-black/50 transition-all ${
              isListening
                ? "border-red-500/60 ring-2 ring-red-500/15"
                : "border-neutral-800/90 focus-within:border-emerald-500/70"
            }`}>
              {/* Leading Buttons: '+' Attach Files + Sleek Voice Mic right next to '+' */}
              <div
                className={`absolute ${
                  isEn ? "left-2.5" : "right-2.5"
                } top-1/2 -translate-y-1/2 flex items-center gap-1 z-10`}
              >
                <button
                  type="button"
                  onClick={() => fileUploadTriggerRef.current?.()}
                  disabled={isLoading}
                  aria-label={isEn ? "Attach project files, images, or ZIP" : "إرفاق ملفات المشروع أو صور أو ZIP"}
                  title={isEn ? "Attach files, images, or ZIP (up to 50)" : "إرفاق ملفات أو صور أو ZIP (حتى 50 ملفاً)"}
                  className="w-9 h-9 rounded-full bg-neutral-800/80 hover:bg-neutral-700/90 text-neutral-200 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-5 h-5 stroke-[2]" />
                </button>

                <button
                  type="button"
                  id="voice-input-btn"
                  onClick={handleToggleVoiceInput}
                  disabled={isLoading}
                  aria-label={
                    isListening
                      ? isEn ? "Stop voice input" : "إيقاف التسجيل الصوتي"
                      : isEn ? "Voice input" : "التحدث بالصوت"
                  }
                  title={
                    isListening
                      ? isEn ? "Stop listening" : "إيقاف الاستماع"
                      : isEn ? "Speak your prompt" : "تكلّم بالصوت (عربي / إنجليزي)"
                  }
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:opacity-40 disabled:cursor-not-allowed ${
                    isListening
                      ? "bg-red-500/20 border border-red-500/60 text-red-400 shadow-md shadow-red-950/40 animate-pulse"
                      : "bg-transparent hover:bg-neutral-800/80 text-neutral-200 hover:text-white"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-[19px] h-[19px] stroke-[2]" />
                  ) : (
                    <Mic className="w-[19px] h-[19px] stroke-[2]" />
                  )}
                </button>
              </div>

              <textarea
                ref={textareaRef}
                id="chat-input-textarea"
                rows={1}
                placeholder={
                  isListening
                    ? isEn
                      ? "Listening..."
                      : "جاري الاستماع..."
                    : isEn
                    ? developerMode
                      ? "Ask your question (Dev Mode)..."
                      : "Ask in English or Arabic..."
                    : developerMode
                    ? "اكتب سؤالك (وضع المطور)..."
                    : "اكتب سؤالك بالعربية أو الإنجليزية..."
                }
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (isListening) handleToggleVoiceInput();
                    handleSendMessage();
                  }
                }}
                disabled={isLoading}
                dir={inputPrompt.trim() ? "auto" : uiDir}
                className={`block w-full min-h-[52px] sm:min-h-[54px] max-h-40 bg-transparent ${
                  isEn ? "pl-24 pr-14" : "pr-24 pl-14"
                } ${
                  inputPrompt.trim()
                    ? ""
                    : isEn
                    ? "text-center sm:text-left placeholder:text-center sm:placeholder:text-left"
                    : "text-center sm:text-right placeholder:text-center sm:placeholder:text-right"
                } align-middle text-neutral-100 placeholder:text-neutral-500 focus:outline-none resize-none leading-6 sm:leading-7 transition-all ${
                  fontSize === "xlarge"
                    ? "text-base sm:text-xl py-3.5 sm:py-4"
                    : fontSize === "large"
                    ? "text-sm sm:text-lg py-3.5"
                    : "text-[13px] sm:text-base py-3.5"
                }`}
              />

              {/* Send / Stop Action Button */}
              <div className={`absolute ${isEn ? "right-2.5" : "left-2.5"} top-1/2 -translate-y-1/2 flex items-center gap-1.5`} dir="ltr">
                {isLoading ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="p-2 rounded-full bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 transition-all flex items-center gap-1 text-xs cursor-pointer focus:outline-none"
                    title={isEn ? "Stop generation" : "إيقاف التوليد"}
                  >
                    <StopCircle className="w-4 h-4" />
                    <span className="hidden sm:inline font-sans">{isEn ? "Stop" : "إيقاف"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    id="send-message-btn"
                    onClick={() => {
                      if (isListening) handleToggleVoiceInput();
                      handleSendMessage();
                    }}
                    disabled={!inputPrompt.trim() && uploadedFiles.length === 0}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                      inputPrompt.trim() || uploadedFiles.length > 0
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/50 cursor-pointer"
                        : "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                    }`}
                    title={isEn ? "Send (Enter)" : "إرسال (Enter)"}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Display Active Model and registered API Key ONLY if the user entered an AI key */}
            {false && enteredAIKeys.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-1 text-[11px] text-neutral-500 font-sans">
                <span className="min-w-0 truncate max-w-full"><span className="hidden sm:inline">النموذج النشط: </span>
                  <strong className="text-neutral-200">
                    {models.find((m) => m.id === activeModel)?.name || activeModel}
                  </strong>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-neutral-400 hidden sm:flex items-center gap-1 text-[11px]">
                    <Key className="w-3 h-3 text-emerald-400 shrink-0" />
                    مفتاح الذكاء الاصطناعي المسجل:
                  </span>
                  {enteredAIKeys.map((item) => (
                    <span
                      key={item.providerId}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[11px] transition-all ${
                        item.isCurrent
                          ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-300 font-medium shadow-sm shadow-emerald-950/40"
                          : "bg-neutral-900/90 border-neutral-800 text-neutral-400"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.isCurrent ? "bg-emerald-400 animate-pulse" : "bg-neutral-500"
                        }`}
                      />
                      <span className="font-sans">{item.providerName}:</span>
                      <code dir="ltr" className="hidden sm:inline font-mono text-[10px] px-1 py-0.5 bg-black/40 rounded text-neutral-200">
                        {item.keyMask}
                      </code>
                      {item.isCurrent ? (
                        <span className="text-emerald-400 text-[10px] font-bold mr-0.5">
                          ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            handleSaveSettings({
                              ...settings,
                              selectedProvider: item.providerId,
                            });
                          }}
                          className="text-[10px] text-neutral-400 hover:text-emerald-300 underline cursor-pointer mr-0.5"
                          title="تفعيل هذا المفتاح والمزود"
                        >
                          تفعيل
                        </button>
                      )}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSettingsModalOpen(true)}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 underline cursor-pointer font-sans mr-1"
                    title="إدارة مفاتيح الذكاء الاصطناعي"
                  >
                    ⚙️ إدارة
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <Suspense fallback={null}>
        {/* File Content Preview Modal */}
        {previewModalFile && (
          <FileViewerModal
            file={previewModalFile}
            onClose={() => setPreviewModalFile(null)}
          />
        )}

        {/* Settings Modal */}
        {settingsModalOpen && (
          <SettingsModal
            isOpen={settingsModalOpen}
            onClose={() => setSettingsModalOpen(false)}
            settings={settings}
            onSaveSettings={handleSaveSettings}
            models={models}
            healthStatus={healthStatus}
            sessions={sessions}
            onRestoreSessions={(restoredSessions, mode) => {
              let nextSessions: ChatSession[];
              if (mode === "replace") {
                nextSessions = restoredSessions;
              } else {
                const existingIds = new Set(sessions.map((s) => s.id));
                const fresh = restoredSessions.filter((s) => !existingIds.has(s.id));
                nextSessions = [...fresh, ...sessions];
              }
              setSessions(nextSessions);
              saveSessions(nextSessions);
              if (nextSessions.length > 0 && (mode === "replace" || !currentSessionId)) {
                setCurrentSessionIdState(nextSessions[0].id);
                setCurrentSessionId(nextSessions[0].id);
              }
            }}
          />
        )}

        {/* 1. ⚡ Live Code Sandbox & VS Code Runner Studio (Option 1) */}
        {vscodeModalOpen && (
          <VsCodeModal
            isOpen={vscodeModalOpen}
            onClose={() => setVscodeModalOpen(false)}
            vscodePath={CODE_SERVER_URL || undefined}
            language={uiLang}
          />
        )}

        {sandboxOpen && (
          <CodeSandboxModal
            isOpen={sandboxOpen}
            onClose={() => setSandboxOpen(false)}
            initialHtml={sandboxInitialCode.html}
            initialCss={sandboxInitialCode.css}
            initialJs={sandboxInitialCode.js}
            settings={settings}
            activeModel={activeModel}
            onSendToChat={(prompt) => {
              handleSendMessage(prompt);
            }}
          />
        )}

        {agentModalOpen && (
          <AutonomousAgentModal
            isOpen={agentModalOpen}
            onClose={() => setAgentModalOpen(false)}
            n8nPath={N8N_SERVICE_URL || undefined}
            language={uiLang}
            onOpenInSandbox={(html, css, js) => {
              setSandboxInitialCode({ html, css, js });
              setSandboxOpen(true);
            }}
            onSendToChat={(prompt) => {
              handleSendMessage(prompt);
            }}
          />
        )}

        {/* 3. 🛡️ AI Security Audit & Bug Scanner Modal */}
        {securityModalOpen && (
          <SecurityAuditModal
            isOpen={securityModalOpen}
            onClose={() => setSecurityModalOpen(false)}
            onApplyFixedCode={(code) => {
              setInputPrompt((prev) => (prev ? `${prev}\n\n${code}` : code));
            }}
            onOpenSandboxWithCode={(code) => {
              setSandboxInitialCode({ html: code });
              setSandboxOpen(true);
            }}
          />
        )}

        {/* 4. 🐙 GitHub Repository Inspector & Chat Modal */}
        {githubModalOpen && (
          <GitHubInspectorModal
            isOpen={githubModalOpen}
            onClose={() => setGithubModalOpen(false)}
            onStartRepoChat={(repo, prompt) => {
              handleSendMessage(prompt);
            }}
          />
        )}

        {deploymentHubOpen && (
          <DeploymentHubModal
            isOpen={deploymentHubOpen}
            onClose={() => setDeploymentHubOpen(false)}
            initialPath={deploymentHubPath}
            settings={settings}
            model={activeModel}
            onOpenSettings={() => {
              setDeploymentHubOpen(false);
              setSettingsModalOpen(true);
            }}
          />
        )}

        {flowMapOpen && (
          <InteractiveFlowMapModal
            isOpen={flowMapOpen}
            onClose={() => setFlowMapOpen(false)}
            settings={settings}
            model={activeModel}
            onOpenSettings={() => {
              setFlowMapOpen(false);
              setSettingsModalOpen(true);
            }}
          />
        )}

        {/* 5. 🧭 Onboarding Guide Modal (Explaining What Every Button Does) */}
        {guideModalOpen && (
          <OnboardingGuideModal
            isOpen={guideModalOpen}
            onClose={() => setGuideModalOpen(false)}
            onOpenSandbox={() => setSandboxOpen(true)}
            onOpenAgent={() => setAgentModalOpen(true)}
            onOpenSecurity={() => setSecurityModalOpen(true)}
            onOpenGitHub={() => setGithubModalOpen(true)}
            onOpenDeployments={() => setDeploymentHubOpen(true)}
            onOpenSettings={() => setSettingsModalOpen(true)}
          />
        )}
      </Suspense>

      {/* 6. 🚀 Cyber Splash Screen Loader */}
      {showSplash && (
        <SplashScreen
          language={uiLang}
          onFinish={() => {
            setShowSplash(false);
            try {
              sessionStorage.setItem("fgom21_splash_viewed", "true");
            } catch (_) {}
          }}
        />
      )}
    </div>
  );
}
