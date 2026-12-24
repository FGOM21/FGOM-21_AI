import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  BookOpen,
  CheckSquare,
  CloudUpload,
  Database,
  Layers,
  Network,
  Repeat,
  ShieldAlert,
  Sparkles,
  Zap,
  Palette,
} from "lucide-react";

interface PromptSuggestionsProps {
  onSelectPrompt: (prompt: string) => void;
  onOpenDeploymentPath: (path: "hosting" | "database") => void;
  onOpenFlowMap: () => void;
  onOpenUiUx?: () => void;
  language?: "ar" | "en";
}

// Rich Full-Canvas Interactive 60fps Monochrome Neural Constellation (Hoisted & Memoized — ZERO Reset on Typing!)
const AmbientMotionField: React.FC = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 680;

    const resize = () => {
      const nextW = canvas.clientWidth || 1280;
      const nextH = canvas.clientHeight || 680;
      if (nextW === width && nextH === height && canvas.width > 0) return;
      width = nextW;
      height = nextH;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.addEventListener("resize", resize);

    const mouse = { x: -9999, y: -9999, active: false };
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);

    // Richer, ultra-smooth constellation density (160 desktop / 60 mobile) with fast squared-distance math
    const isMobileScreen = width < 640;
    const count = isMobileScreen ? 60 : 160;
    const maxLinkDist = isMobileScreen ? 108 : 148;
    const maxLinkDistSq = maxLinkDist * maxLinkDist;
    const mouseDist = 185;
    const mouseDistSq = mouseDist * mouseDist;

    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.38 - 0.06,
      r: 1.05 + (i % 4) * 0.45,
      phase: i * 0.55,
      bright: i % 5 === 0,
    }));

    let t = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      t += 0.018;
      const isLight = document.documentElement.classList.contains("theme-light");
      const baseLineAlpha = isLight ? 0.14 : isMobileScreen ? 0.16 : 0.23;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxLinkDistSq) {
            const dist = Math.sqrt(distSq);
            const lineAlpha = (1 - dist / maxLinkDist) * baseLineAlpha;
            ctx.strokeStyle = isLight
              ? `rgba(15, 23, 42, ${lineAlpha.toFixed(3)})`
              : `rgba(226, 232, 240, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        if (mouse.active) {
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const mdSq = mdx * mdx + mdy * mdy;
          if (mdSq < mouseDistSq) {
            const md = Math.sqrt(mdSq);
            const mAlpha = (1 - md / mouseDist) * (isLight ? 0.24 : 0.34);
            ctx.strokeStyle = isLight
              ? `rgba(15, 23, 42, ${mAlpha.toFixed(3)})`
              : `rgba(255, 255, 255, ${mAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      // Draw luminous crisp nodes (GPU-friendly without per-node shadowBlur)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pulse = 0.42 + 0.38 * Math.sin(t * 1.5 + p.phase);
        const alpha = p.bright ? Math.min(0.92, pulse + 0.22) : pulse;

        if (p.bright && !isLight) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.16).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isLight
          ? `rgba(15, 23, 42, ${(alpha * 0.55).toFixed(2)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
        willChange: "transform",
      }}
      className="pointer-events-none absolute inset-0 w-full h-full select-none"
    />
  );
});

// Compact 60fps Rotating 3D Neural Lattice Sphere + Dual Orbital Rings (Hoisted & Memoized)
const RotatingSphere3D: React.FC = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let rotY = 0;
    let t = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 180;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const numPoints = 64;
    const points: Array<{ x: number; y: number; z: number; accent: boolean }> = [];
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = phi * i;
      points.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, accent: i % 3 === 0 });
    }

    const render = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const outerR = 64;
      const innerR = 42;
      rotY += 0.008;
      t += 0.025;

      const halo = ctx.createRadialGradient(cx, cy, innerR * 0.4, cx, cy, outerR * 1.25);
      halo.addColorStop(0, "rgba(16, 185, 129, 0.24)");
      halo.addColorStop(0.6, "rgba(6, 182, 212, 0.08)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 1.25, 0, Math.PI * 2);
      ctx.fill();

      const sphereGrad = ctx.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, innerR);
      sphereGrad.addColorStop(0, "#6EE7B7");
      sphereGrad.addColorStop(0.32, "#10B981");
      sphereGrad.addColorStop(0.75, "#082F49");
      sphereGrad.addColorStop(1, "#050A14");
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      const rings = [
        { rx: 74, ry: 22, tilt: 0.46 + Math.sin(t * 0.3) * 0.08, ang: t * 0.9, col: "rgba(52, 211, 153, 0.55)", dot: "#34D399" },
        { rx: 70, ry: 24, tilt: -0.58 + Math.cos(t * 0.3) * 0.08, ang: -t * 0.8 + 2.1, col: "rgba(34, 211, 238, 0.55)", dot: "#22D3EE" },
      ];
      for (const ring of rings) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.strokeStyle = ring.col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        const px = Math.cos(ring.ang) * ring.rx;
        const py = Math.sin(ring.ang) * ring.ry;
        ctx.fillStyle = ring.dot;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(0.32);
      const sinX = Math.sin(0.32);

      const projected = points.map((p) => {
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.z * cosY + p.x * sinY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + p.y * sinX;
        const scale = 280 / (280 - z2 * outerR);
        return { sx: cx + x1 * outerR * scale, sy: cy + y2 * outerR * scale, z: z2, scale, accent: p.accent };
      });

      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const dSq = dx * dx + dy * dy;
          if (dSq < 676) {
            const d = Math.sqrt(dSq);
            const alpha = (1 - d / 26) * 0.25 * Math.max(0.2, (a.z + b.z) * 0.5 + 0.7);
            ctx.strokeStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      for (const p of projected) {
        const alpha = Math.max(0.2, Math.min(0.95, (p.z + 1.1) * 0.55));
        ctx.fillStyle = p.accent
          ? `rgba(34, 211, 238, ${alpha.toFixed(2)})`
          : `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(1.2, 2.2 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="w-32 h-32 sm:w-40 sm:h-40 shrink-0 select-none pointer-events-none"
    />
  );
});

const TiltSuggestionCard: React.FC<{
  children: React.ReactNode;
  onClick: () => void;
  ariaLabel: string;
  className: string;
  index: number;
}> = ({ children, onClick, ariaLabel, className, index }) => {
  const [tilt, setTilt] = useState("perspective(800px) rotateX(0deg) rotateY(0deg)");

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt(
      `perspective(800px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-4px)`
    );
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt("perspective(800px) rotateX(0deg) rotateY(0deg)")}
      style={{
        transform: tilt,
        transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, box-shadow 200ms ease",
        animationDelay: `${index * 45}ms`,
      }}
      className={className}
    >
      {children}
    </button>
  );
};

export const PromptSuggestions: React.FC<PromptSuggestionsProps> = ({
  onSelectPrompt,
  onOpenDeploymentPath,
  onOpenFlowMap,
  onOpenUiUx,
  language = "ar",
}) => {
  const isEn = language === "en";
  const suggestions = isEn
    ? [
        {
          icon: <Palette className="w-4 h-4 text-emerald-400" />,
          accent: "hover:border-emerald-500/40 hover:shadow-emerald-950/20",
          iconBackground: "bg-emerald-500/10 group-hover:bg-emerald-500/15",
          title: "Visual UI/UX Design Studio",
          mobileTitle: "UI / UX Studio",
          desc: "Drag-and-drop UI/UX design workspace with Design Tokens, responsive artboards, and AI layout generation.",
          uiUx: true,
        },
        {
          icon: <Zap className="w-4 h-4 text-amber-400" />,
          accent: "hover:border-amber-500/40 hover:shadow-amber-950/20",
          iconBackground: "bg-amber-500/10 group-hover:bg-amber-500/15",
          title: "Code Review & Performance",
          mobileTitle: "Code Review",
          desc: "Analyze code quality, reduce memory overhead, and optimize Big-O time complexity.",
          prompt: "Please review this code and suggest performance optimizations for speed and memory (Big-O), with clear engineering explanations:",
        },
        {
          icon: <ShieldAlert className="w-4 h-4 text-red-400" />,
          accent: "hover:border-red-500/40 hover:shadow-red-950/20",
          iconBackground: "bg-red-500/10 group-hover:bg-red-500/15",
          title: "Security Audit & Vulnerability Scan",
          mobileTitle: "Security Audit",
          desc: "Inspect code for OWASP Top 10, SQL Injection, XSS, and input validation flaws.",
          prompt: "Perform a comprehensive OWASP security audit on the attached code, identify vulnerabilities, and provide a hardened fix:",
        },
        {
          icon: <Layers className="w-4 h-4 text-emerald-400" />,
          accent: "hover:border-emerald-500/40 hover:shadow-emerald-950/20",
          iconBackground: "bg-emerald-500/10 group-hover:bg-emerald-500/15",
          title: "System Architecture & Design",
          mobileTitle: "Architecture",
          desc: "Design scalable application layers following Clean Architecture and SOLID principles.",
          prompt: "Help me design a production-grade software architecture following SOLID and Clean Code principles, including folder structure and layers:",
        },
        {
          icon: <CheckSquare className="w-4 h-4 text-blue-400" />,
          accent: "hover:border-blue-500/40 hover:shadow-blue-950/20",
          iconBackground: "bg-blue-500/10 group-hover:bg-blue-500/15",
          title: "Write Unit Tests",
          mobileTitle: "Unit Tests",
          desc: "Generate comprehensive test suites covering edge cases and error handling.",
          prompt: "Write a complete unit test suite for this code covering all edge cases and error handling:",
        },
        {
          icon: <BookOpen className="w-4 h-4 text-purple-400" />,
          accent: "hover:border-purple-500/40 hover:shadow-purple-950/20",
          iconBackground: "bg-purple-500/10 group-hover:bg-purple-500/15",
          title: "Deep Concept Explanation",
          mobileTitle: "Explain Code",
          desc: "Break down complex algorithms or architectures step by step with practical examples.",
          prompt: "Explain step by step how this algorithm works, breaking down each function and variable with clear real-world examples:",
        },
        {
          icon: <Repeat className="w-4 h-4 text-cyan-400" />,
          accent: "hover:border-cyan-500/40 hover:shadow-cyan-950/20",
          iconBackground: "bg-cyan-500/10 group-hover:bg-cyan-500/15",
          title: "Translate Code Between Languages",
          mobileTitle: "Code Convert",
          desc: "Port code to another programming language while preserving idiomatic best practices.",
          prompt: "Convert this code into a modern target language following idiomatic best practices and clean structure:",
        },
        {
          icon: <CloudUpload className="w-4 h-4 text-violet-400" />,
          accent: "hover:border-violet-500/40 hover:shadow-violet-950/20",
          iconBackground: "bg-violet-500/10 group-hover:bg-violet-500/15",
          title: "Deploy & Host Projects",
          mobileTitle: "Deploy & Host",
          desc: "Connect GitHub repositories and cloud hosting accounts to manage deployments in one place.",
          path: "hosting" as const,
        },
        {
          icon: <Database className="w-4 h-4 text-teal-400" />,
          accent: "hover:border-teal-500/40 hover:shadow-teal-950/20",
          iconBackground: "bg-teal-500/10 group-hover:bg-teal-500/15",
          title: "Create & Connect Databases",
          mobileTitle: "Databases",
          desc: "Configure database connections with Supabase, Neon, PlanetScale, and Turso.",
          path: "database" as const,
        },
        {
          icon: <Network className="w-4 h-4 text-indigo-400" />,
          accent: "hover:border-indigo-500/40 hover:shadow-indigo-950/20",
          iconBackground: "bg-indigo-500/10 group-hover:bg-indigo-500/15",
          title: "Interactive Site Flow Map",
          mobileTitle: "Site Flow Map",
          desc: "Turn your website idea into an interactive visual diagram showing user journeys and system flow.",
          flowMap: true,
        },
      ]
    : [
    {
      icon: <Palette className="w-4 h-4 text-emerald-400" />,
      accent: "hover:border-emerald-500/40 hover:shadow-emerald-950/20",
      iconBackground: "bg-emerald-500/10 group-hover:bg-emerald-500/15",
      title: "استوديو تصميم UI / UX الاحترافي",
      mobileTitle: "استوديو UI / UX",
      desc: "مساحة تصميم واجهات بالسحب والإفلات مع نظام ألوان وتوليد واجهات بالذكاء الاصطناعي وتصدير كود فوري.",
      uiUx: true,
    },
    {
      icon: <Zap className="w-4 h-4 text-amber-400" />,
      accent: "hover:border-amber-500/40 hover:shadow-amber-950/20",
      iconBackground: "bg-amber-500/10 group-hover:bg-amber-500/15",
      title: "مراجعة كود وتحسين الأداء",
      mobileTitle: "مراجعة كود والأداء",
      desc: "تحليل كود معين، تقليل استهلاك الذاكرة، وتسريع المعالجة الزمنية Big-O.",
      prompt: "أريدك أن تراجع هذا الكود البرمجي وتقترح تحسينات لأدائه من حيث السرعة واستهلاك الذاكرة (Big-O)، مع شرح الأسباب باللغة العربية:",
    },
    {
      icon: <ShieldAlert className="w-4 h-4 text-red-400" />,
      accent: "hover:border-red-500/40 hover:shadow-red-950/20",
      iconBackground: "bg-red-500/10 group-hover:bg-red-500/15",
      title: "تدقيق أمني وفحص الثغرات",
      mobileTitle: "تدقيق أمني وفحص",
      desc: "فحص أمان الشيفرة بحثاً عن ثغرات OWASP و SQL Injection والتحقق من المدخلات.",
      prompt: "قم بإجراء فحص وتدقيق أمني (Security Audit) شامل للكود المرفق، واكتشف أي ثغرات محتملة مع تقديم الحل البرمجي الآمن لتفاديها:",
    },
    {
      icon: <Layers className="w-4 h-4 text-emerald-400" />,
      accent: "hover:border-emerald-500/40 hover:shadow-emerald-950/20",
      iconBackground: "bg-emerald-500/10 group-hover:bg-emerald-500/15",
      title: "معمارية المشروع وهيكلة النظام",
      mobileTitle: "معمارية المشروع",
      desc: "تصميم طبقات التطبيق وفق مبادئ Clean Architecture و SOLID.",
      prompt: "ساعدني في تصميم معمارية برمجية احترافية لتطبيق (Architecture Design) تتبع مبادئ SOLID و Clean Code مع تحديد هيكل المجلدات والطبقات:",
    },
    {
      icon: <CheckSquare className="w-4 h-4 text-blue-400" />,
      accent: "hover:border-blue-500/40 hover:shadow-blue-950/20",
      iconBackground: "bg-blue-500/10 group-hover:bg-blue-500/15",
      title: "كتابة اختبارات Unit Tests",
      mobileTitle: "اختبارات Unit Tests",
      desc: "توليد حالات اختبار شاملة تغطي الحالات الحدية (Edge Cases) باستخدام إطار الاختبار المناسب.",
      prompt: "اكتب مجموعة متكاملة من اختبارات الوحدة (Unit Tests) لهذا الكود مع تغطية كافة الحالات الحدية (Edge Cases) والتعامل مع الأخطاء:",
    },
    {
      icon: <BookOpen className="w-4 h-4 text-purple-400" />,
      accent: "hover:border-purple-500/40 hover:shadow-purple-950/20",
      iconBackground: "bg-purple-500/10 group-hover:bg-purple-500/15",
      title: "شرح تفصيلي للمفاهيم البرمجية",
      mobileTitle: "شرح مفاهيم برمجية",
      desc: "تبسيط كود معقد أو خوارزمية صعبة خطوة بخطوة مع أمثلة ورسوم بيانية.",
      prompt: "اشرح لي خطوة بخطوة كيف تعمل هذه الخوارزمية مع تفكيك كل دالة ومتغير بلغة عربية مبسطة وأمثلة واقعية:",
    },
    {
      icon: <Repeat className="w-4 h-4 text-cyan-400" />,
      accent: "hover:border-cyan-500/40 hover:shadow-cyan-950/20",
      iconBackground: "bg-cyan-500/10 group-hover:bg-cyan-500/15",
      title: "تحويل الكود إلى لغة أخرى",
      mobileTitle: "تحويل لغة الكود",
      desc: "إعادة كتابة الكود من لغة إلى لغة مع الحفاظ على الأداء والأسلوب المعياري.",
      prompt: "قم بتحويل هذا الكود البرمجي إلى لغة برمجية حديثة مع مراعاة أفضل ممارسات تلك اللغة (Idiomatic Code):",
    },
    {
      icon: <CloudUpload className="w-4 h-4 text-violet-400" />,
      accent: "hover:border-violet-500/40 hover:shadow-violet-950/20",
      iconBackground: "bg-violet-500/10 group-hover:bg-violet-500/15",
      title: "نشر واستضافة المشاريع",
      mobileTitle: "نشر واستضافة",
      desc: "أضف مشاريع GitHub متعددة، واربط حسابات الاستضافة لإدارة تجهيز النشر من مكان واحد.",
      path: "hosting" as const,
    },
    {
      icon: <Database className="w-4 h-4 text-teal-400" />,
      accent: "hover:border-teal-500/40 hover:shadow-teal-950/20",
      iconBackground: "bg-teal-500/10 group-hover:bg-teal-500/15",
      title: "إنشاء وربط قواعد البيانات",
      mobileTitle: "قواعد البيانات",
      desc: "جهّز مسار ربط قواعد مشروعك بخدمات مثل Supabase وNeon وPlanetScale وTurso.",
      path: "database" as const,
    },
    {
      icon: <Network className="w-4 h-4 text-indigo-400" />,
      accent: "hover:border-indigo-500/40 hover:shadow-indigo-950/20",
      iconBackground: "bg-indigo-500/10 group-hover:bg-indigo-500/15",
      title: "خريطة تفاعلية لكيفية عمل الموقع",
      mobileTitle: "خريطة عمل الموقع",
      desc: "اكتب فكرة موقعك وحوّلها إلى مخطط تفاعلي يشرح رحلة المستخدم وتدفق النظام من البداية إلى النهاية.",
      flowMap: true,
    },
  ];

  return (
    <section
      className="relative flex min-h-[72vh] sm:min-h-[78vh] w-full flex-col items-center justify-center px-4 py-8 sm:py-12 animate-in fade-in duration-500 overflow-hidden"
      dir={isEn ? "ltr" : "rtl"}
      aria-labelledby="welcome-heading"
    >
      {/* Subtle Monochrome Animated Constellation Field (Zero Green, Zero Circle) */}
      <AmbientMotionField />

      {/* Centered Minimal Executive Greeting + Rotating 3D Neural Lattice Sphere */}
      <div className="relative z-10 flex flex-col items-center text-center space-y-2.5 sm:space-y-3">
        <div className="animate-in zoom-in-90 fade-in duration-500 -mb-2">
          <RotatingSphere3D />
        </div>

        <h2
          id="welcome-heading"
          className="text-2xl sm:text-4xl md:text-[44px] font-bold tracking-tight text-white leading-tight animate-in fade-in slide-in-from-bottom-2 duration-500"
        >
          {isEn ? "Welcome to FGOM21 AI" : "مرحباً بك في FGOM21 AI"}
        </h2>

        <p className="text-base sm:text-xl md:text-2xl font-medium text-neutral-400 animate-in fade-in slide-in-from-bottom-2 duration-700">
          {isEn ? "How can I help you today?" : "كيف أقدر أساعدك اليوم؟"}
        </p>
      </div>

      {/* Sleek Named Workflow Pills (Clean 2-Col Grid on Mobile, Centered Wrap on Desktop) */}
      <div className="relative z-10 mt-6 sm:mt-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-2.5 w-full max-w-md sm:max-w-3xl">
        {suggestions.map((item, idx) => (
          <TiltSuggestionCard
            key={item.title}
            index={idx}
            ariaLabel={item.title}
            onClick={() => {
              if ("uiUx" in item && onOpenUiUx) {
                onOpenUiUx();
              } else if ("flowMap" in item) {
                onOpenFlowMap();
              } else if ("path" in item) {
                onOpenDeploymentPath(item.path);
              } else if ("prompt" in item) {
                onSelectPrompt(item.prompt);
              }
            }}
            className="group w-full sm:w-auto inline-flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 rounded-full border border-neutral-800/90 bg-neutral-900/80 hover:bg-neutral-800/95 backdrop-blur-md px-2.5 py-2 sm:px-4 sm:py-2.5 text-[11px] sm:text-[13px] font-semibold text-neutral-200 hover:text-white shadow-md shadow-black/30 hover:border-neutral-600 cursor-pointer animate-in fade-in slide-in-from-bottom-2 duration-300"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.04] transition-transform duration-200 group-hover:scale-110 shrink-0">
              {item.icon}
            </span>
            <span className="truncate whitespace-nowrap">{item.mobileTitle}</span>
          </TiltSuggestionCard>
        ))}
      </div>
    </section>
  );
};
