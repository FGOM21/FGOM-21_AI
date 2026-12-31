import React, { useState } from "react";
import {
  Rocket,
  X,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Cloud,
  Sparkles,
  Loader2,
  RefreshCw,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import {
  deployProjectLive,
  DeployProvider,
  DeployResult,
  DeployStage,
} from "../../services/deployService";

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  isEn?: boolean;
  title: string;
  previewHtml: string;
  files: Array<{ path: string; content: string }>;
  existingUrl?: string;
  existingProvider?: DeployProvider;
  existingSiteId?: string;
  existingSubdomain?: string;
  onPublished: (result: DeployResult) => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  isOpen,
  onClose,
  isEn = false,
  title,
  previewHtml,
  files,
  existingUrl,
  existingProvider,
  existingSiteId,
  existingSubdomain,
  onPublished,
}) => {
  const [provider, setProvider] = useState<DeployProvider>(existingProvider || "puter");
  const [apiToken, setApiToken] = useState("");
  const [cfAccountId, setCfAccountId] = useState("");
  const [stage, setStage] = useState<DeployStage>(existingUrl ? "live" : "idle");
  const [progress, setProgress] = useState(existingUrl ? 100 : 0);
  const [stageLabel, setStageLabel] = useState("");
  const [liveUrl, setLiveUrl] = useState(existingUrl || "");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const isDeploying = stage === "bundling" || stage === "uploading" || stage === "activating";

  const handleDeploy = async () => {
    setError(null);
    setStage("bundling");
    setProgress(15);
    setStageLabel(isEn ? "Preparing production bundle..." : "تجهيز ملفات الإنتاج...");
    try {
      const result = await deployProjectLive({
        provider,
        title,
        previewHtml,
        files,
        existingSiteId: provider === existingProvider ? existingSiteId : undefined,
        existingSubdomain: provider === existingProvider ? existingSubdomain : undefined,
        apiToken,
        cloudflareAccountId: cfAccountId,
        onProgress: (st, pct, lbl) => {
          setStage(st);
          setProgress(pct);
          setStageLabel(lbl);
        },
      });
      setLiveUrl(result.url);
      setStage("live");
      setProgress(100);
      onPublished(result);
    } catch (err: any) {
      setStage("error");
      setError(err?.message || (isEn ? "Deployment failed." : "فشل النشر، يرجى المحاولة مرة أخرى."));
    }
  };

  const handleCopy = () => {
    if (!liveUrl) return;
    navigator.clipboard?.writeText(liveUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const qrUrl = liveUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&bgcolor=0b0f17&color=10b981&data=${encodeURIComponent(liveUrl)}`
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      dir={isEn ? "ltr" : "rtl"}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl border border-neutral-800 bg-[#0b0e14] text-neutral-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800/80 flex items-center justify-between bg-[#07090b]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
              <Rocket className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">
                {isEn ? "Publish Live 24/7" : "نشر مباشر 24/7 على الإنترنت"}
              </h3>
              <p className="text-[11px] text-neutral-400">
                {isEn ? "One-click production bundle & instant public link" : "تجميع نسخة إنتاج وإصدار رابط عام فوري شغال 24/7"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800/80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Provider Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: "puter",
                  icon: Sparkles,
                  title: "Puter.js 24/7",
                  sub: isEn ? "Zero-Config · Instant" : "فوري بدون إعدادات",
                  badge: isEn ? "Default" : "افتراضي",
                },
                {
                  id: "netlify",
                  icon: Globe,
                  title: "Netlify API",
                  sub: ".netlify.app 24/7",
                  badge: "API",
                },
                {
                  id: "cloudflare",
                  icon: Cloud,
                  title: "Cloudflare Pages",
                  sub: ".pages.dev 24/7",
                  badge: "API",
                },
              ] as const
            ).map(({ id, icon: Icon, title: pTitle, sub, badge }) => (
              <button
                key={id}
                type="button"
                disabled={isDeploying}
                onClick={() => setProvider(id)}
                className={`p-3 rounded-2xl border text-start transition-all cursor-pointer ${
                  provider === id
                    ? "bg-emerald-500/12 border-emerald-500/50 shadow-lg shadow-emerald-500/10"
                    : "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <Icon className={`w-4 h-4 ${provider === id ? "text-emerald-400" : "text-neutral-400"}`} />
                  <span className="px-1.5 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-[9px] font-bold text-cyan-300">
                    {badge}
                  </span>
                </div>
                <div className="text-xs font-extrabold text-white">{pTitle}</div>
                <div className="text-[10px] text-neutral-400 mt-0.5">{sub}</div>
              </button>
            ))}
          </div>

          {/* Optional API Credentials for Netlify / Cloudflare */}
          {provider === "netlify" && (
            <div className="space-y-2 p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
              <label className="block text-xs font-bold text-neutral-300">
                {isEn ? "Netlify Personal Access Token" : "رمز الوصول الشخصي (Netlify Access Token)"}
              </label>
              <input
                type="password"
                dir="ltr"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="nfp_xxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-mono text-white outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-neutral-500">
                {isEn ? "Used directly from your browser and never stored on our servers." : "يُستخدم مباشرة من متصفحك فقط ولا يُحفظ في خوادمنا."}
              </p>
            </div>
          )}

          {provider === "cloudflare" && (
            <div className="space-y-2.5 p-4 rounded-2xl bg-neutral-950 border border-neutral-800">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">Cloudflare Account ID</label>
                <input
                  type="text"
                  dir="ltr"
                  value={cfAccountId}
                  onChange={(e) => setCfAccountId(e.target.value)}
                  placeholder="32-char Account ID"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-mono text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">Cloudflare Pages API Token</label>
                <input
                  type="password"
                  dir="ltr"
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  placeholder="CF API Token (Pages:Edit)"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-mono text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          {/* Live Progress Bar */}
          {isDeploying && (
            <div className="p-4 rounded-2xl bg-neutral-950 border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-300 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {stageLabel}
                </span>
                <span className="font-mono text-cyan-300">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-neutral-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="grid grid-cols-3 text-[10px] text-neutral-400 pt-1">
                <span className={progress >= 25 ? "text-emerald-400 font-bold" : ""}>1. {isEn ? "Bundle" : "تجهيز الملفات"}</span>
                <span className={`text-center ${progress >= 60 ? "text-emerald-400 font-bold" : ""}`}>2. {isEn ? "Upload" : "الرفع للسيرفر"}</span>
                <span className={`text-end ${progress >= 90 ? "text-emerald-400 font-bold" : ""}`}>3. {isEn ? "Live 24/7" : "تفعيل الرابط 24/7"}</span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          {/* Published Result + QR Code */}
          {liveUrl && !isDeploying && (
            <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/35 flex flex-col sm:flex-row items-center gap-4">
              <div className="p-2 rounded-2xl bg-[#0b0f17] border border-emerald-500/25 shrink-0">
                {qrUrl ? (
                  <img src={qrUrl} alt="QR Code" className="w-28 h-28 rounded-xl" />
                ) : (
                  <QrCode className="w-28 h-28 text-emerald-400" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5 w-full">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{isEn ? "Your site is live 24/7!" : "موقعك منشور وشغال الآن 24/7!"}</span>
                </div>
                <div
                  dir="ltr"
                  className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 font-mono text-xs text-cyan-300 truncate"
                >
                  {liveUrl}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-white cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (isEn ? "Copied!" : "تم النسخ") : (isEn ? "Copy Link" : "نسخ الرابط")}</span>
                  </button>
                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isEn ? "Open Site" : "فتح الموقع في تبويب جديد"}</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-neutral-300 cursor-pointer"
            >
              {isEn ? "Close" : "إغلاق"}
            </button>
            <button
              type="button"
              disabled={isDeploying}
              onClick={handleDeploy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-neutral-950 text-xs font-extrabold disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              {isDeploying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : liveUrl ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Rocket className="w-4 h-4" />
              )}
              <span>
                {liveUrl
                  ? isEn
                    ? "Update Live Deploy"
                    : "تحديث النشر الآن"
                  : isEn
                  ? "Deploy Live 24/7"
                  : "نشر مباشر الآن 24/7"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
