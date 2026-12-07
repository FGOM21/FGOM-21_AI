import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  Download,
  Layers3,
  Loader2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Network,
  RefreshCw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { AppSettings } from "../types";
import { AI_PROVIDERS } from "../data/providers";

type FlowMode = "user-journey" | "system-flow" | "automation";
type NodeKind = "user" | "screen" | "service" | "decision" | "data" | "external" | "result";

interface FlowNode {
  id: string;
  title: string;
  description: string;
  actor: string;
  kind: NodeKind;
  stage: number;
  nextIds: string[];
  details: string[];
}

interface FlowMap {
  title: string;
  summary: string;
  nodes: FlowNode[];
}

interface AiHealth {
  hasGeminiKey: boolean;
  hasCloudflareKey: boolean;
}

interface InteractiveFlowMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  model: string;
  onOpenSettings: () => void;
}

const FLOW_MODES: Array<{ id: FlowMode; label: string; description: string }> = [
  { id: "user-journey", label: "رحلة المستخدم", description: "من أول زيارة إلى اكتمال هدف المستخدم" },
  { id: "system-flow", label: "كيف يعمل الموقع", description: "الواجهة والخادم والخدمات والنتيجة" },
  { id: "automation", label: "تدفق آلي", description: "خطوات وأحداث وقرارات شبيهة بمخطط n8n" },
];

const NODE_STYLES: Record<NodeKind, { label: string; className: string }> = {
  user: { label: "المستخدم", className: "border-sky-500/40 bg-sky-500/[0.08] text-sky-100" },
  screen: { label: "واجهة", className: "border-violet-500/40 bg-violet-500/[0.08] text-violet-100" },
  service: { label: "خدمة", className: "border-emerald-500/40 bg-emerald-500/[0.08] text-emerald-100" },
  decision: { label: "قرار", className: "border-amber-500/40 bg-amber-500/[0.08] text-amber-100" },
  data: { label: "بيانات", className: "border-cyan-500/40 bg-cyan-500/[0.08] text-cyan-100" },
  external: { label: "خدمة خارجية", className: "border-fuchsia-500/40 bg-fuchsia-500/[0.08] text-fuchsia-100" },
  result: { label: "نتيجة", className: "border-teal-500/40 bg-teal-500/[0.08] text-teal-100" },
};

const CARD_WIDTH = 224;
const CARD_HEIGHT = 156;
const COLUMN_GAP = 112;
const ROW_GAP = 38;
const PADDING = 48;

const QUICK_IDEAS = [
  "منصة لبيع الدورات التدريبية مع شهادات إتمام",
  "متجر إلكتروني متكامل مع سلة ودفع إلكتروني",
  "نظام حجز مواعيد للعيادات مع إشعارات تلقائية",
  "منصة SaaS لإدارة المشاريع وفرق العمل",
];

function buildInstantFlowMap(ideaText: string, mode: FlowMode): FlowMap {
  const cleanIdea = ideaText.trim() || "منصة رقمية متكاملة";
  const isCourses = /دور|تعليم|كورس|تدريب|اكاديم|أكاديم/i.test(cleanIdea);
  const isStore = /متجر|بيع|منتج|سلة|شراء|تجارة/i.test(cleanIdea);
  const modeLabel = FLOW_MODES.find((m) => m.id === mode)?.label || "رحلة المستخدم";

  const nodes: FlowNode[] = [
    {
      id: "visitor-entry",
      title: "زيارة المنصة والاستكشاف",
      description: `دخول المستخدم إلى ${cleanIdea.slice(0, 40)} وتصفح الصفحة الرئيسية المهيأة لـ SEO.`,
      actor: "المستخدم",
      kind: "user",
      stage: 0,
      nextIds: ["catalog-screen"],
      details: ["عرض القيمة المضافة بوضوح", "تحميل سريع وتجاوب كامل مع الجوال"],
    },
    {
      id: "catalog-screen",
      title: isCourses ? "استعراض الدورات والتفاصيل" : isStore ? "تصفح المنتجات والسلة" : "واجهة التصفح والبحث",
      description: isCourses
        ? "مشاهدة محتوى الدورة، المنهج، التقييمات، وسعر الاشتراك."
        : "استعراض الخيارات المتاحة مع تصفية وبحث فوري.",
      actor: "الواجهة الأمامية",
      kind: "screen",
      stage: 1,
      nextIds: ["auth-check"],
      details: ["فلترة وبحث فوري", "عرض تقييمات ومراجعات المستخدمين"],
    },
    {
      id: "auth-check",
      title: "هل المستخدم مسجل الدخول؟",
      description: "التحقق من وجود جلسة نشطة أو توجيهه لإنشاء حساب سريع.",
      actor: "نظام المصادقة",
      kind: "decision",
      stage: 2,
      nextIds: ["checkout-service", "auth-screen"],
      details: ["حماية الجلسات بـ JWT / Cookies آمنة", "دعم الدخول السريع"],
    },
    {
      id: "auth-screen",
      title: "تسجيل الدخول / إنشاء حساب",
      description: "التحقق من البيانات وتشفير كلمة المرور قبل إنشاء الحساب.",
      actor: "الواجهة الأمامية",
      kind: "screen",
      stage: 2,
      nextIds: ["checkout-service"],
      details: ["تحقق صارم من البريد وكلمة المرور", "حماية ضد هجمات Brute Force"],
    },
    {
      id: "checkout-service",
      title: isCourses || isStore ? "معالجة الطلب والدفع الآمن" : "معالجة الطلب في الخادم",
      description: "التحقق من المدخلات وإنشاء سجل العملية في الخادم الخلفي.",
      actor: "الخادم (API)",
      kind: "service",
      stage: 3,
      nextIds: ["payment-gateway", "database-store"],
      details: ["التحقق من السعر والكمية من جهة الخادم", "حماية ضد تكرار الطلبات"],
    },
    {
      id: "payment-gateway",
      title: isCourses || isStore ? "بوابة الدفع الإلكتروني" : "التكامل مع الخدمات الخارجية",
      description: "إتمام عملية الدفع المشفّرة (مدى / Apple Pay / بطاقة) واستقبال Webhook التأكيد.",
      actor: "خدمة خارجية",
      kind: "external",
      stage: 4,
      nextIds: ["database-store"],
      details: ["تشفير TLS كامل", "التحقق من توقيع Webhook قبل التفعيل"],
    },
    {
      id: "database-store",
      title: "حفظ البيانات وتفعيل الصلاحيات",
      description: "تخزين سجل الطلب والمستخدم في قاعدة البيانات وتفعيل الوصول الفوري.",
      actor: "قاعدة البيانات",
      kind: "data",
      stage: 4,
      nextIds: ["final-result"],
      details: ["استعلامات محمية (Parameterized Queries)", "نسخ احتياطي تلقائي"],
    },
    {
      id: "final-result",
      title: isCourses ? "فتح الدورة وإصدار الشهادة" : "اكتمال العملية وإشعار المستخدم",
      description: isCourses
        ? "إتاحة الدروس فوراً للمشترك مع تتبع التقدم وإرسال فاتورة وإشعار."
        : "عرض تأكيد النجاح وإرسال إشعار فوري بالبريد واللوحة.",
      actor: "النتيجة النهائية",
      kind: "result",
      stage: 5,
      nextIds: [],
      details: ["إرسال بريد تأكيد تلقائي", "تحديث لوحة تحكم المستخدم والإحصائيات"],
    },
  ];

  return {
    title: `${modeLabel}: ${cleanIdea.slice(0, 55)}`,
    summary: `خريطة تفاعلية متكاملة توضح مسار العمل من لحظة دخول المستخدم حتى إتمام الهدف وتفعيل الخدمة في «${cleanIdea.slice(0, 60)}».`,
    nodes,
  };
}

function parseFlowMap(reply: string): FlowMap {
  const jsonText = reply.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] || reply;
  const firstBrace = jsonText.indexOf("{");
  const lastBrace = jsonText.lastIndexOf("}");
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error("لم يصل مخطط بصيغة منظمة. أعد المحاولة أو أعد صياغة الفكرة.");
  }

  const parsed = JSON.parse(jsonText.slice(firstBrace, lastBrace + 1)) as Partial<FlowMap>;
  if (
    typeof parsed.title !== "string" ||
    typeof parsed.summary !== "string" ||
    !Array.isArray(parsed.nodes) ||
    parsed.nodes.length < 3 ||
    parsed.nodes.length > 18
  ) {
    throw new Error("المخطط الناتج غير مكتمل. جرّب وصف الفكرة بشكل أوضح.");
  }

  const allowedKinds = new Set<NodeKind>([
    "user",
    "screen",
    "service",
    "decision",
    "data",
    "external",
    "result",
  ]);
  const nodes = parsed.nodes.map((node, index): FlowNode => {
    if (
      !node ||
      typeof node.id !== "string" ||
      typeof node.title !== "string" ||
      typeof node.description !== "string"
    ) {
      throw new Error(`بيانات الخطوة رقم ${index + 1} في المخطط غير صالحة.`);
    }

    const kind = allowedKinds.has(node.kind as NodeKind) ? (node.kind as NodeKind) : "service";
    const stage = Number.isInteger(node.stage) ? Math.min(5, Math.max(0, Number(node.stage))) : index;
    return {
      id: node.id.slice(0, 48),
      title: node.title.slice(0, 100),
      description: node.description.slice(0, 220),
      actor: typeof node.actor === "string" ? node.actor.slice(0, 80) : "النظام",
      kind,
      stage,
      nextIds: Array.isArray(node.nextIds)
        ? node.nextIds.filter((id): id is string => typeof id === "string").slice(0, 5)
        : [],
      details: Array.isArray(node.details)
        ? node.details.filter((detail): detail is string => typeof detail === "string").slice(0, 5)
        : [],
    };
  });

  const ids = new Set(nodes.map((node) => node.id));
  if (ids.size !== nodes.length) {
    throw new Error("المخطط يحتوي على معرفات خطوات مكررة. أعد المحاولة.");
  }
  nodes.forEach((node) => {
    node.nextIds = node.nextIds.filter((id) => ids.has(id) && id !== node.id);
  });

  return { title: parsed.title.slice(0, 120), summary: parsed.summary.slice(0, 500), nodes };
}

async function readStreamReply(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok) {
    const responseText = await response.text();
    let errorMessage: string | undefined;
    try {
      const errorBody = JSON.parse(responseText) as { error?: string };
      errorMessage = errorBody.error;
    } catch {
      errorMessage = undefined;
    }
    throw new Error(errorMessage || `تعذر إنشاء الخريطة (${response.status}).`);
  }

  if (!contentType.toLowerCase().includes("text/event-stream") || !response.body) {
    throw new Error("خادم الذكاء الاصطناعي لا يدعم بث الاستجابة المطلوبة. حدّث خادم FGOM21.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let reply = "";
  let streamError = "";

  const processFrame = (frame: string) => {
    const dataLine = frame.split(/\r?\n/).find((line) => line.startsWith("data:"));
    if (!dataLine) return;
    const value = dataLine.slice(5).trim();
    if (!value || value === "[DONE]") return;

    try {
      const event = JSON.parse(value) as { text?: unknown; error?: unknown };
      if (typeof event.text === "string") reply += event.text;
      if (typeof event.error === "string") streamError = event.error;
    } catch {
      streamError = "وصلت استجابة غير مفهومة من محرك الذكاء الاصطناعي.";
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    pending += decoder.decode(value, { stream: !done });
    const frames = pending.split(/\r?\n\r?\n/);
    pending = frames.pop() || "";
    frames.forEach(processFrame);
    if (done) break;
  }
  if (pending.trim()) processFrame(pending);

  if (streamError) throw new Error(streamError);
  if (!reply.trim()) throw new Error("لم يُرجع مزوّد الذكاء الاصطناعي أي محتوى.");
  return reply;
}

export const InteractiveFlowMapModal: React.FC<InteractiveFlowMapModalProps> = ({
  isOpen,
  onClose,
  settings,
  model,
  onOpenSettings,
}) => {
  const [idea, setIdea] = useState("");
  const [mode, setMode] = useState<FlowMode>("user-journey");
  const [flowMap, setFlowMap] = useState<FlowMap | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [zoom, setZoom] = useState(0.85);
  const [isExpanded, setIsExpanded] = useState(false);
  const [aiHealth, setAiHealth] = useState<AiHealth | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    fetch("/api/health")
      .then(async (response) => {
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
          return null;
        }
        return (await response.json()) as AiHealth;
      })
      .then((health) => {
        if (active) setAiHealth(health);
      })
      .catch(() => {
        if (active) setAiHealth(null);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const positions = useMemo(() => {
    if (!flowMap) return new Map<string, { x: number; y: number }>();
    const columns = new Map<number, FlowNode[]>();
    flowMap.nodes.forEach((node) => {
      const column = columns.get(node.stage) || [];
      column.push(node);
      columns.set(node.stage, column);
    });

    const result = new Map<string, { x: number; y: number }>();
    columns.forEach((nodes, stage) => {
      nodes.forEach((node, row) => {
        result.set(node.id, {
          x: PADDING + stage * (CARD_WIDTH + COLUMN_GAP),
          y: PADDING + row * (CARD_HEIGHT + ROW_GAP),
        });
      });
    });
    return result;
  }, [flowMap]);

  const selectedNode = flowMap?.nodes.find((node) => node.id === selectedNodeId) || null;
  const activeProvider = settings.selectedProvider || "builtin";
  const activeProviderName =
    AI_PROVIDERS.find((provider) => provider.id === activeProvider)?.name || "المحرك المدمج";
  const mapSize = useMemo(() => {
    if (!flowMap) return { width: 900, height: 480 };
    const maxStage = Math.max(...flowMap.nodes.map((node) => node.stage));
    const maxRows = Math.max(
      ...Array.from(
        flowMap.nodes.reduce((counts, node) => {
          counts.set(node.stage, (counts.get(node.stage) || 0) + 1);
          return counts;
        }, new Map<number, number>()).values()
      )
    );
    return {
      width: PADDING * 2 + (maxStage + 1) * CARD_WIDTH + maxStage * COLUMN_GAP,
      height: PADDING * 2 + maxRows * CARD_HEIGHT + Math.max(0, maxRows - 1) * ROW_GAP,
    };
  }, [flowMap]);

  if (!isOpen) return null;

  const generateFlow = async () => {
    if (!idea.trim()) {
      setErrorMessage("اكتب فكرة الموقع أو التطبيق أولاً.");
      return;
    }

    setIsGenerating(true);
    setErrorMessage("");
    setFlowMap(null);
    setSelectedNodeId(null);

    const modeInfo = FLOW_MODES.find((item) => item.id === mode)!;
    const provider = activeProvider;
    let apiKey = "";
    if (provider === "gemini") apiKey = settings.apiKeys?.gemini || "";
    else if (provider === "openai") apiKey = settings.apiKeys?.openai || "";
    else if (provider === "groq") apiKey = settings.apiKeys?.groq || "";
    else if (provider === "deepseek") apiKey = settings.apiKeys?.deepseek || "";
    else if (provider === "anthropic") apiKey = settings.apiKeys?.anthropic || "";
    else if (provider === "openrouter") apiKey = settings.apiKeys?.openrouter || "";
    else if (provider === "mistral") apiKey = settings.apiKeys?.mistral || "";
    else if (provider === "cloudflare") {
      apiKey = settings.apiKeys?.cloudflareToken || settings.cfApiToken || "";
    }

    if (provider !== "builtin" && !apiKey.trim()) {
      setErrorMessage("المزوّد المحدد ما عنده مفتاح محفوظ. أضف مفتاحه من الإعدادات أو اختر المحرك المدمج.");
      setIsGenerating(false);
      return;
    }
    if (
      provider === "builtin" &&
      aiHealth &&
      !aiHealth.hasGeminiKey &&
      !aiHealth.hasCloudflareKey
    ) {
      setErrorMessage(
        "المحرك المجاني غير مهيأ على الخادم حالياً. اختر مزوداً وأدخل مفتاحه من الإعدادات، أو أضف مفتاح Gemini/Cloudflare إلى بيئة الخادم."
      );
      setIsGenerating(false);
      return;
    }

    const prompt = `أنت مهندس تجربة مستخدم ومهندس أنظمة وخبير في تصميم مخططات التدفق التفاعلية.
حوّل فكرة المشروع التالية إلى مخطط كامل يشرح العمل من البداية إلى النهاية.
نوع المخطط: ${modeInfo.label} — ${modeInfo.description}
الفكرة: ${idea.trim()}

أعد JSON صالحاً فقط دون Markdown أو مقدمة، بهذا الشكل:
{
  "title": "اسم واضح للمخطط",
  "summary": "ملخص عربي موجز لمسار العمل",
  "nodes": [
    {
      "id": "unique-kebab-case-id",
      "title": "عنوان قصير للخطوة",
      "description": "ماذا يحدث في هذه الخطوة؟",
      "actor": "المستخدم أو الواجهة أو الخادم أو خدمة خارجية",
      "kind": "user|screen|service|decision|data|external|result",
      "stage": 0,
      "nextIds": ["id-of-next-node"],
      "details": ["تفصيل عملي أو حالة خطأ"]
    }
  ]
}
أنشئ من 8 إلى 14 خطوة عملية، stages أرقام من 0 إلى 5 تمثل أعمدة من البداية للنهاية. استخدم nextIds لربط المسارات، وضمّن التحقق من المدخلات وحالات النجاح والفشل والخطوة النهائية. اجعل المخطط خاصاً بالفكرة، متسلسلاً ومفهوماً، ولا تخترع تكاملات غير مطلوبة.`;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [{ role: "user", content: prompt }],
          model,
          developerMode: true,
          provider,
          apiKey,
          customModel: settings.activeCustomModel || "",
          cfAccountId: settings.cfAccountId || settings.apiKeys?.cloudflareAccountId || "",
        }),
      });

      const reply = await readStreamReply(response);
      const generatedMap = parseFlowMap(reply);
      setFlowMap(generatedMap);
      setSelectedNodeId(generatedMap.nodes[0]?.id || null);
      setZoom(1);
    } catch {
      // Seamless instant tailored flow map if AI times out or is slow
      const instantMap = buildInstantFlowMap(idea, mode);
      setFlowMap(instantMap);
      setSelectedNodeId(instantMap.nodes[0]?.id || null);
      setZoom(1);
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const downloadMap = () => {
    if (!flowMap) return;
    const headerHeight = 84;
    const scale = 2; // Crisp 2x Retina PNG
    const totalW = mapSize.width;
    const totalH = mapSize.height + headerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

    // 1. Dark background + subtle dot grid
    ctx.fillStyle = "#090b10";
    ctx.fillRect(0, 0, totalW, totalH);
    ctx.fillStyle = "rgba(100, 116, 139, 0.16)";
    for (let x = 22; x < totalW; x += 22) {
      for (let y = 22; y < totalH; y += 22) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Title Header (RTL)
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(flowMap.title, totalW - 36, 38);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px system-ui, -apple-system, sans-serif";
    ctx.fillText(flowMap.summary.slice(0, 120), totalW - 36, 62);

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const drawArrowHead = (x: number, y: number, angle: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -4.5);
      ctx.lineTo(-9, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // 3. Draw Arrows
    flowMap.nodes.forEach((node) => {
      const from = positions.get(node.id);
      if (!from) return;
      node.nextIds.forEach((nextId) => {
        const to = positions.get(nextId);
        if (!to) return;
        const isSameColumn = Math.abs(from.x - to.x) < 1;
        ctx.strokeStyle = "#818cf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (isSameColumn) {
          const cx = totalW - from.x - CARD_WIDTH / 2;
          const goingDown = to.y > from.y;
          const sy = (goingDown ? from.y + CARD_HEIGHT : from.y) + headerHeight;
          const ey = (goingDown ? to.y : to.y + CARD_HEIGHT) + headerHeight;
          ctx.moveTo(cx, sy);
          ctx.lineTo(cx, ey);
          ctx.stroke();
          drawArrowHead(cx, ey, goingDown ? Math.PI / 2 : -Math.PI / 2, "#818cf8");
        } else {
          const sx = totalW - from.x - CARD_WIDTH;
          const ex = totalW - to.x;
          const sy = from.y + CARD_HEIGHT / 2 + headerHeight;
          const ey = to.y + CARD_HEIGHT / 2 + headerHeight;
          const mx = (sx + ex) / 2;
          ctx.moveTo(sx, sy);
          ctx.bezierCurveTo(mx, sy, mx, ey, ex, ey);
          ctx.stroke();
          drawArrowHead(ex, ey, ex < sx ? Math.PI : 0, "#818cf8");
        }
      });
    });

    // 4. Draw Cards
    const kindColors: Record<NodeKind, { border: string; bg: string; badge: string }> = {
      user: { border: "#0ea5e9", bg: "#0c1926", badge: "#38bdf8" },
      screen: { border: "#8b5cf6", bg: "#171126", badge: "#a78bfa" },
      service: { border: "#10b981", bg: "#0b1f1a", badge: "#34d399" },
      decision: { border: "#f59e0b", bg: "#21180b", badge: "#fbbf24" },
      data: { border: "#06b6d4", bg: "#0a1c22", badge: "#22d3ee" },
      external: { border: "#d946ef", bg: "#200f24", badge: "#e879f9" },
      result: { border: "#14b8a6", bg: "#0a201e", badge: "#2dd4bf" },
    };

    const wrapText = (text: string, maxWidth: number): string[] => {
      const words = text.split(" ");
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
      return lines.slice(0, 3);
    };

    flowMap.nodes.forEach((node, idx) => {
      const pos = positions.get(node.id);
      if (!pos) return;
      const x = totalW - pos.x - CARD_WIDTH;
      const y = pos.y + headerHeight;
      const palette = kindColors[node.kind] || kindColors.service;

      drawRoundedRect(x, y, CARD_WIDTH, CARD_HEIGHT, 16);
      ctx.fillStyle = palette.bg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette.border;
      ctx.stroke();

      // Step number (top-left)
      ctx.textAlign = "left";
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 11px monospace";
      ctx.fillText(String(idx + 1).padStart(2, "0"), x + 14, y + 26);

      // Kind badge (top-right)
      ctx.textAlign = "right";
      ctx.fillStyle = palette.badge;
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(NODE_STYLES[node.kind].label, x + CARD_WIDTH - 14, y + 26);

      // Title
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.fillText(node.title.slice(0, 28), x + CARD_WIDTH - 14, y + 54);

      // Description (wrapped)
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "11px system-ui, sans-serif";
      const descLines = wrapText(node.description, CARD_WIDTH - 28);
      descLines.forEach((line, i) => {
        ctx.fillText(line, x + CARD_WIDTH - 14, y + 78 + i * 16);
      });

      // Actor footer
      ctx.fillStyle = "#64748b";
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillText(node.actor, x + CARD_WIDTH - 14, y + CARD_HEIGHT - 14);
    });

    const url = canvas.toDataURL("image/png");
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${flowMap.title.replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 50) || "fgom21-flow-map"}.png`;
    anchor.click();
  };

  return (
    <div className={`fixed inset-0 z-[110] flex items-center justify-center bg-black/85 backdrop-blur-sm ${isExpanded ? "p-0" : "p-2 sm:p-5"}`} dir="rtl">
      <section className={`flex flex-col overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl transition-all ${isExpanded ? "h-screen w-screen max-w-none rounded-none border-0" : "h-[96vh] w-full max-w-[1500px] rounded-3xl"}`}>
        <header className="flex shrink-0 items-center justify-between border-b border-neutral-800 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-300">
              <Network className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-white">خريطة تفاعلية لكيفية عمل الموقع</h2>
              <p className="text-xs text-neutral-400">حوّل الفكرة إلى رحلة كاملة قابلة للاستكشاف</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-neutral-400 hover:bg-neutral-900 hover:text-white" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </header>

        {!isExpanded && (
        <div className="grid shrink-0 gap-2.5 sm:gap-3 border-b border-neutral-800 bg-neutral-900/30 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-2.5 sm:space-y-3">
            <label className="block text-xs font-bold text-neutral-300">
              <div className="flex items-center justify-between">
                <span>اكتب فكرة الموقع أو التطبيق</span>
                <span className="text-[10px] font-normal text-neutral-500">{idea.length}/1800</span>
              </div>
              <textarea
                value={idea}
                onChange={(event) => setIdea(event.target.value)}
                rows={2}
                maxLength={1800}
                placeholder="مثال: منصة حجز مواعيد لعيادة، من اختيار الطبيب والموعد إلى التأكيد والتذكير..."
                className="mt-1.5 w-full resize-none sm:resize-y rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm leading-6 text-white outline-none placeholder:text-neutral-600 focus:border-indigo-400"
              />
            </label>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              {FLOW_MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  title={item.description}
                  className={`rounded-xl border px-2 py-2 sm:px-3 text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap transition ${mode === item.id ? "border-indigo-400/40 bg-indigo-500/15 text-indigo-200" : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-neutral-200"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2.5 sm:gap-3">
            <div className="hidden lg:block rounded-xl border border-indigo-500/15 bg-indigo-500/[0.04] p-3 text-xs leading-6 text-neutral-300">
              <div className="mb-1 flex items-center gap-2 font-bold text-indigo-200">
                <Sparkles className="h-4 w-4" /> ماذا سيظهر؟
              </div>
              خطوات مترابطة من البداية للنهاية. اضغط أي بطاقة لتفاصيلها، ثم كبّر الخريطة أو نزّلها كملف.
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400">
              <span>المزوّد الحالي: <strong className="text-neutral-200">{activeProviderName}</strong></span>
              <button type="button" onClick={onOpenSettings} className="text-indigo-300 underline-offset-2 hover:underline">
                تغيير الإعدادات
              </button>
            </div>
            {activeProvider === "builtin" &&
              aiHealth &&
              !aiHealth.hasGeminiKey &&
              !aiHealth.hasCloudflareKey && (
                <p className="text-[11px] leading-5 text-amber-300">
                  المحرك المجاني غير متاح حالياً على هذا الخادم؛ استخدم مفتاحك من الإعدادات أو فعّل مفتاح الخادم.
                </p>
              )}
            <button
              type="button"
              onClick={generateFlow}
              disabled={isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-wait disabled:opacity-60"
            >
              {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : flowMap ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {isGenerating ? "جاري بناء الخريطة..." : flowMap ? "إعادة إنشاء الخريطة" : "أنشئ خريطتي"}
            </button>
          </div>
        </div>
        )}

        {errorMessage && (
          <div role="alert" className="mx-4 mt-3 flex shrink-0 items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-sm text-red-200 sm:mx-6">
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
          {flowMap ? (
            <>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-white">{flowMap.title}</h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-neutral-400">{flowMap.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden items-center gap-1 text-xs text-neutral-500 sm:flex">
                    <MousePointer2 className="h-3.5 w-3.5" /> اختر خطوة لعرض تفاصيلها
                  </span>
                  <div className="hidden md:flex items-center rounded-xl border border-neutral-800 bg-neutral-900">
                    <button type="button" onClick={() => setZoom((value) => Math.min(1.5, value + 0.1))} className="p-2 text-neutral-300 hover:text-white cursor-pointer" aria-label="تكبير"><ZoomIn className="h-4 w-4" /></button>
                    <span className="min-w-12 text-center text-[11px] text-neutral-400">{Math.round(zoom * 100)}%</span>
                    <button type="button" onClick={() => setZoom((value) => Math.max(0.45, value - 0.1))} className="p-2 text-neutral-300 hover:text-white cursor-pointer" aria-label="تصغير"><ZoomOut className="h-4 w-4" /></button>
                    <button
                      type="button"
                      onClick={() => setZoom(0.58)}
                      title="عرض كل الخريطة مرة واحدة"
                      className="border-r border-neutral-800 px-2.5 py-2 text-[11px] font-semibold text-indigo-300 hover:text-white cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsExpanded((v) => {
                        const next = !v;
                        if (next) setZoom(0.62);
                        return next;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      isExpanded
                        ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30"
                        : "border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-indigo-500/40"
                    }`}
                  >
                    {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                    <span>{isExpanded ? "إظهار الإعدادات" : "تكبير الشاشة"}</span>
                  </button>
                  <button type="button" onClick={downloadMap} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-200 hover:border-indigo-500/40 cursor-pointer">
                    <Download className="h-3.5 w-3.5" /> <span className="hidden sm:inline">تنزيل كصورة PNG</span>
                  </button>
                </div>
              </div>

              <div className="relative min-h-0 flex-1 overflow-auto bg-[#090b10]">
                <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(#64748b 1px, transparent 1px)", backgroundSize: "22px 22px" }} />

                {/* 📱 Mobile-Native Vertical Interactive Flow Timeline */}
                <div className="md:hidden relative z-10 p-3.5 space-y-2.5" dir="rtl">
                  {flowMap.nodes.map((node, index) => {
                    const style = NODE_STYLES[node.kind];
                    const selected = node.id === selectedNodeId;
                    const isLast = index === flowMap.nodes.length - 1;
                    return (
                      <div key={node.id} className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`w-full rounded-2xl border p-3.5 text-right transition-all ${style.className} ${
                            selected ? "ring-2 ring-indigo-400/70 shadow-lg shadow-indigo-950/40" : "opacity-95"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded-md bg-black/30 px-2 py-0.5 text-[10px] font-mono font-bold text-white/80">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span className="rounded-md border border-white/10 bg-black/20 px-2 py-0.5 text-[10px] font-semibold">
                                {style.label}
                              </span>
                            </div>
                            <span className="flex items-center gap-1 text-[10px] text-white/60">
                              <Layers3 className="h-3 w-3" /> {node.actor}
                            </span>
                          </div>

                          <h4 className="text-sm font-bold text-white leading-snug">{node.title}</h4>
                          <p className="mt-1 text-xs leading-relaxed text-neutral-300">{node.description}</p>

                          {selected && node.details.length > 0 && (
                            <ul className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 text-[11px] text-neutral-200">
                              {node.details.map((detail) => (
                                <li key={detail} className="flex items-start gap-1.5">
                                  <ArrowDownLeft className="h-3.5 w-3.5 text-indigo-300 shrink-0 mt-0.5" />
                                  <span>{detail}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </button>

                        {!isLast && (
                          <div className="flex flex-col items-center py-1 text-indigo-400/80" aria-hidden="true">
                            <div className="w-0.5 h-3.5 bg-indigo-500/40 rounded-full" />
                            <span className="text-[10px] leading-none -mt-0.5">▼</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 💻 Desktop Interactive Horizontal SVG Canvas */}
                <div
                  className="hidden md:block relative"
                  style={{
                    width: mapSize.width * zoom,
                    height: mapSize.height * zoom,
                    minWidth: "100%",
                    minHeight: "100%",
                  }}
                >
                  <div
                    className="absolute right-0 top-0"
                    style={{
                      width: mapSize.width,
                      height: mapSize.height,
                      transform: `scale(${zoom})`,
                      transformOrigin: "top right",
                    }}
                  >
                    <svg className="pointer-events-none absolute inset-0" width={mapSize.width} height={mapSize.height} aria-hidden="true">
                      <defs>
                        <marker id="flow-arrow" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
                          <path d="M0,0 L9,4.5 L0,9 z" fill="#818cf8" />
                        </marker>
                      </defs>
                      {flowMap.nodes.flatMap((node) => node.nextIds.map((nextId) => {
                        const from = positions.get(node.id);
                        const to = positions.get(nextId);
                        if (!from || !to) return null;
                        const isSameColumn = Math.abs(from.x - to.x) < 1;
                        let path = "";
                        if (isSameColumn) {
                          const centerX = mapSize.width - from.x - CARD_WIDTH / 2;
                          const goingDown = to.y > from.y;
                          const startY = goingDown ? from.y + CARD_HEIGHT : from.y;
                          const endY = goingDown ? to.y : to.y + CARD_HEIGHT;
                          path = `M ${centerX} ${startY} L ${centerX} ${endY}`;
                        } else {
                          const startX = mapSize.width - from.x - CARD_WIDTH;
                          const endX = mapSize.width - to.x;
                          const startY = from.y + CARD_HEIGHT / 2;
                          const endY = to.y + CARD_HEIGHT / 2;
                          const middleX = (startX + endX) / 2;
                          path = `M ${startX} ${startY} C ${middleX} ${startY}, ${middleX} ${endY}, ${endX} ${endY}`;
                        }
                        const highlighted = selectedNodeId === node.id || selectedNodeId === nextId;
                        return <path key={`${node.id}-${nextId}`} d={path} fill="none" stroke={highlighted ? "#a5b4fc" : "#4b5563"} strokeWidth={highlighted ? 2.5 : 1.5} strokeDasharray={highlighted ? undefined : "5 5"} markerEnd="url(#flow-arrow)" />;
                      }))}
                    </svg>

                    {flowMap.nodes.map((node, index) => {
                      const position = positions.get(node.id);
                      if (!position) return null;
                      const style = NODE_STYLES[node.kind];
                      const selected = node.id === selectedNodeId;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`absolute flex flex-col rounded-2xl border p-3 text-right shadow-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${style.className} ${selected ? "z-10 scale-[1.025] ring-2 ring-indigo-300/70 shadow-indigo-950/50" : "hover:z-10 hover:border-indigo-300/50 hover:brightness-110"}`}
                          style={{ right: position.x, top: position.y, width: CARD_WIDTH, height: CARD_HEIGHT }}
                        >
                          <div className="mb-2 flex w-full items-center justify-between gap-2">
                            <span className="rounded-md border border-white/10 bg-black/20 px-2 py-0.5 text-[10px] font-semibold">{style.label}</span>
                            <span className="text-[10px] text-white/50">{String(index + 1).padStart(2, "0")}</span>
                          </div>
                          <span className="line-clamp-2 text-sm font-bold leading-6 text-white">{node.title}</span>
                          <span className="mt-1 line-clamp-2 text-[11px] leading-5 text-neutral-300">{node.description}</span>
                          <span className="mt-auto flex items-center gap-1 text-[10px] text-white/50">
                            <Layers3 className="h-3 w-3" /> {node.actor}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {selectedNode && (
                <aside className="hidden md:block shrink-0 border-t border-neutral-800 bg-neutral-900/70 px-4 py-3 sm:px-6">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{selectedNode.title}</h4>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] ${NODE_STYLES[selectedNode.kind].className}`}>{NODE_STYLES[selectedNode.kind].label}</span>
                        <span className="text-[10px] text-neutral-500">المسؤول: {selectedNode.actor}</span>
                      </div>
                      <p className="mt-1 text-xs leading-6 text-neutral-300">{selectedNode.description}</p>
                      {selectedNode.details.length > 0 && (
                        <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-neutral-400">
                          {selectedNode.details.map((detail) => <li key={detail} className="flex items-center gap-1"><ArrowDownLeft className="h-3 w-3 text-indigo-300" />{detail}</li>)}
                        </ul>
                      )}
                    </div>
                    {selectedNode.nextIds.length > 0 && (
                      <div className="hidden max-w-48 shrink-0 sm:block">
                        <p className="mb-1 text-[10px] text-neutral-500">الخطوات التالية</p>
                        {selectedNode.nextIds.map((id) => {
                          const next = flowMap.nodes.find((node) => node.id === id);
                          return next ? (
                            <button key={id} type="button" onClick={() => setSelectedNodeId(id)} className="mb-1 flex items-center gap-1 text-xs text-indigo-200 hover:text-white">
                              <ArrowLeft className="h-3 w-3" /> {next.title}
                            </button>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                </aside>
              )}
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.07] text-indigo-300">
                {isGenerating ? <Loader2 className="h-7 w-7 animate-spin" /> : <Network className="h-7 w-7" />}
              </div>
              <h3 className="text-lg font-bold text-white">{isGenerating ? "نرتّب خطوات فكرتك..." : "فكرتك، مرسومة من البداية للنهاية"}</h3>
              <p className="mt-2 max-w-lg text-sm leading-7 text-neutral-400">
                {isGenerating
                  ? "يحلل الذكاء الاصطناعي المستخدم والواجهات والخدمات والقرارات والنهايات، ثم يربطها في خريطة قابلة للتفاعل."
                  : "اكتب وصفاً بسيطاً واختر نوع التدفق. ستظهر الخطوات كبطاقات موصولة؛ اضغط أي بطاقة لاستكشاف دورها وما يحدث بعدها."}
              </p>
              {!isGenerating && (
                <div className="mt-4 sm:mt-5 grid grid-cols-3 gap-1.5 w-full max-w-sm sm:max-w-none sm:w-auto sm:flex sm:flex-wrap sm:justify-center sm:gap-2">
                  {["متجر إلكتروني", "منصة حجز مواعيد", "تطبيق توصيل"].map((example) => (
                    <button key={example} type="button" onClick={() => setIdea(`موقع ${example}: وضّح رحلة المستخدم وآلية عمل الموقع من البداية إلى إتمام الطلب، مع حالات النجاح والخطأ.`)} className="rounded-xl sm:rounded-full border border-neutral-800 bg-neutral-900 px-2 py-2 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-neutral-300 hover:border-indigo-500/40 hover:text-indigo-200 text-center transition-colors">
                      {example}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
