import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { AppBuilderSavedProject, AppSettings } from "../types";
import { getSavedWorldLanguage } from "../data/languages";

interface AppBuilderStudioProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  userSettings?: AppSettings;
  sessionId?: string | null;
  initialProject?: AppBuilderSavedProject | null;
  onSaveSession?: (sessionId: string, title: string, project: AppBuilderSavedProject) => void;
}

interface StudioProviderConfig {
  apiProtocol: "google" | "openai" | "anthropic";
  apiKey: string;
  baseUrl: string;
  model: string;
}

function resolveStudioProviderFromSettings(settings?: AppSettings): StudioProviderConfig | null {
  if (!settings?.apiKeys) return null;
  const prov = (settings.selectedProvider || "gemini").toLowerCase();
  const keys = settings.apiKeys;

  const mapByProvider: Record<string, () => StudioProviderConfig | null> = {
    gemini: () => {
      const k = keys.gemini?.trim();
      return k
        ? {
            apiProtocol: "google",
            apiKey: k,
            baseUrl: "https://generativelanguage.googleapis.com",
            model: "gemini-3.5-flash-lite",
          }
        : null;
    },
    openai: () => {
      const k = keys.openai?.trim();
      return k
        ? {
            apiProtocol: "openai",
            apiKey: k,
            baseUrl: "https://api.openai.com/v1",
            model: "gpt-4o-mini",
          }
        : null;
    },
    anthropic: () => {
      const k = keys.anthropic?.trim();
      return k
        ? {
            apiProtocol: "anthropic",
            apiKey: k,
            baseUrl: "https://api.anthropic.com",
            model: "claude-3-5-sonnet-latest",
          }
        : null;
    },
    openrouter: () => {
      const k = keys.openrouter?.trim();
      return k
        ? {
            apiProtocol: "openai",
            apiKey: k,
            baseUrl: "https://openrouter.ai/api/v1",
            model: "google/gemini-2.5-flash",
          }
        : null;
    },
    deepseek: () => {
      const k = keys.deepseek?.trim();
      return k
        ? {
            apiProtocol: "openai",
            apiKey: k,
            baseUrl: "https://api.deepseek.com/v1",
            model: "deepseek-chat",
          }
        : null;
    },
    mistral: () => {
      const k = keys.mistral?.trim();
      return k
        ? {
            apiProtocol: "openai",
            apiKey: k,
            baseUrl: "https://api.mistral.ai/v1",
            model: "mistral-large-latest",
          }
        : null;
    },
    groq: () => {
      const k = keys.groq?.trim();
      return k
        ? {
            apiProtocol: "openai",
            apiKey: k,
            baseUrl: "https://api.groq.com/openai/v1",
            model: "llama-3.3-70b-versatile",
          }
        : null;
    },
  };

  // Prefer the user's currently selected provider if it has a key, otherwise check any configured key
  if (mapByProvider[prov]) {
    const picked = mapByProvider[prov]();
    if (picked) return picked;
  }
  for (const fn of Object.values(mapByProvider)) {
    const picked = fn();
    if (picked) return picked;
  }
  return null;
}

const CACHED_STUDIO_URL_KEY = "fgom21_opendesign_url";

function getInitialCachedStudioUrl(): string | null {
  try {
    const cached = sessionStorage.getItem(CACHED_STUDIO_URL_KEY);
    if (cached && /^https?:\/\//i.test(cached)) return cached;
  } catch {
    // ignore storage errors
  }
  return null;
}

export const AppBuilderStudio: React.FC<AppBuilderStudioProps> = ({
  isOpen,
  language = "ar",
  userSettings,
}) => {
  const isEn = language === "en";
  const [openDesignUrl, setOpenDesignUrl] = useState<string | null>(() => getInitialCachedStudioUrl());
  const [checking, setChecking] = useState(() => !getInitialCachedStudioUrl());
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [worldLang, setWorldLang] = useState<string>(() => getSavedWorldLanguage() || language);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasSyncedOnceRef = useRef(false);

  const studioProviderConfig = useMemo(
    () => resolveStudioProviderFromSettings(userSettings),
    [userSettings]
  );

  const pushProviderToStudio = useCallback(
    (reloadIfChanged: boolean) => {
      try {
        const win = iframeRef.current?.contentWindow;
        if (!win) return;
        win.postMessage(
          {
            type: "fgom21:sync-provider",
            providerConfig: studioProviderConfig,
            reloadIfChanged,
          },
          "*"
        );
      } catch {
        // ignore cross-window timing issues
      }
    },
    [studioProviderConfig]
  );

  useEffect(() => {
    const syncLang = () => setWorldLang(getSavedWorldLanguage() || language);
    syncLang();
    window.addEventListener("fgom21:lang-changed", syncLang);
    return () => window.removeEventListener("fgom21:lang-changed", syncLang);
  }, [language]);

  // Live-sync whenever user changes API key or provider in FGOM21 AI Settings
  useEffect(() => {
    if (!openDesignUrl) return;
    if (hasSyncedOnceRef.current) {
      pushProviderToStudio(true);
    }
  }, [studioProviderConfig, openDesignUrl, pushProviderToStudio]);

  const checkStudio = useCallback(async () => {
    try {
      const res = await fetch("/api/opendesign/status");
      const data = await res.json();
      if (data?.online && data?.url) {
        setOpenDesignUrl(data.url);
        try {
          sessionStorage.setItem(CACHED_STUDIO_URL_KEY, data.url);
        } catch {
          // ignore
        }
        setChecking(false);
        return true;
      } else {
        setOpenDesignUrl(null);
        try {
          sessionStorage.removeItem(CACHED_STUDIO_URL_KEY);
        } catch {
          // ignore
        }
      }
    } catch {
      setOpenDesignUrl(null);
    }
    setChecking(false);
    return false;
  }, []);

  // Preload & warm Studio immediately on mount so opening App Builder is 0ms instant
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const run = async () => {
      const ok = await checkStudio();
      if (!ok && alive) {
        timer = setInterval(async () => {
          const ready = await checkStudio();
          if (ready && timer) {
            clearInterval(timer);
            timer = null;
          }
        }, 2500);
      }
    };
    void run();

    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [checkStudio]);

  if (openDesignUrl) {
    const sep = openDesignUrl.includes("?") ? "&" : "?";
    const studioSrc = `${openDesignUrl}${sep}lang=${encodeURIComponent(worldLang || "ar")}`;
    return (
      <div
        className={
          isOpen
            ? "relative flex-1 w-full h-full flex flex-col overflow-hidden bg-[#07090B]"
            : "hidden"
        }
        aria-hidden={!isOpen}
      >
        {isOpen && !iframeLoaded && (
          <div
            dir={isEn ? "ltr" : "rtl"}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#07090B] text-white transition-opacity duration-300"
          >
            <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            </div>
            <p className="text-xs font-semibold text-zinc-400">
              {isEn ? "Opening FGOM21 App Builder..." : "جاري فتح باني التطبيقات..."}
            </p>
          </div>
        )}
        <iframe
          ref={iframeRef}
          key={studioSrc}
          src={studioSrc}
          onLoad={() => {
            setIframeLoaded(true);
            hasSyncedOnceRef.current = true;
            pushProviderToStudio(false);
          }}
          title="FGOM21 Studio — App Builder"
          className="w-full h-full border-0 flex-1"
          allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
        />
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className="flex-1 w-full h-full flex flex-col items-center justify-center gap-4 bg-[#07090B] text-white p-6"
    >
      <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
        <Loader2 className="w-7 h-7 text-emerald-400 animate-spin" />
      </div>
      <div className="text-center space-y-1.5 max-w-md">
        <h2 className="text-lg font-bold tracking-tight text-white">
          {isEn ? "Starting FGOM21 App Builder Studio..." : "جاري تشغيل استوديو باني التطبيقات..."}
        </h2>
        <p className="text-sm text-zinc-400">
          {checking
            ? isEn
              ? "Connecting to the local Studio engine and AI runtime..."
              : "جاري الاتصال بمحرك الاستوديو وربط الذكاء الاصطناعي..."
            : isEn
            ? "Waiting for Studio engine to come online — retrying automatically."
            : "بانتظار جاهزية محرك الاستوديو — يتم إعادة الاتصال تلقائياً."}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          setChecking(true);
          void checkStudio();
        }}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition"
      >
        <RefreshCw className="w-4 h-4" />
        <span>{isEn ? "Retry Now" : "إعادة المحاولة الآن"}</span>
      </button>
    </div>
  );
};
