import React, { useEffect, useState, useRef } from "react";

interface SplashScreenProps {
  onFinish: () => void;
  language?: "ar" | "en";
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish, language = "ar" }) => {
  const isEn = language === "en";
  const [progress, setProgress] = useState(4);
  const [stepIdx, setStepIdx] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const statusLines = isEn
    ? [
        "Initializing FGOM21 AI workspace...",
        "Syncing AI coding & vision engines...",
        "Activating zero-database security shield...",
        "Workspace ready",
      ]
    : [
        "جاري تهيئة منظومة FGOM21 AI...",
        "تجهيز محركات الذكاء الاصطناعي والاستوديو...",
        "تفعيل درع الأمان والخصوصية المحلية...",
        "المنصة جاهزة للانطلاق",
      ];

  useEffect(() => {
    const start = performance.now();
    const duration = 2750; // Smooth ~2.75s fill + fade out (~3.2s total)
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      // Smooth easeOutCubic curve
      const eased = 1 - Math.pow(1 - ratio, 2.4);
      const pct = Math.max(4, Math.round(eased * 100));
      setProgress(pct);

      if (pct < 32) setStepIdx(0);
      else if (pct < 68) setStepIdx(1);
      else if (pct < 96) setStepIdx(2);
      else setStepIdx(3);

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    const fadeTimer = setTimeout(() => setIsFadingOut(true), 2950);
    const doneTimer = setTimeout(() => onFinishRef.current(), 3300);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      dir={isEn ? "ltr" : "rtl"}
      className={`fgom-splash-screen fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060608] text-neutral-100 transition-opacity duration-350 ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle Linear Architectural Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Soft Emerald Ambient Horizon Glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[260px] rounded-full bg-[#00d992]/[0.09] blur-[130px]" />

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm px-6 gap-7">
        {/* Luxury Typographic Wordmark */}
        <div className="text-center space-y-2.5">
          <h1 className="fgom-splash-title text-3xl sm:text-4xl font-black font-mono tracking-[0.12em] text-white">
            FGOM21 AI
          </h1>
          <p className="fgom-splash-sub text-xs sm:text-sm font-medium text-neutral-400 transition-all duration-300 min-h-[20px]">
            {statusLines[stepIdx]}
          </p>
        </div>

        {/* Sleek High-Precision Progress Bar (Zero Spinner) */}
        <div className="w-full space-y-2.5">
          <div className="fgom-splash-track relative w-full h-2 rounded-full bg-[#141516] border border-[#23252a] overflow-hidden">
            <div
              className="fgom-splash-fill relative h-full rounded-full transition-[width] duration-75 ease-linear"
              style={{
                width: `${progress}%`,
                background: "linear-gradient(90deg, #059669 0%, #10b981 55%, #00d992 100%)",
                boxShadow: "0 0 14px rgba(16, 185, 129, 0.5)",
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500" dir="ltr">
            <span>FGOM21 OS</span>
            <span className="fgom-splash-pct text-[#00d992] font-bold">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
