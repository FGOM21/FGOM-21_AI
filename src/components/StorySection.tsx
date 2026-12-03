import React from "react";
import {
  Sparkles,
  Lock,
  Cpu,
  Code2,
  ShieldCheck,
  ServerOff,
  Terminal,
  Globe2,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export const StorySection: React.FC = () => {
  return (
    <div className="w-full max-w-5xl mx-auto space-y-5 lg:space-y-6 text-right animate-in fade-in duration-200 font-sans" dir="rtl">
      {/* Header Banner with Saudi Pride Badge */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/70 via-teal-950/50 to-neutral-900 border border-emerald-500/40 space-y-3 relative overflow-hidden shadow-lg shadow-emerald-950/30">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-emerald-500/20 text-[#00E676] font-bold text-sm">
              🇸🇦
            </span>
            <span className="text-[11px] sm:text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-[#00E676] border border-emerald-500/30 flex items-center gap-1.5">
              <span>مشروع سعودي 100%</span>
              <span className="text-[10px] sm:text-[11px] text-neutral-300 font-medium">| فخر الصناعة البرمجية الوطنية</span>
            </span>
          </div>
          <span dir="ltr" className="font-mono text-xs text-neutral-400 font-bold">FGOM21 AI Origin & Mission</span>
        </div>

        <h3 className="text-sm sm:text-base font-extrabold text-neutral-100 leading-snug">
          قصة التأسيس: من شغف تطوير الويب والهواية السيبرانية إلى استوديو ذكاء اصطناعي سيادي
        </h3>
        <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed max-w-4xl">
          تأسست منصة <strong className="text-emerald-400">FGOM21 AI</strong> على أرض <strong className="text-emerald-400">المملكة العربية السعودية</strong> لتكون الرفيق الذكي لكل مطوّر يبحث عن السرعة والأمان معاً. نوفر لك أدوات متقدمة لكتابة الأكواد واختبارها لحظياً في بيئة معزولة تماماً، بدون تخزين بياناتك على خوادم خارجية أو تتبع نشاطك، لتبقى أفكارك وأكوادك ملكاً لك وحدك.
        </p>
      </div>

      {/* Grid of Story Cards (2 columns on Desktop, 1 on Mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">

        {/* Card 1: تخصص تطوير الويب والشغف السيبراني */}
        <div className="p-4 rounded-2xl bg-[#121214] border border-neutral-800 hover:border-emerald-500/40 transition-all space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[#00E676] font-bold text-xs sm:text-sm">
              <Code2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>1. تخصص تطوير الويب وشغف الأمن السيبراني</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              تأسست المنصة بمبادرة ذاتية من المطور <strong className="text-neutral-100">محمد يوسف</strong>، المتخصص في <strong className="text-neutral-100">هندسة وبرمجة تطوير الويب (Full-Stack Web Development)</strong> والشغوف كـ <strong className="text-neutral-100">هاوي وباحث في الأمن السيبراني وحماية النظم (Cybersecurity Enthusiast)</strong>. هذا المزيج الفريد ألهم تصميم بيئة برمجية سريعة، نظيفة، ومحصنة أمنياً تلبي احتياجات المبرمج المحترف والهاوي على حد سواء.
            </p>
          </div>
          <div className="text-[10px] text-emerald-400/90 font-sans font-medium pt-3 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
            <span>• هندسة الويب وتطوير الواجهات والأنظمة</span>
            <span>🛡️ فكر دفاعي سيبراني</span>
          </div>
        </div>

        {/* Card 2: معمارية الخصوصية وانعدام قواعد البيانات تماماً */}
        <div className="p-4 rounded-2xl bg-[#121214] border border-neutral-800 hover:border-emerald-500/40 transition-all space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-teal-400 font-bold text-xs sm:text-sm">
              <ServerOff className="w-4 h-4 shrink-0 text-teal-400" />
              <span>
                2. معمارية انعدام قواعد البيانات{" "}
                <span dir="ltr" className="inline-block">(Zero-Database)</span>
              </span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              الموقع <strong className="text-neutral-100">لا يحتوي على أي قواعد بيانات مركزية إطلاقاً</strong> ولا يمتلك أي سيرفر لتخزين بيانات المستخدمين. محادثاتك، مفاتيحك، وأكوادك تُحفظ محلياً فقط داخل جهازك عبر (LocalStorage). <strong className="text-neutral-100">انعدام تام لقواعد البيانات = انعدام مخاطر تسريب البيانات</strong>.
            </p>
          </div>
          <div dir="ltr" className="text-[11px] text-teal-400/90 font-mono pt-3 border-t border-neutral-800/80 text-left">
            • 100% Client-Side Storage • No Remote DB
          </div>
        </div>

        {/* Card 3: انعدام تخزين الصور والملفات ومبدأ منع التجسس */}
        <div className="p-4 rounded-2xl bg-[#121214] border border-neutral-800 hover:border-emerald-500/40 transition-all space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs sm:text-sm">
              <ShieldCheck className="w-4 h-4 shrink-0 text-cyan-400" />
              <span>
                3. لا تخزين للصور والملفات ولا تجسس{" "}
                <span dir="ltr" className="inline-block">(Zero Spyware)</span>
              </span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              عند رفع أي ملف أو صورة أو كود برمجي، تتم المعالجة في الذاكرة المؤقتة اللحظية (In-Memory Processing) داخل متصفحك أو عبر اتصال مشفر ينتهي بانتهاء الطلب. <strong className="text-neutral-100">لا نحتفظ بنسخة من أي صورة أو ملف، ولا نستخدم أي أدوات تجسس أو تتبع أو إعلانات مخفية</strong>.
            </p>
          </div>
          <div dir="ltr" className="text-[11px] text-cyan-400/90 font-mono pt-3 border-t border-neutral-800/80 text-left">
            • Zero Retention • No File Storage • Anti-Spyware
          </div>
        </div>

        {/* Card 4: تشغيل الأكواد الحية بمكتبات حقيقية ونماذج متعددة */}
        <div className="p-4 rounded-2xl bg-[#121214] border border-neutral-800 hover:border-emerald-500/40 transition-all space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs sm:text-sm">
              <Cpu className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>4. تشغيل حقيقي للأكواد وحزم NPM ومحركات عالمية</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              توفير استوديو تشغيل حي متكامل يحاكي بيئة VS Code مع دعم استيراد وتثبيت حزم <strong className="text-neutral-100">NPM الحقيقية</strong>، تشغيل <strong className="text-neutral-100">React وNode.js</strong> داخل المتصفح، والربط مع أقوى محركات الذكاء الاصطناعي (Gemini, Claude, DeepSeek, OpenAI) دون الحاجة لخوادم وسيطة.
            </p>
          </div>
          <div dir="ltr" className="text-[11px] text-emerald-400/90 font-mono pt-3 border-t border-neutral-800/80 text-left">
            • Live Browser Sandbox • NPM Imports • Multi-Engine AI
          </div>
        </div>

      </div>

      {/* Founder Signature & National Identity Footer */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#161618] border border-emerald-500/30 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-right shadow-inner">
        <div className="flex flex-col sm:flex-row items-center gap-3.5">
          <BrandLogo size="md" />
          <div>
            <div className="font-extrabold text-xs text-neutral-100 flex items-center gap-2 justify-center sm:justify-start flex-wrap">
              <span>المؤسس والمطور الرئيسي</span>
              <span dir="ltr" className="text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-[#00E676] font-bold border border-emerald-500/30">
                FGOM21 Founder
              </span>
            </div>
            <p className="text-[11px] text-neutral-300 mt-1">
              <strong className="text-neutral-100">محمد يوسف (Mohammed Yousef)</strong> — مبرمج ومطور ويب شامل | هاوي وباحث أمن سيبراني 🇸🇦
            </p>
          </div>
        </div>

        <div className="shrink-0 whitespace-nowrap text-[11px] sm:text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/30 px-4 py-2 rounded-xl font-sans flex items-center gap-2 justify-center">
          <span>🇸🇦</span>
          <span>فخر البرمجة السعودية — FGOM21 AI</span>
        </div>
      </div>
    </div>
  );
};
