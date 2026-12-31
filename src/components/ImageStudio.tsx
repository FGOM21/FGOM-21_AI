import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Send,
  Download,
  Maximize2,
  Square,
  Monitor,
  Smartphone,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  User,
  Plus,
  Check,
  ShieldAlert,
} from "lucide-react";
import { StudioChatMessage } from "../types";
import { loadStudioImageLocally, persistVisionUrlToLocalDb } from "../utils/studioImageCache";

type Aspect = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
type Style = "auto" | "photorealistic" | "cinematic" | "anime" | "3d" | "logo" | "illustration" | "arabic";

type StudioMessage = StudioChatMessage;

interface ImageStudioProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "en";
  sessionId?: string | null;
  initialMessages?: StudioChatMessage[];
  onSaveSession?: (sessionId: string, title: string, messages: StudioChatMessage[]) => void;
  onNewStudioSession?: () => void;
}

const ASPECTS: { id: Aspect; ar: string; en: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "1:1", ar: "مربع", en: "Square", Icon: Square },
  { id: "16:9", ar: "سطح مكتب", en: "Desktop", Icon: Monitor },
  { id: "9:16", ar: "جوال", en: "Mobile", Icon: Smartphone },
  { id: "4:3", ar: "بوستر عرضي", en: "Landscape", Icon: RectangleHorizontal },
  { id: "3:4", ar: "بوستر طولي", en: "Portrait", Icon: RectangleVertical },
];

const STYLES: { id: Style; ar: string; en: string }[] = [
  { id: "auto", ar: "تلقائي", en: "Auto" },
  { id: "photorealistic", ar: "واقعي 8K", en: "Realistic" },
  { id: "cinematic", ar: "سينمائي", en: "Cinematic" },
  { id: "anime", ar: "أنمي", en: "Anime" },
  { id: "3d", ar: "ثلاثي الأبعاد", en: "3D" },
  { id: "illustration", ar: "رسم فني", en: "Illustration" },
  { id: "arabic", ar: "طابع عربي", en: "Arabic" },
  { id: "logo", ar: "شعار", en: "Logo" },
];

const IDEAS_AR = [
  "رؤية السعودية 2030 مدينة مستقبلية وقت الغروب",
  "صقر عربي فوق كثبان الصحراء بإضاءة ذهبية",
  "مكتب عصري هادئ بإضاءة دافئة ليلاً",
  "قصر تراثي في العلا تحت النجوم",
  "سيارة رياضية مستقبلية في شوارع الرياض",
  "شعار عصري بسيط بأسلوب فاخر",
];

const IDEAS_EN = [
  "Saudi Vision 2030 futuristic city at sunset",
  "Arabian falcon over golden desert dunes",
  "Minimalist modern studio desk with warm night lighting",
  "Heritage palace in AlUla under a starry sky",
  "Futuristic sports car on Riyadh streets at night",
  "Clean luxury minimalist brand mark",
];

const ratioClass: Record<Aspect, string> = {
  "1:1": "aspect-square",
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16]",
  "4:3": "aspect-[4/3]",
  "3:4": "aspect-[3/4]",
};

// Live 60fps Silk-Aurora & Stardust Canvas Background (distinct Violet/Amber/Rose creative identity)
const StudioAnimatedCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const particles = Array.from({ length: 52 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.12 - Math.random() * 0.28,
      alpha: 0.18 + Math.random() * 0.45,
      hue: Math.random() > 0.5 ? 268 : Math.random() > 0.5 ? 32 : 318, // violet / warm gold / rose
    }));

    let t = 0;
    const render = () => {
      t += 0.006;
      ctx.clearRect(0, 0, width, height);

      // Soft drifting silk-aurora waves (violet, rose-gold, warm amber)
      const drawWave = (yRatio: number, amp: number, freq: number, speed: number, color: string) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 24) {
          const y =
            height * yRatio +
            Math.sin(x * freq + t * speed) * amp +
            Math.cos(x * freq * 0.6 - t * speed * 0.7) * (amp * 0.5);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };

      drawWave(0.68, 42, 0.0022, 1.1, "rgba(139, 92, 246, 0.055)");
      drawWave(0.75, 36, 0.0028, -0.85, "rgba(244, 114, 182, 0.04)");
      drawWave(0.83, 28, 0.0033, 0.7, "rgba(251, 191, 36, 0.035)");

      // Subtle floating stardust & delicate constellation links
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 85%, 76%, ${p.alpha})`;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = dx * dx + dy * dy;
          if (dist < 13000) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(196, 181, 253, ${(1 - dist / 13000) * 0.11})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

// Resolves either direct URLs or local IndexedDB (idb://...) images privately inside the user's browser
const StudioStoredImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  onClick?: (resolved: string) => void;
}> = ({ src, alt, className, onClick }) => {
  const [resolved, setResolved] = useState<string>(src.startsWith("idb://") ? "" : src);

  useEffect(() => {
    let active = true;
    if (!src.startsWith("idb://")) {
      setResolved(src);
      return;
    }
    loadStudioImageLocally(src.slice(6)).then((url) => {
      if (active && url) setResolved(url);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!resolved) {
    return <div className="w-full aspect-square bg-white/[0.04] animate-pulse rounded-3xl" />;
  }

  return (
    <img
      src={resolved}
      alt={alt}
      onClick={() => onClick?.(resolved)}
      className={className}
    />
  );
};

export const ImageStudio: React.FC<ImageStudioProps> = ({
  isOpen,
  onClose,
  language = "ar",
  sessionId,
  initialMessages = [],
  onSaveSession,
  onNewStudioSession,
}) => {
  const isEn = language === "en";
  const [messages, setMessages] = useState<StudioMessage[]>(initialMessages);
  const [activeId, setActiveId] = useState<string>(() => sessionId || `studio_${Date.now()}`);
  const [input, setInput] = useState("");
  const [attachedImage, setAttachedImage] = useState<{ dataUrl: string; name: string } | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Sync when switching between saved Image Studio sessions from Sidebar
  useEffect(() => {
    const nextId = sessionId || `studio_${Date.now()}`;
    setActiveId(nextId);
    setMessages(initialMessages);
  }, [sessionId]);

  const persistMessages = (nextMsgs: StudioMessage[], explicitTitle?: string) => {
    setMessages(nextMsgs);
    if (!onSaveSession || nextMsgs.length === 0) return;
    const firstUser = nextMsgs.find((m) => m.role === "user" && m.text);
    const title = (explicitTitle || firstUser?.text || (isEn ? "New Image" : "صورة جديدة")).trim().slice(0, 52);
    // Keep storage lightweight & private: strip bulky inline reference base64 when saving to localStorage
    const compact = nextMsgs.map((m) => ({
      ...m,
      referenceImage: m.referenceImage && m.referenceImage.startsWith("data:") ? undefined : m.referenceImage,
    }));
    onSaveSession(activeId, title, compact);
  };

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 120);
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxSrc) setLightboxSrc(null);
        else onClose();
      }
    };
    if (isOpen) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, lightboxSrc, onClose]);

  if (!isOpen) return null;

  const guessAspect = (t: string): Aspect => {
    if (/(?:سطح\s*مكتب|كمبيوتر|لابتوب|يوتيوب|عريض|بانر|16:9|desktop|wallpaper|wide)/i.test(t)) return "16:9";
    if (/(?:جوال|موبايل|ايفون|آيفون|ستوري|عمودي|9:16|phone|mobile|story|vertical)/i.test(t)) return "9:16";
    if (/(?:بوستر|4:3|poster)/i.test(t)) return "4:3";
    return "1:1";
  };

  const guessStyle = (t: string): Style => {
    if (/(?:شعار|لوقو|logo)/i.test(t)) return "logo";
    if (/(?:انمي|أنمي|anime)/i.test(t)) return "anime";
    if (/(?:3d|ثلاثي)/i.test(t)) return "3d";
    if (/(?:سينمائي|cinematic)/i.test(t)) return "cinematic";
    if (/(?:واقعي|حقيقي|realistic|photo)/i.test(t)) return "photorealistic";
    return "auto";
  };

  const handleSend = (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !attachedImage) return;
    const finalPrompt = text || (isEn ? "Recreate this image in ultra-detailed studio quality" : "أعد تصميم هذه الصورة بجودة استوديو فائقة");
    const refImg = attachedImage?.dataUrl;
    setInput("");
    setAttachedImage(null);

    const now = Date.now();
    const userMsg: StudioMessage = {
      id: `u_${now}`,
      role: "user",
      text: finalPrompt,
      referenceImage: refImg,
      timestamp: now,
    };
    const pickerMsg: StudioMessage = {
      id: `a_${now + 1}`,
      role: "assistant",
      pendingPrompt: finalPrompt,
      referenceImage: refImg,
      selectedAspect: guessAspect(finalPrompt),
      selectedStyle: guessStyle(finalPrompt),
      selectedCount: 1,
      status: "picking",
      timestamp: now + 1,
    };

    persistMessages([...messages, userMsg, pickerMsg], finalPrompt);
  };

  const updatePicker = (msgId: string, patch: Partial<StudioMessage>) => {
    setMessages((prev) => {
      const updated = prev.map((m) => (m.id === msgId ? { ...m, ...patch } : m));
      if (onSaveSession && updated.length > 0 && patch.status !== "generating") {
        const firstUser = updated.find((m) => m.role === "user" && m.text);
        const title = (firstUser?.text || (isEn ? "New Image" : "صورة جديدة")).trim().slice(0, 52);
        const compact = updated.map((m) => ({
          ...m,
          referenceImage: m.referenceImage && m.referenceImage.startsWith("data:") ? undefined : m.referenceImage,
        }));
        onSaveSession(activeId, title, compact);
      }
      return updated;
    });
  };

  const handleConfirmGenerate = async (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target || !target.pendingPrompt || target.status === "generating") return;

    const aspect = target.selectedAspect || "1:1";
    const style = target.selectedStyle || "auto";
    const count = target.selectedCount || 1;

    updatePicker(msgId, { status: "generating", error: undefined });

    try {
      const resp = await fetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: target.pendingPrompt,
          aspect,
          style,
          count,
          enhance: true,
          referenceImage: target.referenceImage,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (data?.code === "SAFETY_BLOCKED") {
        updatePicker(msgId, {
          status: "blocked",
          error:
            data?.error ||
            (isEn
              ? "This request violates FGOM21 AI Safety Policy and cannot be generated."
              : "🛡️ عذراً، لا يمكن تنفيذ هذا الطلب لأنه يخالف سياسة السلامة والأمان في FGOM21 AI."),
        });
        return;
      }
      if (!resp.ok || !Array.isArray(data.images) || data.images.length === 0) {
        throw new Error(data?.error || (isEn ? "Could not create image, please retry." : "تعذّر إنشاء الصورة، جرّب مرة ثانية."));
      }
      // Save generated images privately into local browser IndexedDB so history survives refresh with Zero-Database privacy
      const persistedImages = await Promise.all(
        data.images.map((imgUrl: string) => persistVisionUrlToLocalDb(imgUrl))
      );
      updatePicker(msgId, { status: "done", images: persistedImages });
    } catch (e: any) {
      updatePicker(msgId, {
        status: "error",
        error: e?.message || (isEn ? "Unexpected error." : "حدث خطأ غير متوقع."),
      });
    }
  };

  const downloadImage = async (src: string) => {
    try {
      let targetUrl = src;
      if (src.startsWith("idb://")) {
        const localUrl = await loadStudioImageLocally(src.slice(6));
        if (localUrl) targetUrl = localUrl;
      }
      const r = await fetch(targetUrl);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `FGOM21-Studio-${Date.now()}.${blob.type.includes("png") ? "png" : "jpg"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (_) {
      window.open(src, "_blank");
    }
  };

  const ideas = isEn ? IDEAS_EN : IDEAS_AR;

  return (
    <div className="fgom-image-studio relative flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#08070E] text-neutral-100" dir={isEn ? "ltr" : "rtl"}>
      {/* Pure Luxury Silk-Violet & Gold Studio Background Image (Dark Mode Only — Clean Daytime Canvas in Light Mode) */}
      <div className="fgom-dark-only-bg pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300">
        <img
          src="/studio/studio-bg.jpg?v=2"
          alt=""
          aria-hidden="true"
          className="fgom-studio-bg-img absolute inset-0 w-full h-full object-cover object-center scale-105 select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/20 to-black/55" />
      </div>

      {/* Main Chat Area */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6">
        {messages.length === 0 ? (
          /* Clean Minimal Welcome Screen — Zero Logo Box, Pure Editorial Typography */
          <div className="h-full min-h-[420px] max-w-3xl mx-auto flex flex-col items-center justify-center text-center py-10 space-y-6">
            <div className="space-y-3">
              <h2 className="fgom-studio-title text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
                {isEn ? "FGOM21 Image Studio" : "استوديو FGOM21 للصور"}
              </h2>
              <p className="fgom-studio-subtitle text-sm sm:text-base font-medium text-neutral-200 max-w-md mx-auto drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                {isEn
                  ? "Describe what you imagine — choose your size & style, and bring it to life."
                  : "اوصف الصورة اللي في بالك، اختر المقاس والنمط، وننفّذها لك فوراً."}
              </p>
            </div>
          </div>
        ) : (
          /* Interactive Image Chat Thread */
          <div className="max-w-3xl mx-auto py-6 space-y-6 pb-10">
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/[0.07] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4 text-neutral-300" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-neutral-400">{isEn ? "You" : "أنت"}</div>
                      {msg.referenceImage && (
                        <img
                          src={msg.referenceImage}
                          alt="Reference"
                          onClick={() => setLightboxSrc(msg.referenceImage!)}
                          className="w-28 h-28 object-cover rounded-2xl border border-white/15 cursor-zoom-in mb-1.5"
                        />
                      )}
                      <div className="inline-block rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-2.5 text-sm sm:text-base text-neutral-100 leading-relaxed backdrop-blur-md" dir="auto">
                        {msg.text}
                      </div>
                    </div>
                  </div>
                );
              }

              const aspect = msg.selectedAspect || "1:1";
              const style = msg.selectedStyle || "auto";
              const count = msg.selectedCount || 1;

              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="text-xs font-semibold text-violet-300">FGOM21 Studio</div>

                    {/* State 1: Clean Luxury Interactive Picker Card */}
                    {msg.status === "picking" && (
                      <div className="rounded-3xl border border-white/10 bg-[#110F1B]/85 backdrop-blur-xl shadow-2xl shadow-black/60 p-5 sm:p-6 space-y-5">
                        <p className="text-sm sm:text-base font-bold text-white">
                          {isEn
                            ? "Choose the size and style for your image:"
                            : "اختر المقاس والنمط المناسب لصورتك:"}
                        </p>

                        {/* Aspect Ratio Picker */}
                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-neutral-400">{isEn ? "Size" : "المقاس"}</div>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                            {ASPECTS.map(({ id, ar, en, Icon }) => {
                              const active = aspect === id;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => updatePicker(msg.id, { selectedAspect: id })}
                                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
                                    active
                                      ? "bg-violet-500/20 border-violet-400 text-white shadow-md shadow-violet-950/50"
                                      : "bg-white/[0.03] border-white/10 text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                  }`}
                                >
                                  <Icon className="w-4 h-4" />
                                  <span className="truncate max-w-full">{isEn ? en : ar}</span>
                                  <span className="text-[10px] font-mono opacity-60" dir="ltr">{id}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Style Picker — Zero Emojis, Pure Clean Pills */}
                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-neutral-400">{isEn ? "Style" : "النمط"}</div>
                          <div className="flex flex-wrap gap-2">
                            {STYLES.map(({ id, ar, en }) => {
                              const active = style === id;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => updatePicker(msg.id, { selectedStyle: id })}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                                    active
                                      ? "bg-amber-400/15 border-amber-300/70 text-amber-100"
                                      : "bg-white/[0.03] border-white/10 text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                  }`}
                                >
                                  <span>{isEn ? en : ar}</span>
                                  {active && <Check className="w-3 h-3 text-amber-300" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Count + Crisp Monochrome Luxury CTA */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-neutral-400 font-semibold">{isEn ? "Count:" : "العدد:"}</span>
                            <div className="flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/10 p-1">
                              {[1, 2, 4].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => updatePicker(msg.id, { selectedCount: n })}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                    count === n ? "bg-violet-500 text-white" : "text-neutral-400 hover:text-white"
                                  }`}
                                >
                                  {n}×
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleConfirmGenerate(msg.id)}
                            className="px-6 py-2.5 rounded-2xl bg-white hover:bg-neutral-200 text-neutral-950 font-bold text-sm shadow-lg shadow-white/10 transition-all active:scale-95 cursor-pointer"
                          >
                            {isEn ? "Generate" : "ابدأ التوليد الآن"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* State 2: Animated Luxury Loading Card (Violet & Warm Gold) */}
                    {msg.status === "generating" && (
                      <div className={`grid gap-3 ${count > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 max-w-md"}`}>
                        {Array.from({ length: count }).map((_, i) => (
                          <div
                            key={i}
                            className={`relative ${ratioClass[aspect]} max-h-[460px] w-full rounded-3xl overflow-hidden border border-violet-400/25 bg-[#0E0C18] shadow-2xl shadow-black/60`}
                          >
                            <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-violet-500/25 blur-3xl animate-pulse" />
                            <div className="absolute -bottom-12 -right-12 w-48 h-48 rounded-full bg-amber-400/18 blur-3xl animate-pulse" />
                            <div className="absolute inset-0 overflow-hidden">
                              <div className="fgom-vision-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                            </div>
                            <div className="fgom-vision-scanline absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-violet-300 to-transparent shadow-[0_0_16px_rgba(196,181,253,0.9)]" />
                            <div className="relative h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                              <p className="text-xs sm:text-sm font-semibold text-neutral-200">
                                {isEn ? "Creating your image..." : "جاري إنشاء الصورة..."}
                              </p>
                              <div className="w-40 h-1 rounded-full bg-white/10 overflow-hidden">
                                <div className="fgom-vision-progress h-full w-1/2 rounded-full bg-gradient-to-r from-violet-400 via-fuchsia-300 to-amber-300" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* State 3: Pure Transparent Floating Image(s) — Exact Aspect Ratio, Zero Box, Zero Watermark */}
                    {msg.status === "done" && msg.images && (
                      <div className={msg.images.length > 1 ? "grid grid-cols-1 sm:grid-cols-2 gap-3 items-start" : "flex flex-wrap items-start"}>
                        {msg.images.map((src, idx) => (
                          <div
                            key={idx}
                            className="group relative inline-block w-fit max-w-full rounded-3xl overflow-hidden bg-transparent"
                          >
                            <StudioStoredImage
                              src={src}
                              alt="FGOM21 Studio"
                              onClick={(resolved) => setLightboxSrc(resolved)}
                              className="fgom-vision-reveal block w-auto h-auto max-w-full max-h-[540px] rounded-3xl shadow-2xl shadow-black/50 cursor-zoom-in"
                            />
                            <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (src.startsWith("idb://")) {
                                    const u = await loadStudioImageLocally(src.slice(6));
                                    if (u) setLightboxSrc(u);
                                  } else {
                                    setLightboxSrc(src);
                                  }
                                }}
                                title={isEn ? "Zoom" : "تكبير"}
                                className="p-2 rounded-xl bg-black/75 hover:bg-violet-600 text-white backdrop-blur-md border border-white/15 transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadImage(src)}
                                title={isEn ? "Download" : "حفظ الصورة"}
                                className="p-2 rounded-xl bg-black/75 hover:bg-violet-600 text-white backdrop-blur-md border border-white/15 transition-colors cursor-pointer"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* State 4A: Safety Policy Blocked */}
                    {msg.status === "blocked" && (
                      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-200 flex items-start gap-3">
                        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{msg.error}</span>
                      </div>
                    )}

                    {/* State 4: Error with instant retry */}
                    {msg.status === "error" && (
                      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs sm:text-sm text-red-200 flex items-center justify-between gap-3">
                        <span>{msg.error}</span>
                        <button
                          type="button"
                          onClick={() => handleConfirmGenerate(msg.id)}
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-white text-xs font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {isEn ? "Retry" : "إعادة المحاولة"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* Bottom Sleek Chat Input Bar (with Image-Only '+' Upload Button) */}
      <footer className="relative z-10 shrink-0 px-4 sm:px-6 pb-4 pt-2">
        <div className="max-w-3xl mx-auto space-y-2">
          {attachedImage && (
            <div className="inline-flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-[#161324]/95 border border-violet-400/35 backdrop-blur-md shadow-lg">
              <img src={attachedImage.dataUrl} alt={attachedImage.name} className="w-11 h-11 rounded-xl object-cover border border-white/15" />
              <span className="text-xs text-neutral-200 max-w-[180px] truncate" dir="ltr">{attachedImage.name}</span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                aria-label={isEn ? "Remove image" : "إزالة الصورة"}
                className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="relative rounded-3xl border border-white/12 bg-[#12101C]/90 backdrop-blur-xl shadow-2xl shadow-black/70 focus-within:border-violet-400/60 transition-all">
            {/* Hidden Image-Only File Input (Strictly images only — NO other files!) */}
            <input
              ref={imageFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file || !file.type.startsWith("image/")) return;
                const reader = new FileReader();
                reader.onload = () => {
                  setAttachedImage({ dataUrl: String(reader.result || ""), name: file.name });
                };
                reader.readAsDataURL(file);
              }}
            />

            {/* '+' Image-Only Button */}
            <button
              type="button"
              onClick={() => imageFileInputRef.current?.click()}
              title={isEn ? "Attach image only" : "إرفاق صورة فقط"}
              aria-label={isEn ? "Attach image only" : "إرفاق صورة فقط"}
              className={`absolute ${isEn ? "left-2.5" : "right-2.5"} top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-neutral-200 hover:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer`}
            >
              <Plus className="w-5 h-5" />
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              dir="auto"
              placeholder={isEn ? "Describe the image you want..." : "اوصف الصورة اللي تبيها..."}
              className={`block w-full min-h-[54px] max-h-36 bg-transparent py-3.5 text-sm sm:text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none resize-none leading-6 px-14`}
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!input.trim() && !attachedImage}
              aria-label={isEn ? "Send" : "إرسال"}
              className={`absolute ${isEn ? "right-2.5" : "left-2.5"} top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                input.trim() || attachedImage
                  ? "bg-white hover:bg-neutral-200 text-neutral-950 shadow-md cursor-pointer"
                  : "bg-white/10 text-neutral-500 cursor-not-allowed"
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <div className="relative max-w-6xl w-full flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxSrc} alt="FGOM21 Studio" className="max-h-[82vh] w-auto rounded-2xl shadow-2xl" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadImage(lightboxSrc)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 text-sm font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {isEn ? "Download" : "حفظ الصورة"}
              </button>
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold cursor-pointer"
              >
                <X className="w-4 h-4" />
                {isEn ? "Close" : "إغلاق"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageStudio;
