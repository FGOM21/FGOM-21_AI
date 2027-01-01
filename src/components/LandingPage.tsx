import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Radio,
  BarChart3,
  Search,
  Box,
  Code2,
  Headphones,
  ShieldCheck,
  Zap,
  Sparkles,
  Check,
  X,
  Globe,
  Github,
  Cpu,
  Layers,
  Lock,
  Play,
  Activity,
  Sun,
  Moon,
  Palette,
  ChevronDown,
  KeyRound,
  PauseCircle,
  LayoutGrid,
} from "lucide-react";
import { WORLD_LANGUAGES, getSavedWorldLanguage, saveWorldLanguage } from "../data/languages";

interface LandingPageProps {
  onEnterPlatform: () => void;
  uiLanguage: "ar" | "en";
  onToggleLanguage: () => void;
  onOpenSupport?: () => void;
}

// Crisp Brand Logos for AI Benchmark Comparison
const BrandLogo: React.FC<{ id: "fgom21" | "chatgpt" | "claude" | "perplexity"; isDark?: boolean }> = ({ id, isDark = false }) => {
  if (id === "fgom21") {
    return (
      <img
        src="/logo.png"
        alt="FGOM21 AI"
        className={`w-6 h-6 rounded-md border object-cover shrink-0 ${isDark ? "border-emerald-500/40" : "border-emerald-200"}`}
      />
    );
  }
  if (id === "chatgpt") {
    return (
      <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 border ${isDark ? "bg-white/10 border-white/20" : "bg-neutral-900/10 border-neutral-900/25"}`}>
        <svg viewBox="0 0 24 24" className={`w-3.5 h-3.5 ${isDark ? "text-white" : "text-[#111827]"}`} fill="currentColor">
          <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07zM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.65zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.85-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.68 8.1v-5.68a.79.79 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08L8.7 5.46a.8.8 0 0 0-.39.68v6.72zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3z" />
        </svg>
      </span>
    );
  }
  if (id === "claude") {
    return (
      <span className="w-6 h-6 rounded-md bg-[#D97757]/12 border border-[#D97757]/30 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#D97757]" fill="currentColor">
          <path d="M12 2l2.1 6.7L20.8 6l-4.5 5.4L22 14.5l-6.9.7L17 22l-5-4.9L7 22l1.9-6.8L2 14.5l5.7-3.1L3.2 6l6.7 2.7L12 2z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="w-6 h-6 rounded-md bg-[#1D6FA5]/12 border border-[#1D6FA5]/30 flex items-center justify-center shrink-0">
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#1D6FA5]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18M4.5 7.5 12 12l7.5-4.5M4.5 16.5 12 12l7.5 4.5M7 4.5v5L12 12l5-2.5v-5" />
      </svg>
    </span>
  );
};

// ============================================================================
// 60FPS LUXURY 3D SHADED AI CORE + ORBITAL RINGS (Interactive Mouse-Reactive)
// ============================================================================
const NeuralSphere3D: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let rotY = 0;
    let rotX = 0.28;
    let targetRotX = 0.28;
    let mouseOffsetX = 0;
    let t = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 440;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Dense Fibonacci 3D lattice nodes
    const numPoints = 140;
    const points: Array<{ x: number; y: number; z: number; accent: boolean }> = [];
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = phi * i;
      points.push({
        x: Math.cos(theta) * radius,
        y,
        z: Math.sin(theta) * radius,
        accent: i % 3 === 0,
      });
    }

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      mouseOffsetX = nx * 0.016;
      targetRotX = 0.28 + ny * 0.5;
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const render = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const R = 132;
      t += 0.025;

      rotY += 0.0055 + mouseOffsetX;
      rotX += (targetRotX - rotX) * 0.06;

      // 1. Soft 3D floor shadow underneath the floating orb
      const shadowGrad = ctx.createRadialGradient(cx, cy + 168, 6, cx, cy + 168, 120);
      shadowGrad.addColorStop(0, "rgba(15, 23, 42, 0.14)");
      shadowGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 168, 118, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer atmospheric halo
      const haloGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 195);
      haloGrad.addColorStop(0, "rgba(16, 185, 129, 0.18)");
      haloGrad.addColorStop(0.55, "rgba(6, 182, 212, 0.08)");
      haloGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 195, 0, Math.PI * 2);
      ctx.fill();

      // 3. Shaded 3D Glassy Dark-Emerald Core Sphere (real 3D specular lighting!)
      const sphereGrad = ctx.createRadialGradient(cx - 42, cy - 46, 10, cx, cy, R);
      sphereGrad.addColorStop(0, "#34D399");
      sphereGrad.addColorStop(0.28, "#059669");
      sphereGrad.addColorStop(0.68, "#0F172A");
      sphereGrad.addColorStop(1, "#020617");
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.shadowColor = "rgba(16, 185, 129, 0.35)";
      ctx.shadowBlur = 32;
      ctx.fill();
      ctx.restore();

      // Specular glass highlight arc on the 3D sphere
      const specGrad = ctx.createRadialGradient(cx - 38, cy - 42, 2, cx - 32, cy - 36, 56);
      specGrad.addColorStop(0, "rgba(255, 255, 255, 0.55)");
      specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.arc(cx - 32, cy - 36, 56, 0, Math.PI * 2);
      ctx.fill();

      // 4. Dual Tilted 3D Orbital Rings + Orbiting Light Satellites
      const rings = [
        { rx: R * 1.32, ry: R * 0.38, tilt: 0.42 + Math.sin(t * 0.2) * 0.08, speed: t * 0.9, color: "rgba(16, 185, 129, 0.45)", dot: "#10B981" },
        { rx: R * 1.24, ry: R * 0.44, tilt: -0.58 + Math.cos(t * 0.2) * 0.08, speed: -t * 0.75 + 2.1, color: "rgba(6, 182, 212, 0.42)", dot: "#06B6D4" },
      ];
      for (const ring of rings) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Glowing satellite pulse along the ring
        const sx = Math.cos(ring.speed) * ring.rx;
        const sy = Math.sin(ring.speed) * ring.ry;
        ctx.fillStyle = ring.dot;
        ctx.shadowColor = ring.dot;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Rotating 3D Outer Neural Mesh Shell
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = points.map((p) => {
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;
        const scale = 360 / (360 - z2 * R);
        return {
          sx: cx + x1 * R * scale,
          sy: cy + y2 * R * scale,
          z: z2,
          scale,
          accent: p.accent,
        };
      });

      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        if (a.z < -0.25) continue;
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          if (b.z < -0.25) continue;
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const distSq = dx * dx + dy * dy;
          if (distSq < 1450) {
            const alpha = (1 - distSq / 1450) * 0.36 * ((a.z + b.z + 2) / 4);
            if (alpha > 0.03) {
              ctx.strokeStyle = a.accent
                ? `rgba(6, 182, 212, ${alpha.toFixed(3)})`
                : `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(a.sx, a.sy);
              ctx.lineTo(b.sx, b.sy);
              ctx.stroke();
            }
          }
        }
      }

      projected.sort((a, b) => a.z - b.z);
      for (const p of projected) {
        const alpha = Math.max(0.18, Math.min(0.95, (p.z + 1.1) / 2.1));
        const r = (p.accent ? 2.6 : 1.8) * p.scale;
        ctx.fillStyle = p.z > 0.1
          ? p.accent
            ? `rgba(34, 211, 238, ${alpha.toFixed(2)})`
            : `rgba(52, 211, 153, ${alpha.toFixed(2)})`
          : `rgba(15, 23, 42, ${(alpha * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-[310px] h-[310px] sm:w-[400px] sm:h-[400px] lg:w-[440px] lg:h-[440px] select-none pointer-events-none"
    />
  );
};

// ============================================================================
// INTERACTIVE 3D TILT CARD
// ============================================================================
const TiltCard: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => {
  const [transform, setTransform] = useState("perspective(900px) rotateX(0deg) rotateY(0deg)");

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-3px)`
    );
  };

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={() => setTransform("perspective(900px) rotateX(0deg) rotateY(0deg)")}
      style={{ transform, transition: "transform 180ms ease-out" }}
      className={className}
    >
      {children}
    </div>
  );
};

interface BenchmarkRow {
  id: "fgom21" | "chatgpt" | "claude" | "perplexity";
  name: string;
  score: number;
  badge: string;
  barClass: string;
  textColor: string;
  badgeClass: string;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterPlatform,
  uiLanguage,
  onToggleLanguage,
  onOpenSupport,
}) => {
  const isEn = uiLanguage === "en";
  const dir = isEn ? "ltr" : "rtl";
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const [selectedMetric, setSelectedMetric] = useState<"overall" | "speed" | "arabic" | "dev">("overall");
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [activeNavSection, setActiveNavSection] = useState<string>("");
  const scrollAnimRef = useRef<number | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  // Smooth JavaScript Animated Scroll (requestAnimationFrame + easeInOutQuint)
  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    const target = document.getElementById(sectionId);
    if (!target) return;

    if (scrollAnimRef.current !== null) {
      cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }

    const headerOffset = 76;
    const startY = window.scrollY;
    const targetY = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
    const distance = targetY - startY;
    const duration = Math.min(950, Math.max(480, Math.abs(distance) * 0.45));
    let startTime: number | null = null;

    const easeInOutQuint = (t: number) =>
      t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

    const cancelOnUserInput = () => {
      if (scrollAnimRef.current !== null) {
        cancelAnimationFrame(scrollAnimRef.current);
        scrollAnimRef.current = null;
      }
      window.removeEventListener("wheel", cancelOnUserInput);
      window.removeEventListener("touchstart", cancelOnUserInput);
    };

    window.addEventListener("wheel", cancelOnUserInput, { passive: true });
    window.addEventListener("touchstart", cancelOnUserInput, { passive: true });

    setActiveNavSection(sectionId);

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeInOutQuint(progress);
      window.scrollTo(0, startY + distance * eased);

      if (progress < 1) {
        scrollAnimRef.current = requestAnimationFrame(step);
      } else {
        scrollAnimRef.current = null;
        window.removeEventListener("wheel", cancelOnUserInput);
        window.removeEventListener("touchstart", cancelOnUserInput);
        try {
          window.history.replaceState(null, "", `#${sectionId}`);
        } catch {}
      }
    };

    scrollAnimRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    // Silent background pre-wake for App Builder Studio while visitor browses the landing page
    fetch("/api/opendesign/status").catch(() => {});
  }, []);

  useEffect(() => {
    const ids = ["features", "achievements", "analytics", "compare"];
    const handleScrollSpy = () => {
      const scrollPos = window.scrollY + 140;
      let current = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollPos) {
          current = id;
        }
      }
      setActiveNavSection(current);
    };
    window.addEventListener("scroll", handleScrollSpy, { passive: true });
    handleScrollSpy();
    return () => {
      window.removeEventListener("scroll", handleScrollSpy);
      if (scrollAnimRef.current !== null) cancelAnimationFrame(scrollAnimRef.current);
    };
  }, []);
  const [worldLang, setWorldLang] = useState<string>(() => getSavedWorldLanguage() || uiLanguage);
  const currentLangDef = WORLD_LANGUAGES.find((l) => l.code === worldLang) || WORLD_LANGUAGES[0];

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [langMenuOpen]);

  const handlePickWorldLang = (code: string) => {
    const picked = WORLD_LANGUAGES.find((l) => l.code === code) || WORLD_LANGUAGES[0];
    setWorldLang(picked.code);
    saveWorldLanguage(picked.code);
    setLangMenuOpen(false);
    if ((picked.uiMode === "en" && !isEn) || (picked.uiMode === "ar" && isEn)) {
      onToggleLanguage();
    }
  };
  const [landingTheme, setLandingTheme] = useState<"light" | "dark">(() => {
    try {
      return localStorage.getItem("fgom21_landing_theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const isDark = landingTheme === "dark";

  const toggleLandingTheme = () => {
    const next = isDark ? "light" : "dark";
    setLandingTheme(next);
    try {
      localStorage.setItem("fgom21_landing_theme", next);
    } catch {}
  };

  const brandStyles = {
    fgom21: {
      barClass: "bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400",
      textColor: isDark ? "text-emerald-400" : "text-emerald-700",
      badgeClass: isDark
        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
        : "bg-emerald-50 text-emerald-700 border border-emerald-200",
    },
    chatgpt: {
      barClass: isDark ? "bg-neutral-200" : "bg-[#111827]",
      textColor: isDark ? "text-neutral-200" : "text-[#111827]",
      badgeClass: isDark
        ? "bg-white/10 text-neutral-200 border border-white/15"
        : "bg-neutral-100 text-[#1F2937] border border-neutral-300",
    },
    claude: {
      barClass: "bg-[#D97757]",
      textColor: isDark ? "text-[#E69378]" : "text-[#C25E3E]",
      badgeClass: isDark
        ? "bg-[#D97757]/15 text-[#F0A58C] border border-[#D97757]/35"
        : "bg-[#D97757]/10 text-[#C25E3E] border border-[#D97757]/25",
    },
    perplexity: {
      barClass: "bg-[#2080BE]",
      textColor: isDark ? "text-[#58B4EE]" : "text-[#1D6FA5]",
      badgeClass: isDark
        ? "bg-[#1D6FA5]/20 text-[#7CC4F2] border border-[#1D6FA5]/40"
        : "bg-[#1D6FA5]/10 text-[#1D6FA5] border border-[#1D6FA5]/25",
    },
  };

  const benchmarkData: Record<"overall" | "speed" | "arabic" | "dev", BenchmarkRow[]> = {
    overall: [
      { id: "fgom21", name: "FGOM21 AI", score: 94, badge: isEn ? "Free All-in-One" : "مجاني وشامل", ...brandStyles.fgom21 },
      { id: "chatgpt", name: "ChatGPT Plus", score: 91, badge: isEn ? "$20 / month" : "75 ر.س شهرياً", ...brandStyles.chatgpt },
      { id: "claude", name: "Claude Pro", score: 90, badge: isEn ? "$20 / month" : "75 ر.س شهرياً", ...brandStyles.claude },
      { id: "perplexity", name: "Perplexity Pro", score: 86, badge: isEn ? "$20 / month" : "75 ر.س شهرياً", ...brandStyles.perplexity },
    ],
    speed: [
      { id: "fgom21", name: "FGOM21 AI", score: 92, badge: isEn ? "Fast Live Engine" : "استجابة فورية", ...brandStyles.fgom21 },
      { id: "perplexity", name: "Perplexity Pro", score: 90, badge: isEn ? "Fast Search" : "بحث سريع", ...brandStyles.perplexity },
      { id: "chatgpt", name: "ChatGPT Plus", score: 88, badge: isEn ? "Fast" : "سريع", ...brandStyles.chatgpt },
      { id: "claude", name: "Claude Pro", score: 87, badge: isEn ? "Balanced" : "متوازن", ...brandStyles.claude },
    ],
    arabic: [
      { id: "fgom21", name: "FGOM21 AI", score: 95, badge: isEn ? "Native Arabic RTL" : "واجهة عربية أصيلة", ...brandStyles.fgom21 },
      { id: "chatgpt", name: "ChatGPT Plus", score: 91, badge: isEn ? "Excellent" : "ممتاز", ...brandStyles.chatgpt },
      { id: "claude", name: "Claude Pro", score: 90, badge: isEn ? "Excellent" : "ممتاز", ...brandStyles.claude },
      { id: "perplexity", name: "Perplexity Pro", score: 84, badge: isEn ? "Good" : "جيد", ...brandStyles.perplexity },
    ],
    dev: [
      { id: "fgom21", name: "FGOM21 AI", score: 96, badge: isEn ? "VS Code + UI/UX + 3D GitHub" : "تطوير وتصميم متكامل", ...brandStyles.fgom21 },
      { id: "claude", name: "Claude Pro", score: 88, badge: isEn ? "Artifacts Preview" : "معاينة Artifacts", ...brandStyles.claude },
      { id: "chatgpt", name: "ChatGPT Plus", score: 86, badge: isEn ? "Canvas Editor" : "محرر Canvas", ...brandStyles.chatgpt },
      { id: "perplexity", name: "Perplexity Pro", score: 74, badge: isEn ? "Research Focus" : "بحث ومصادر", ...brandStyles.perplexity },
    ],
  };

  return (
    <div
      dir={dir}
      className={`min-h-screen antialiased overflow-x-hidden relative transition-colors duration-300 ${
        isDark
          ? "bg-[#060608] text-[#f7f8f8] selection:bg-[#00d992]/25 selection:text-[#00d992]"
          : "bg-[#f8fafc] text-[#0f172a] selection:bg-emerald-100 selection:text-emerald-900"
      }`}
    >
      {/* Multi-Layered Aurora Mesh + Architectural Luminous Grid Backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage: isDark
            ? "radial-gradient(ellipse 80% 50% at 50% -15%, rgba(0,217,146,0.22), transparent 65%), radial-gradient(ellipse 55% 45% at 88% 28%, rgba(6,182,212,0.16), transparent 65%), radial-gradient(ellipse 55% 48% at 12% 72%, rgba(99,102,241,0.17), transparent 68%), radial-gradient(ellipse 45% 40% at 75% 92%, rgba(16,185,129,0.14), transparent 65%)"
            : "radial-gradient(ellipse 80% 50% at 50% -15%, rgba(16,185,129,0.18), transparent 65%), radial-gradient(ellipse 55% 45% at 88% 28%, rgba(14,165,233,0.14), transparent 65%), radial-gradient(ellipse 55% 48% at 12% 75%, rgba(99,102,241,0.13), transparent 68%)",
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.4]"
        style={{
          backgroundImage: isDark
            ? "linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)"
            : "linear-gradient(to right, rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.04) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
        }}
      />
      <div className={`pointer-events-none fixed -top-36 left-1/2 -translate-x-1/2 w-[960px] h-[440px] rounded-full blur-[150px] ${isDark ? "bg-[#00d992]/14" : "bg-emerald-300/18"}`} />
      <div className={`pointer-events-none fixed top-[38%] -left-24 w-[460px] h-[460px] rounded-full blur-[150px] ${isDark ? "bg-indigo-500/12" : "bg-indigo-300/15"}`} />
      <div className={`pointer-events-none fixed bottom-0 right-0 w-[560px] h-[380px] rounded-full blur-[150px] ${isDark ? "bg-cyan-500/12" : "bg-cyan-300/15"}`} />

      {/* 1. SEAMLESS TRANSPARENT HEADER (ZERO BORDER LINE) */}
      <header className="sticky top-0 z-50 bg-transparent border-0 shadow-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center">
            <span className={`font-black text-lg sm:text-xl tracking-tight ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
              FGOM21 AI
            </span>
          </div>

          <nav className={`hidden md:flex items-center gap-7 text-xs font-bold ${isDark ? "text-neutral-300" : "text-[#374151]"}`}>
            {[
              { id: "features", label: isEn ? "Features" : "المميزات" },
              { id: "achievements", label: isEn ? "Achievements" : "الإنجازات" },
              { id: "analytics", label: isEn ? "Analytics & Benchmarks" : "التحليل والإحصائيات" },
              { id: "compare", label: isEn ? "Why FGOM21 AI?" : "لماذا FGOM21 AI؟" },
            ].map((item) => {
              const isActive = activeNavSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => scrollToSection(e, item.id)}
                  className={`relative py-1 transition-colors duration-200 ${
                    isActive
                      ? isDark
                        ? "text-emerald-400"
                        : "text-emerald-700"
                      : isDark
                      ? "hover:text-emerald-400"
                      : "hover:text-emerald-700"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="fgom-header-nav-indicator"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full ${
                        isDark ? "bg-emerald-400" : "bg-emerald-600"
                      }`}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Professional Day / Night Toggle Button */}
            <button
              type="button"
              onClick={toggleLandingTheme}
              title={isDark ? (isEn ? "Switch to Light Mode" : "تفعيل الوضع الصباحي") : (isEn ? "Switch to Dark Mode" : "تفعيل الوضع الليلي")}
              aria-label={isDark ? "Light mode" : "Dark mode"}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                isDark
                  ? "bg-neutral-900/90 hover:bg-neutral-800 border-neutral-800 text-amber-300"
                  : "bg-white/85 hover:bg-slate-100 border-slate-200/80 text-[#374151]"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{isEn ? "Day" : "صباحي"}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">{isEn ? "Night" : "ليلي"}</span>
                </>
              )}
            </button>

            {/* 12-Language World Selector Dropdown */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                aria-expanded={langMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setLangMenuOpen((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all duration-200 active:scale-[0.97] ${
                  langMenuOpen
                    ? isDark
                      ? "bg-neutral-800 border-emerald-500/50 text-white ring-2 ring-emerald-500/15"
                      : "bg-white border-emerald-500/60 text-[#111827] ring-2 ring-emerald-500/15 shadow-sm"
                    : isDark
                    ? "bg-neutral-900/90 hover:bg-neutral-800 border-neutral-800 text-neutral-200"
                    : "bg-white/80 hover:bg-slate-100 border-slate-200/80 text-[#374151]"
                }`}
              >
                <motion.span
                  className="inline-flex items-center justify-center"
                  animate={{ rotate: langMenuOpen ? 24 : 0, scale: langMenuOpen ? 1.08 : 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                >
                  <Globe className={`w-3.5 h-3.5 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
                </motion.span>
                <span>{currentLangDef.short}</span>
                <motion.span
                  className="inline-flex items-center justify-center"
                  animate={{ rotate: langMenuOpen ? 180 : 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 26 }}
                >
                  <ChevronDown className={`w-3 h-3 transition-opacity duration-200 ${langMenuOpen ? "opacity-100 text-emerald-500" : "opacity-60"}`} />
                </motion.span>
              </button>

              <AnimatePresence>
                {langMenuOpen && (
                  <motion.div
                    role="listbox"
                    initial={{ opacity: 0, y: -8, scale: 0.94, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -6, scale: 0.95, filter: "blur(4px)" }}
                    transition={{ type: "spring", stiffness: 480, damping: 30, mass: 0.72 }}
                    style={{ transformOrigin: isEn ? "top right" : "top left" }}
                    className={`absolute ${isEn ? "right-0" : "left-0"} top-full mt-2 w-56 overflow-hidden rounded-2xl border shadow-2xl z-50 backdrop-blur-xl ${
                      isDark
                        ? "bg-[#0f1011]/95 border-[#23252a] text-neutral-100"
                        : "bg-white/95 border-slate-200 text-slate-900"
                    }`}
                  >
                    <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5 fgom-lang-scroll">
                      {WORLD_LANGUAGES.map((lang, idx) => {
                        const active = lang.code === currentLangDef.code;
                        return (
                          <motion.button
                            key={lang.code}
                            type="button"
                            role="option"
                            aria-selected={active}
                            data-no-translate="true"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.14), ease: "easeOut" }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => handlePickWorldLang(lang.code)}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                              active
                                ? isDark
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-emerald-50 text-emerald-700"
                                : isDark
                                ? "text-neutral-300 hover:bg-neutral-800/80 hover:text-white"
                                : "text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="font-mono text-[10px] opacity-60 w-5 text-center">{lang.short}</span>
                              <span>{lang.nativeName}</span>
                            </span>
                            {active && (
                              <motion.span
                                initial={{ scale: 0.5, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ type: "spring", stiffness: 500, damping: 24 }}
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              </motion.span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <main>

      {/* 2. 3D INTERACTIVE HERO SECTION */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Text Side */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-start">
            <h1 className={`text-3xl sm:text-5xl lg:text-[52px] font-black leading-[1.38] tracking-tight ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
              {isEn ? (
                <>
                  The Future of AI &amp; Engineering{" "}
                  <span className={isDark ? "text-white" : "text-[#1D1D1F]"}>in One Workspace</span>
                </>
              ) : (
                <>
                  مستقبل الذكاء الاصطناعي والبرمجة{" "}
                  <span className={isDark ? "text-white" : "text-[#1D1D1F]"}>في مكان واحد</span>
                  <span className={`block mt-4 text-2xl sm:text-4xl font-extrabold leading-[1.35] ${isDark ? "text-neutral-300" : "text-[#2D2D30]"}`}>
                    منصة FGOM21 AI
                  </span>
                </>
              )}
            </h1>

            <p className={`text-sm sm:text-base lg:text-lg max-w-2xl mx-auto lg:mx-0 leading-relaxed font-medium ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
              {isEn
                ? "A complete AI workspace uniting FGOM21 App Builder Studio, Interactive UI/UX Studio, Researcher Studio, instant 12-language translation, Live Voice & Screen Vision, multi-provider BYOK API sync, 3D GitHub Explorer, VS Code & Security Audit (note: n8n automation is temporarily paused) — all in one place."
                : "منصة ذكاء اصطناعي شاملة تجمع استوديو باني التطبيقات التفاعلي، استوديو تصميم UI / UX، الباحث الذكي بالصور والفيديو، الترجمة الفورية لـ 12 لغة عالمية، البث المباشر بالصوت والشاشة، ربط مزودي ومفاتيح API الخاصة بك، مستعرض GitHub ثلاثي الأبعاد، استوديو VS Code وفحص الأمان المتقدم (أتمتة n8n متوقفة مؤقتاً) — كلها في مكان واحد وبضغطة زر."}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-2">
              <button
                type="button"
                onClick={onEnterPlatform}
                className={`px-7 py-3.5 rounded-2xl font-extrabold text-sm sm:text-base flex items-center gap-2.5 shadow-lg cursor-pointer transition-all active:scale-[0.98] ${
                  isDark
                    ? "bg-white hover:bg-neutral-200 text-[#07090D] shadow-white/10"
                    : "bg-[#1D1D1F] hover:bg-[#333336] text-white shadow-black/15"
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? "Start Free — No Sign Up" : "ابدأ الآن مجاناً بدون تسجيل"}</span>
              </button>

              <a
                href="#analytics"
                onClick={(e) => scrollToSection(e, "analytics")}
                className={`px-6 py-3.5 rounded-2xl border font-bold text-sm sm:text-base flex items-center gap-2 shadow-sm transition-colors ${
                  isDark
                    ? "bg-neutral-900/90 hover:bg-neutral-800 border-neutral-800 text-white"
                    : "bg-white hover:bg-slate-50 border-slate-200 text-[#1D1D1F]"
                }`}
              >
                <BarChart3 className={`w-4 h-4 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
                <span>{isEn ? "Explore Benchmarks" : "شاهد التحليل والإحصائيات"}</span>
              </a>
            </div>

            <div className={`flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 pt-3 text-xs font-semibold ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
              <span className="flex items-center gap-1.5">
                <Lock className={`w-3.5 h-3.5 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
                {isEn ? "100% Local Privacy" : "خصوصية كاملة بدون تتبع"}
              </span>
              <span className="flex items-center gap-1.5">
                <Activity className={`w-3.5 h-3.5 ${isDark ? "text-cyan-400" : "text-cyan-600"}`} />
                {isEn ? "24/7 High-Availability Engine" : "استقرار وتشغيل مستمر 24/7"}
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className={`w-3.5 h-3.5 ${isDark ? "text-emerald-400" : "text-emerald-700"}`} />
                {isEn ? "Enterprise Security Audit" : "حماية وفحص أمان متقدم"}
              </span>
            </div>
          </div>

          {/* 3D Interactive Visual Side */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <NeuralSphere3D />
            </div>
          </div>
        </div>
      </section>

      {/* 3. ACHIEVEMENTS & LIVE METRICS STRIP */}
      <section id="achievements" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              value: "99.9%",
              label: isEn ? "Always-On Reliability" : "استقرار وتوفر مستمر",
              sub: isEn ? "Smart cloud infrastructure 24/7" : "بنية سحابية ذكية تعمل 24/7",
              color: isDark ? "text-white" : "text-[#1D1D1F]",
            },
            {
              value: isEn ? "4 Voices" : "4 أصوات",
              label: isEn ? "Live Audio + Screen" : "بث مباشر صوت وشاشة",
              sub: isEn ? "Kore • Puck • Charon • Aoede" : "تحدث وشاهد الشاشة لايف",
              color: isDark ? "text-white" : "text-[#1D1D1F]",
            },
            {
              value: "100%",
              label: isEn ? "Free & No Login" : "مجاني بدون تسجيل",
              sub: isEn ? "Instant browser access" : "دخول فوري وخصوصية تامة",
              color: isDark ? "text-white" : "text-[#1D1D1F]",
            },
            {
              value: isEn ? "12 Langs" : "12 لغة",
              label: isEn ? "Instant Global Translation" : "ترجمة فورية عالمية",
              sub: isEn ? "Parallel engine with 0ms cache" : "تبديل فوري وذكي لكل الواجهات",
              color: isDark ? "text-white" : "text-[#1D1D1F]",
            },
          ].map((stat, idx) => (
            <TiltCard
              key={idx}
              className={`rounded-2xl border p-5 text-center transition-shadow ${
                isDark
                  ? "bg-neutral-900/70 border-neutral-800 hover:border-emerald-500/50 shadow-lg shadow-black/20"
                  : "bg-white border-slate-200/90 hover:border-emerald-400 shadow-sm hover:shadow-xl hover:shadow-slate-900/5"
              }`}
            >
              <div className={`text-2xl sm:text-4xl font-black tracking-tight ${stat.color}`}>
                {stat.value}
              </div>
              <div className={`mt-1.5 text-xs sm:text-sm font-bold ${isDark ? "text-neutral-100" : "text-[#1D1D1F]"}`}>{stat.label}</div>
              <div className={`mt-1 text-[11px] font-medium ${isDark ? "text-neutral-400" : "text-[#475569]"}`}>{stat.sub}</div>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* 3.5 AI PROVIDERS & INTEGRATED MODELS — FULL-WIDTH MINIMALIST ENTERPRISE MARQUEE */}
      <section className="relative z-10 w-full py-10 sm:py-12">
        <div
          className={`w-full border-y py-10 sm:py-12 overflow-hidden transition-colors ${
            isDark
              ? "bg-white/[0.015] border-white/[0.06]"
              : "bg-slate-50/50 border-slate-200/80"
          }`}
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-9 flex flex-col items-center text-center gap-2.5">
            <span
              className={`text-[11px] font-bold px-3.5 py-1 rounded-full border ${
                isDark
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {isEn ? "12+ Integrated AI & Dev Engines" : "+12 محرك ونموذج مدمج"}
            </span>
            <h2 className={`text-lg sm:text-2xl font-black tracking-tight ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
              {isEn ? (
                "Seamless Integration with Leading AI Models & Developer Engines"
              ) : (
                <>
                  تكامل مباشر في منصة{" "}
                  <span dir="ltr" className="inline-block mx-1">FGOM21 AI</span>
                  {" "}مع أبرز النماذج ومحركات التطوير
                </>
              )}
            </h2>
            <p className={`text-xs sm:text-sm font-medium ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
              {isEn
                ? "Powered by world-class AI providers and modern engineering tools in one unified workspace"
                : "مدعومة بأقوى مزودي الذكاء الاصطناعي وأدوات البرمجة العالمية في مساحة عمل واحدة"}
            </p>
          </div>

          <div
            dir="ltr"
            className="marquee-wrapper relative z-10 overflow-hidden w-full"
            style={{
              WebkitMaskImage:
                "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
              maskImage:
                "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
            }}
          >
            <div className="animate-marquee flex items-center py-3">
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} className="flex items-center gap-14 sm:gap-20 shrink-0 pr-14 sm:pr-20">
                  {[
                    {
                      name: "Google Gemini",
                      color: "#4285F4",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
                        </svg>
                      ),
                    },
                    {
                      name: "OpenAI",
                      color: isDark ? "#FFFFFF" : "#111827",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07z" />
                        </svg>
                      ),
                    },
                    {
                      name: "Claude",
                      color: "#D97757",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M12 2l2.1 6.7L20.8 6l-4.5 5.4L22 14.5l-6.9.7L17 22l-5-4.9L7 22l1.9-6.8L2 14.5l5.7-3.1L3.2 6l6.7 2.7L12 2z" />
                        </svg>
                      ),
                    },
                    {
                      name: "DeepSeek",
                      color: "#4D6BFE",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M8 13c1.2 2 6.8 2 8 0M9.5 9.5h.01M14.5 9.5h.01" />
                        </svg>
                      ),
                    },
                    {
                      name: "Groq",
                      color: "#F55036",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
                        </svg>
                      ),
                    },
                    {
                      name: "Cloudflare AI",
                      color: "#F38020",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" />
                        </svg>
                      ),
                    },
                    {
                      name: "Mistral AI",
                      color: "#FF7000",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M3 4h4v4H3V4zm14 0h4v4h-4V4zM3 10h4v4H3v-4zm7 0h4v4h-4v-4zm7 0h4v4h-4v-4zM3 16h4v4H3v-4zm14 0h4v4h-4v-4z" />
                        </svg>
                      ),
                    },
                    {
                      name: "Qwen",
                      color: "#8B5CF6",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="16 18 22 12 16 6" />
                          <polyline points="8 6 2 12 8 18" />
                        </svg>
                      ),
                    },
                    {
                      name: "OpenRouter",
                      color: "#10B981",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="5" cy="12" r="2.5" />
                          <circle cx="19" cy="6" r="2.5" />
                          <circle cx="19" cy="18" r="2.5" />
                          <path d="M7.5 11.2 16.5 7M7.5 12.8 16.5 17" />
                        </svg>
                      ),
                    },
                    {
                      name: "Kimi",
                      color: "#06B6D4",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                      ),
                    },
                    {
                      name: isEn ? "n8n (Paused)" : "n8n (متوقف مؤقتاً)",
                      color: "#EA4B71",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="9" width="6" height="6" rx="1.5" />
                          <rect x="16" y="3" width="6" height="6" rx="1.5" />
                          <rect x="16" y="15" width="6" height="6" rx="1.5" />
                          <path d="M8 12h4m0 0V6h4m-4 6v6h4" />
                        </svg>
                      ),
                    },
                    {
                      name: "VS Code",
                      color: "#007ACC",
                      svg: (
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                          <path d="M17.5 2L7.7 11.2 3.8 8.3 2 9.4v5.2l1.8 1.1 3.9-2.9L17.5 22l4.5-2.1V4.1L17.5 2zm0 4.9v10.2L11.3 12l6.2-5.1z" />
                        </svg>
                      ),
                    },
                  ].map((provider) => (
                    <div
                      key={`${dupIdx}-${provider.name}`}
                      className="flex items-center gap-2.5 shrink-0 opacity-60 grayscale hover:opacity-100 hover:grayscale-0 transition-all duration-300 cursor-default select-none"
                    >
                      <span className="shrink-0" style={{ color: provider.color }}>
                        {provider.svg}
                      </span>
                      <span
                        className={`text-sm sm:text-[15px] font-bold tracking-tight whitespace-nowrap ${
                          isDark ? "text-neutral-200" : "text-[#1D1D1F]"
                        }`}
                      >
                        {provider.name}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. 3D BENTO GRID FEATURES */}
      <section id="features" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className={`text-xs font-extrabold uppercase tracking-widest ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
            {isEn ? "CORE CAPABILITIES" : "قدرات المنصة الشاملة"}
          </span>
          <h2 className={`mt-2 text-2xl sm:text-4xl font-black ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
            {isEn
              ? "Everything Developers & Analysts Need — Built In"
              : "كل ما يحتاجه المطور وصانع القرار في واجهة واحدة"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: LayoutGrid,
              accent: isDark ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/25" : "text-emerald-700 bg-emerald-50 border-emerald-200",
              title: isEn ? "FGOM21 App Builder Studio" : "استوديو باني التطبيقات التفاعلي",
              desc: isEn
                ? "Build full responsive websites and apps with AI in seconds — live Desktop, Tablet & Mobile previews, DESIGN.md systems, interactive templates, plugins, and clean code export."
                : "صمّم وابنِ مواقع وتطبيقات متكاملة بالذكاء الاصطناعي في ثوانٍ مع معاينة فورية للكمبيوتر والتابلت والجوال، أنظمة تصميم (DESIGN.md)، قوالب وإضافات جاهزة، وتصدير كود متجاوب لكل الأجهزة.",
            },
            {
              icon: Palette,
              accent: isDark ? "text-pink-400 bg-pink-500/10 border-pink-500/25" : "text-pink-700 bg-pink-50 border-pink-200",
              title: isEn ? "Interactive UI / UX Design Studio" : "استوديو تصميم UI / UX التفاعلي",
              desc: isEn
                ? "Drag-and-drop visual UI/UX builder with realistic mobile & tablet frames, live Design Tokens, AI UI generation, and instant HTML/CSS/React code export."
                : "بيئة تصميم واجهات احترافية بالسحب والإفلات مع إطار جوال وآيباد حقيقي، تحكم فوري بالألوان ورموز التصميم، توليد واجهات بالذكاء الاصطناعي وتصدير كود نظيف.",
            },
            {
              icon: Globe,
              accent: isDark ? "text-cyan-400 bg-cyan-500/10 border-cyan-500/25" : "text-cyan-700 bg-cyan-50 border-cyan-200",
              title: isEn ? "Ultra-Fast 12-Language Engine" : "الترجمة العالمية الفورية (12 لغة)",
              desc: isEn
                ? "Switch seamlessly across 12 world languages (Arabic, English, Japanese, German, French, Spanish, Chinese, Hindi & more) with parallel translation and 0ms instant cache."
                : "بدّل لغة المنصة بالكامل بين 12 لغة عالمية (العربية، الإنجليزية، اليابانية، الألمانية، الفرنسية، الإسبانية، الصينية وغيرها) بمحرك ترجمة متوازي فائق السرعة وتخزين ذكي فوري.",
            },
            {
              icon: KeyRound,
              accent: isDark ? "text-indigo-400 bg-indigo-500/10 border-indigo-500/25" : "text-indigo-700 bg-indigo-50 border-indigo-200",
              title: isEn ? "Multi-Provider AI & Custom API Keys" : "ربط مزودي الذكاء الاصطناعي والمفاتيح",
              desc: isEn
                ? "Connect Gemini, OpenAI, Anthropic, DeepSeek, OpenRouter, Mistral, or Groq — your configured key syncs automatically with both Chat and App Builder Studio."
                : "اربط مفتاحك الخاص من Gemini أو OpenAI أو Anthropic أو DeepSeek أو OpenRouter أو Mistral أو Groq مع مزامنة فورية وتلقائية بين المنصة الرئيسية واستوديو باني التطبيقات.",
            },
            {
              icon: Radio,
              accent: isDark ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/25" : "text-emerald-700 bg-emerald-50 border-emerald-200",
              title: isEn ? "Live Mode (Voice + Screen + Camera)" : "البث المباشر لايف (صوت + شاشة + كاميرا)",
              desc: isEn
                ? "Speak naturally with 4 curated studio voices while sharing your screen or camera live — all toggled from one clean bar inside chat."
                : "تحدّث بصوتك بطلاقة مع 4 أصوات احترافية مع تشغيل أو إطفاء مشاركة الشاشة والكاميرا من شريط واحد موحّد داخل الدردشة.",
            },
            {
              icon: Search,
              accent: isDark ? "text-teal-400 bg-teal-500/10 border-teal-500/25" : "text-teal-700 bg-teal-50 border-teal-200",
              title: isEn ? "Researcher Studio & Visual Search" : "استوديو الباحث الذكي والبحث البصري",
              desc: isEn
                ? "Deep analytical reports, comparison tables, visual Mermaid roadmaps, high-res images, playable YouTube videos, and verified references."
                : "تقارير تحليلية عميقة، جداول مقارنات، خرائط طريق بصرية، صور عالية الدقة، وفيديوهات يوتيوب توضيحية تعمل داخل الدردشة مع مصادر موثّقة.",
            },
            {
              icon: Box,
              accent: isDark ? "text-violet-400 bg-violet-500/10 border-violet-500/25" : "text-violet-700 bg-violet-50 border-violet-200",
              title: isEn ? "3D GitHub Explorer & VS Code Studio" : "مستعرض GitHub ثلاثي الأبعاد و VS Code",
              desc: isEn
                ? "Inspect any GitHub repository as an interactive 3D architecture graph and open the built-in VS Code workspace to explore and edit code instantly."
                : "استعرض أي مستودع GitHub كخريطة ثلاثية الأبعاد تفاعلية واضغط على أي ملف لعرض الكود، مع محرر VS Code مدمج ومهيأ للتطوير الفوري.",
            },
            {
              icon: ShieldCheck,
              accent: isDark ? "text-sky-400 bg-sky-500/10 border-sky-500/25" : "text-sky-700 bg-sky-50 border-sky-200",
              title: isEn ? "Advanced Security Audit & Code Scanner" : "مختبر فحص الأمان والشفرة البرمجية",
              desc: isEn
                ? "Real-time vulnerability scanning, secret leak detection, and security best-practice reports before you deploy your web or app project."
                : "فحص أمني متقدم لاكتشاف الثغرات البرمجية وتسرب المفاتيح قبل النشر مع توصيات وحلول جاهزة لحماية مشاريعك.",
            },
            {
              icon: PauseCircle,
              accent: isDark ? "text-amber-400 bg-amber-500/10 border-amber-500/25" : "text-amber-700 bg-amber-50 border-amber-200",
              badge: isEn ? "n8n Temporarily Paused" : "n8n متوقف مؤقتاً",
              badgeType: "paused" as const,
              title: isEn ? "n8n Automation & Instant Support" : "أتمتة n8n والدعم الفني الفوري",
              desc: isEn
                ? "The n8n cloud workflow automation module is temporarily paused for upgrades and maintenance. Meanwhile, our instant email ticketing & technical support remains active 24/7."
                : "خدمة أتمتة n8n السحابية متوقفة مؤقتاً حالياً لأعمال التطوير والصيانة، بينما يظل نظام تذاكر الدعم الفني الفوري وإيصالات البريد يعمل على مدار الساعة.",
            },
          ].map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <TiltCard
                key={idx}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition-shadow ${
                  isDark
                    ? "bg-neutral-900/70 border-neutral-800 hover:border-emerald-500/50 shadow-lg shadow-black/25"
                    : "bg-white border-slate-200/90 hover:border-emerald-400 shadow-sm hover:shadow-xl hover:shadow-slate-900/5"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${feat.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {feat.badge && (
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          feat.badgeType === "paused"
                            ? isDark
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                            : isDark
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {feat.badge}
                      </span>
                    )}
                  </div>
                  <h3 className={`text-base sm:text-lg font-bold mb-2 ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>{feat.title}</h3>
                  <p className={`text-xs sm:text-sm leading-relaxed font-medium ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>{feat.desc}</p>
                </div>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* 5. FULL ANALYTICS, BRAND-COLORED BENCHMARK WITH OFFICIAL LOGOS & ARCHITECTURE */}
      <section id="analytics" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className={`rounded-3xl border p-6 sm:p-10 shadow-sm overflow-hidden ${
          isDark ? "bg-neutral-900/60 border-neutral-800" : "bg-slate-50/80 border-slate-200/90"
        }`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Interactive Brand-Colored Benchmark Bars with Logos */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                <span className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
                  {isEn ? "FAIR PLATFORM BENCHMARK" : "مقارنة المنصات والأداء"}
                </span>
                <h2 className={`mt-1.5 text-2xl sm:text-3xl font-black leading-[1.4] ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
                  {isEn ? (
                    "How FGOM21 AI Compares Across Key Dimensions"
                  ) : (
                    <>
                      مقارنة متوازنة لأداء{" "}
                      <span dir="ltr" className="inline-block mx-1">FGOM21 AI</span>
                      {" "}مع أبرز المنصات
                    </>
                  )}
                </h2>
                <p className={`mt-2 text-xs sm:text-sm font-medium leading-relaxed ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
                  {isEn
                    ? "An objective comparison based on integrated developer & UI/UX tools, free accessibility, response speed, and native Arabic RTL experience."
                    : "مقارنة واقعية وعادلة بين أبرز منصات الذكاء الاصطناعي من حيث القيمة المجانية، سرعة الاستجابة، تجربة اللغة العربية، وتكامل أدوات التطوير والتصميم في مكان واحد."}
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "overall", ar: "التقييم الشامل", en: "Overall" },
                    { id: "speed", ar: "السرعة والاستجابة", en: "Speed" },
                    { id: "arabic", ar: "دعم العربية", en: "Arabic" },
                    { id: "dev", ar: "أدوات المطورين", en: "Dev Tools" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedMetric(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all border ${
                      selectedMetric === tab.id
                        ? isDark
                          ? "bg-white border-white text-[#07090D] shadow-sm"
                          : "bg-[#1D1D1F] border-[#1D1D1F] text-white shadow-sm"
                        : isDark
                        ? "bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700"
                        : "bg-white border-slate-200 text-[#374151] hover:border-slate-300"
                    }`}
                  >
                    {isEn ? tab.en : tab.ar}
                  </button>
                ))}
              </div>

              {/* Animated Per-Brand Colored Comparison Bars with Logos */}
              <div className="space-y-4 pt-2">
                {benchmarkData[selectedMetric].map((item) => (
                  <div key={item.id} className="space-y-2">
                    <div className="flex items-center justify-between text-xs sm:text-sm gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                        <BrandLogo id={item.id} isDark={isDark} />
                        <span className={`font-bold truncate ${isDark ? "text-neutral-100" : "text-[#1D1D1F]"}`}>{item.name}</span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${item.badgeClass}`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <span dir="ltr" className={`font-mono font-extrabold text-sm tabular-nums shrink-0 ${item.textColor}`}>
                        {item.score}%
                      </span>
                    </div>
                    <div className={`h-2.5 rounded-full overflow-hidden ${isDark ? "bg-neutral-800" : "bg-slate-200/80"}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${item.barClass}`}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
                <p className={`pt-2 text-[11px] font-medium ${isDark ? "text-neutral-500" : "text-[#475569]"}`}>
                  {isEn
                    ? "* Internal evaluation reflecting integrated workspace tools, free access, and Arabic RTL experience."
                    : "* تقييم داخلي مبني على شمولية الأدوات المدمجة، القيمة المجانية، وتجربة الاستخدام العربية."}
                </p>
              </div>
            </div>

            {/* Right: Full-Color High-Res 3D Analytics Artwork + Architecture Pipeline */}
            <div className="lg:col-span-6 space-y-4">
              <div className={`relative rounded-2xl overflow-hidden border bg-[#05070A] shadow-lg ${isDark ? "border-neutral-800" : "border-slate-200"}`}>
                <img
                  src="/ai-analytics-benchmark.jpg"
                  alt="FGOM21 AI 3D Analytics"
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/logo.png";
                  }}
                  className="w-full h-56 sm:h-64 object-cover block"
                />
              </div>

              {/* 4-Step Architecture Flow */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { icon: Sparkles, step: "01", title: isEn ? "Smart Analysis" : "تحليل الطلب بدقة" },
                  { icon: Search, step: "02", title: isEn ? "Visual Sources" : "بحث بصري ومصادر" },
                  { icon: Cpu, step: "03", title: isEn ? "Build & Design" : "تطوير وتصميم فوري" },
                  { icon: Layers, step: "04", title: isEn ? "Ready Output" : "نتائج جاهزة للعمل" },
                ].map((node) => {
                  const NIcon = node.icon;
                  return (
                    <div
                      key={node.step}
                      className={`rounded-xl border p-3 text-center shadow-xs ${
                        isDark ? "bg-neutral-900 border-neutral-800" : "bg-white border-slate-200/90"
                      }`}
                    >
                      <div className={`text-[10px] font-mono font-bold ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>{node.step}</div>
                      <NIcon className={`w-4 h-4 mx-auto my-1.5 ${isDark ? "text-neutral-200" : "text-[#1D1D1F]"}`} />
                      <div className={`text-[11px] font-bold ${isDark ? "text-neutral-200" : "text-[#1D1D1F]"}`}>{node.title}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. COMPARISON TABLE ("WHY FGOM21 AI?") */}
      <section id="compare" className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center mb-10">
          <h2 className={`text-2xl sm:text-3xl font-black ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
            {isEn ? (
              "Why Choose FGOM21 AI?"
            ) : (
              <>
                لماذا يختار المطورون{" "}
                <span dir="ltr" className="inline-block mx-1">FGOM21 AI</span>
                {"؟"}
              </>
            )}
          </h2>
        </div>

        <div className={`rounded-2xl border overflow-hidden shadow-sm ${
          isDark ? "border-neutral-800 bg-neutral-900/70" : "border-slate-200 bg-white"
        }`}>
          <div className={`grid grid-cols-3 border-b px-5 py-3.5 text-xs sm:text-sm font-bold ${
            isDark ? "bg-neutral-900 border-neutral-800" : "bg-slate-50 border-slate-200"
          }`}>
            <div className={isDark ? "text-neutral-300" : "text-[#374151]"}>{isEn ? "Feature" : "الميزة"}</div>
            <div className={`text-center ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>FGOM21 AI</div>
            <div className={`text-center ${isDark ? "text-neutral-400" : "text-[#475569]"}`}>{isEn ? "Traditional Platforms" : "المنصات التقليدية"}</div>
          </div>
          {[
            {
              label: isEn ? "Instant Use Without Login or Subscription" : "استخدام فوري مجاني بدون تسجيل دخول",
              us: true,
              them: "no" as const,
            },
            {
              label: isEn ? "Free Live Voice + Screen & Camera in Browser" : "بث صوتي مباشر + مشاركة شاشة وكاميرا مجاناً",
              us: true,
              them: "paid" as const,
            },
            {
              label: isEn ? "Auto Images & Playable YouTube Videos per Search" : "صور وفيديوهات يوتيوب تعمل تلقائياً مع كل بحث",
              us: true,
              them: "no" as const,
            },
            {
              label: isEn ? "Interactive App Builder Studio (Mobile, Tablet & Desktop Preview)" : "استوديو باني التطبيقات التفاعلي (معاينة جوال وتابلت وكمبيوتر)",
              us: true,
              them: "no" as const,
            },
            {
              label: isEn ? "Built-in VS Code, 3D GitHub & Security Audit (n8n Paused)" : "بيئة VS Code ومستعرض GitHub 3D وفحص الأمان (n8n متوقف مؤقتاً)",
              us: true,
              them: "no" as const,
            },
            {
              label: isEn ? "Zero-Database Local Privacy & BYOK API Keys" : "خصوصية محلية كاملة وربط آمن لمفاتيح API الخاصة بك",
              us: true,
              them: "no" as const,
            },
            {
              label: isEn ? "Instant 12-Language World Interface (Native Arabic RTL)" : "واجهة عربية أصيلة 100% + ترجمة فورية لـ 12 لغة عالمية",
              us: true,
              them: "partial" as const,
            },
          ].map((row, idx) => (
            <div
              key={idx}
              className={`grid grid-cols-3 items-center px-5 py-3.5 text-xs sm:text-sm border-b last:border-b-0 ${
                isDark ? "border-neutral-800/80 hover:bg-neutral-800/40" : "border-slate-100 hover:bg-slate-50/70"
              }`}
            >
              <div className={`font-semibold ${isDark ? "text-neutral-200" : "text-[#1D1D1F]"}`}>{row.label}</div>
              <div className="flex justify-center">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  isDark ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-100 text-emerald-700"
                }`}>
                  <Check className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="flex justify-center">
                {row.them === "paid" ? (
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isDark ? "bg-amber-500/10 text-amber-300 border-amber-500/25" : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {isEn ? "Paid Plan" : "باشتراك مدفوع"}
                  </span>
                ) : row.them === "partial" ? (
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isDark ? "bg-neutral-800 text-neutral-300 border-neutral-700" : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}>
                    {isEn ? "Partial" : "دعم جزئي"}
                  </span>
                ) : (
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    isDark ? "bg-red-500/15 text-red-400" : "bg-red-50 text-red-500"
                  }`}>
                    <X className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      </main>

      {/* 7. CLEAN ENTERPRISE MULTI-COLUMN FOOTER */}
      <footer className={`relative z-10 border-t mt-10 ${isDark ? "border-neutral-800/80 bg-[#0A0C10]" : "border-slate-200 bg-slate-50/70"}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b ${isDark ? "border-neutral-800/80" : "border-slate-200/80"}`}>
            {/* 1. Brand & Freelance License */}
            <div className="sm:col-span-2 lg:col-span-4 space-y-3.5">
              <div className="flex items-center">
                <span className={`font-black text-lg sm:text-xl tracking-tight ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
                  FGOM21 AI
                </span>
              </div>
              <p className={`text-xs sm:text-sm max-w-sm leading-relaxed font-medium ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
                {isEn
                  ? "A unified AI workspace engineered for speed, analytical clarity, and modern software creation — open, effortless, and built for everyone."
                  : "مساحة ذكاء اصطناعي عربية وعالمية صُمّمت لتمنحك سرعة الإنجاز، دقة التحليل، وقوة أدوات التطوير في تجربة واحدة سلسة ومفتوحة للجميع."}
              </p>
              <div className="pt-1 flex items-center">
                <a
                  href="https://freelance.sa"
                  target="_blank"
                  rel="noreferrer"
                  title={isEn ? "Saudi Freelance Platform" : "منصة العمل الحر"}
                  className="inline-flex items-center opacity-95 hover:opacity-100 transition-opacity"
                >
                  <img
                    src={isDark ? "/freelance-logo-dark.png" : "/freelance-logo.png"}
                    alt={isEn ? "Saudi Freelance License" : "وثيقة العمل الحر"}
                    width={160}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="h-11 sm:h-12 w-auto object-contain select-none"
                  />
                </a>
              </div>
            </div>

            {/* 2. Platform Guides */}
            <div className="lg:col-span-3 space-y-3.5">
              <div className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
                {isEn ? "Platform Guides" : "دليل المنصة والمميزات"}
              </div>
              <ul className={`space-y-2.5 text-xs font-semibold ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
                <li>
                  <a href="/pages/live-ai.html" className={`transition-colors ${isDark ? "hover:text-emerald-400" : "hover:text-emerald-700"}`}>
                    {isEn ? "Live Voice & Visual Search" : "الدردشة والبث المباشر لايف"}
                  </a>
                </li>
                <li>
                  <a href="/pages/dev-studio.html" className={`transition-colors ${isDark ? "hover:text-emerald-400" : "hover:text-emerald-700"}`}>
                    {isEn ? "VS Code, GitHub 3D & n8n (Paused)" : "بيئة المطورين (VS Code • GitHub 3D • n8n متوقف مؤقتاً)"}
                  </a>
                </li>
                <li>
                  <a href="/pages/ui-ux-studio.html" className={`transition-colors ${isDark ? "hover:text-emerald-400" : "hover:text-emerald-700"}`}>
                    {isEn ? "Interactive UI / UX Studio" : "استوديو تصميم UI / UX"}
                  </a>
                </li>
              </ul>
            </div>

            {/* 3. Info & Security */}
            <div className="lg:col-span-2 space-y-3.5">
              <div className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
                {isEn ? "Info & Security" : "المعلومات والأمان"}
              </div>
              <ul className={`space-y-2.5 text-xs font-semibold ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
                <li>
                  <a href="/pages/privacy-security.html" className={`transition-colors ${isDark ? "hover:text-emerald-400" : "hover:text-emerald-700"}`}>
                    {isEn ? "Privacy & Security" : "سياسة الخصوصية والأمان"}
                  </a>
                </li>
                <li>
                  <a href="/pages/about.html" className={`transition-colors ${isDark ? "hover:text-emerald-400" : "hover:text-emerald-700"}`}>
                    {isEn ? "About & Founder" : "عن المنصة والمؤسس"}
                  </a>
                </li>
              </ul>
            </div>

            {/* 4. Social Media & Community */}
            <div className="lg:col-span-3 space-y-3.5">
              <div className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? "text-white" : "text-[#1D1D1F]"}`}>
                {isEn ? "Social Media" : "التواصل الاجتماعي"}
              </div>
              <ul className={`space-y-2.5 text-xs font-semibold ${isDark ? "text-neutral-400" : "text-[#4B5563]"}`}>
                <li>
                  <a
                    href="https://x.com/FGOM2030"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2.5 transition-colors ${isDark ? "hover:text-white" : "hover:text-[#1D1D1F]"}`}
                  >
                    <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                      isDark ? "bg-neutral-900 border-neutral-800 text-neutral-200" : "bg-white border-slate-200 text-[#1D1D1F]"
                    }`}>
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </span>
                    <span dir="ltr" className="font-mono text-[12px]">X / @FGOM2030</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.threads.com/@he.lp6609"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2.5 transition-colors ${isDark ? "hover:text-white" : "hover:text-[#1D1D1F]"}`}
                  >
                    <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                      isDark ? "bg-neutral-900 border-neutral-800 text-neutral-200" : "bg-white border-slate-200 text-[#1D1D1F]"
                    }`}>
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                        <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z" />
                      </svg>
                    </span>
                    <span dir="ltr" className="font-mono text-[12px]">Threads / @he.lp6609</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/FGOM21/FGOM-21_AI"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2.5 transition-colors ${isDark ? "hover:text-white" : "hover:text-[#1D1D1F]"}`}
                  >
                    <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                      isDark ? "bg-neutral-900 border-neutral-800 text-neutral-200" : "bg-white border-slate-200 text-[#1D1D1F]"
                    }`}>
                      <Github className="w-3.5 h-3.5" />
                    </span>
                    <span dir="ltr" className="font-mono text-[12px]">GitHub / FGOM21</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className={`pt-6 flex items-center justify-center sm:justify-between flex-wrap gap-3 text-[11px] font-semibold ${isDark ? "text-neutral-500" : "text-[#475569]"}`}>
            <div>© 2026 FGOM21 AI — {isEn ? "All rights reserved." : "جميع الحقوق محفوظة."}</div>
            <div dir="ltr" className="font-mono text-[11px] opacity-80">FGOM21 AI • v2.1</div>
          </div>
        </div>
      </footer>
    </div>
  );
};
