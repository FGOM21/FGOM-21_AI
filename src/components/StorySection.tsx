import React from "react";
import {
  Code2,
  ShieldCheck,
  User,
  Globe2,
  Sparkles,
  Award,
  Terminal,
  Compass,
} from "lucide-react";

interface StorySectionProps {
  language?: "ar" | "en";
}

const SaudiFlagSvg: React.FC = () => (
  <svg viewBox="0 0 24 16" className="w-4 h-3 rounded-[2px] inline-block shrink-0 shadow-xs" aria-label="Saudi Arabia">
    <rect width="24" height="16" fill="#006C35" rx="2" />
    <path d="M5.5 6.2h13M7 8.4h10M6 11.4h11.5l1.2-1.1" stroke="#FFFFFF" strokeWidth="1.25" strokeLinecap="round" fill="none" />
  </svg>
);

export const StorySection: React.FC<StorySectionProps> = ({ language = "ar" }) => {
  const isEn = language === "en";

  return (
    <div
      className={`w-full max-w-5xl mx-auto space-y-5 lg:space-y-6 font-sans ${
        isEn ? "text-left" : "text-right"
      }`}
      dir={isEn ? "ltr" : "rtl"}
    >
      {/* Personal Founder Hero Card — About Me Only */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-emerald-950/60 via-[#101216] to-neutral-950 border border-emerald-500/35 space-y-4 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
              <User className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-black text-white">
                  {isEn ? "Mohammed Yousef" : "محمد يوسف"}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold">
                  {isEn ? "Founder" : "المؤسس"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-700 text-neutral-200 text-[11px] font-bold">
                  {isEn ? "Age: 20" : "العمر: 20 سنة"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-emerald-300/90 font-semibold">
                {isEn
                  ? "Web Developer & Programmer • Cybersecurity Enthusiast"
                  : "مبرمج ومطوّر ويب • هاوي الأمن السيبراني"}
                <SaudiFlagSvg />
              </p>
            </div>
          </div>

          <span
            dir="ltr"
            className="w-fit px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 font-mono text-[11px] text-neutral-300 font-bold"
          >
            About the Founder
          </span>
        </div>

        <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed max-w-4xl">
          {isEn ? (
            <>
              Welcome! I&apos;m <strong className="text-white">Mohammed Yousef</strong>, a{" "}
              <strong className="text-emerald-300">20-year-old</strong> Saudi developer and the founder of this project. My passion for technology started early out of curiosity to understand how websites and systems work behind the scenes, evolving into a practical specialty in{" "}
              <strong className="text-white">Software &amp; Web Development</strong> alongside my continuous passion for{" "}
              <strong className="text-emerald-300">Cybersecurity</strong>.
            </>
          ) : (
            <>
              مرحباً بك! أنا <strong className="text-white">محمد يوسف</strong>، شاب سعودي عمري{" "}
              <strong className="text-emerald-300">20 سنة</strong>، مؤسس هذا المشروع. بدأ شغفي بعالم التقنية مبكراً من حب الاستطلاع لفهم كيف تعمل المواقع والأنظمة خلف الكواليس، وتحوّل هذا الشغف إلى تخصص عملي في{" "}
              <strong className="text-white">البرمجة وتطوير الويب</strong> إلى جانب هوايتي واهتمامي المستمر بمجال{" "}
              <strong className="text-emerald-300">الأمن السيبراني</strong>.
            </>
          )}
        </p>
      </div>

      {/* Quick Personal Identity Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#111115] border border-neutral-800 space-y-1">
          <div className="text-[11px] text-neutral-400">{isEn ? "Name" : "الاسم"}</div>
          <div className="text-sm font-extrabold text-white">
            {isEn ? "Mohammed Yousef" : "محمد يوسف"}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#111115] border border-neutral-800 space-y-1">
          <div className="text-[11px] text-neutral-400">{isEn ? "Age" : "العمر"}</div>
          <div className="text-sm font-extrabold text-emerald-300">
            {isEn ? "20 Years Old" : "20 سنة"}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#111115] border border-neutral-800 space-y-1">
          <div className="text-[11px] text-neutral-400">{isEn ? "Specialty" : "التخصص"}</div>
          <div className="text-sm font-extrabold text-cyan-300">
            {isEn ? "Web Development" : "البرمجة وتطوير الويب"}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#111115] border border-neutral-800 space-y-1">
          <div className="text-[11px] text-neutral-400">{isEn ? "Passion & Hobby" : "الهواية والشغف"}</div>
          <div className="text-sm font-extrabold text-amber-300">
            {isEn ? "Cybersecurity Enthusiast" : "هاوي الأمن السيبراني"}
          </div>
        </div>
      </div>

      {/* Detailed Personal Profile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
        {/* Card 1: Web Development */}
        <div className="p-5 rounded-2xl bg-[#121216] border border-neutral-800 hover:border-emerald-500/40 transition-colors space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-sm">
              <Code2 className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Specialty: Software & Web Development" : "التخصص: البرمجة وتطوير الويب"}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed">
              {isEn
                ? "I specialize in engineering full-stack web applications from modern Frontend interfaces to Backend servers and APIs. I care deeply about user experience details, speed, and crafting clean, responsive interfaces that work seamlessly across desktop and mobile."
                : "أركز في تخصصي على هندسة وبناء تطبيقات الويب الكاملة من الواجهة الأمامية (Frontend) وحتى الخادم وواجهات البرمجة (Backend & APIs). أهتم بأدق تفاصيل تجربة المستخدم، سرعة الأداء، وتصميم واجهات عصرية نظيفة تعمل بسلاسة على الجوال والكمبيوتر."}
            </p>
          </div>
          <div className="pt-3 border-t border-neutral-800/80 flex flex-wrap gap-1.5" dir="ltr">
            {["React", "TypeScript", "Node.js", "HTML / CSS", "UI/UX"].map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-mono text-emerald-300"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Card 2: Cybersecurity */}
        <div className="p-5 rounded-2xl bg-[#121216] border border-neutral-800 hover:border-cyan-500/40 transition-colors space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-400 font-extrabold text-sm">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Hobby: Cybersecurity & Web Protection" : "الهواية: الأمن السيبراني وحماية الويب"}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed">
              {isEn
                ? "As a cybersecurity enthusiast, I enjoy studying how to protect web applications, identify vulnerabilities before they happen, and apply modern security standards such as OWASP, security headers, and encryption — writing every line of code with a security-first mindset."
                : "كهاوٍ للأمن السيبراني، أستمتع بدراسة كيفية حماية تطبيقات الويب، اكتشاف نقاط الضعف البرمجية قبل حدوثها، وفهم معايير الأمان الحديثة مثل OWASP وترويسات الحماية والتشفير. هذا الشغف يجعلني أكتب كل سطر كود بعقلية أمنية واعية."}
            </p>
          </div>
          <div className="pt-3 border-t border-neutral-800/80 flex flex-wrap gap-1.5" dir="ltr">
            {["Web Security", "OWASP", "Secure Coding", "Encryption"].map((topic) => (
              <span
                key={topic}
                className="px-2.5 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-[11px] font-mono text-cyan-300"
              >
                {topic}
              </span>
            ))}
          </div>
        </div>

        {/* Card 3: Young Founder Journey */}
        <div className="p-5 rounded-2xl bg-[#121216] border border-neutral-800 hover:border-violet-500/40 transition-colors space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-violet-400 font-extrabold text-sm">
              <Award className="w-4 h-4 shrink-0" />
              <span>{isEn ? "My Journey as a Young Founder (20)" : "رحلتي كمؤسس شاب (20 سنة)"}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed">
              {isEn
                ? "I believe age is never a barrier to building real, impactful tech products. I rely on continuous self-learning, daily experimentation, and solving real-world engineering challenges step by step while constantly sharpening my software craftsmanship."
                : "أؤمن أن العمر ليس عائقاً أمام بناء مشاريع تقنية حقيقية ومؤثرة. أعتمد على التعلم الذاتي المستمر، التجربة اليومية، وحل المشكلات البرمجية الواقعية خطوة بخطوة، مع الحرص على تطوير مهاراتي باستمرار في هندسة البرمجيات وتطوير المنتجات الرقمية."}
            </p>
          </div>
          <div className="pt-3 border-t border-neutral-800/80 text-[11px] text-violet-300 font-semibold flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" />
            <span>
              {isEn ? "Continuous Self-Learning • Hands-On Execution" : "تعلم ذاتي مستمر • شغف بالتنفيذ العملي"}
            </span>
          </div>
        </div>

        {/* Card 4: Vision & Ambition */}
        <div className="p-5 rounded-2xl bg-[#121216] border border-neutral-800 hover:border-amber-500/40 transition-colors space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-amber-400 font-extrabold text-sm">
              <Compass className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Ambition & Vision" : "طموحنا ورؤيتنا"}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed">
              {isEn
                ? "My goal is to deliver Arab-built tech products at a world-class standard of quality and craftsmanship, and to inspire young developers to innovate and build powerful tools with their own hands while pushing the boundaries of modern web engineering."
                : "هدفي هو تقديم أعمال تقنية عربية بمستوى عالمي في الجودة والاحترافية، وإلهام الشباب والمطورين العرب أن بإمكانهم ابتكار وبناء أدوات ومشاريع قوية بأيديهم، مع الاستمرار في التطور والابتكار في عالم البرمجة وتطوير الويب."}
            </p>
          </div>
          <div className="pt-3 border-t border-neutral-800/80 text-[11px] text-amber-300 font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span className="inline-flex items-center gap-1.5">
              <span>{isEn ? "Arab Tech Craftsmanship with Global Ambition" : "صناعة تقنية عربية بطموح عالمي"}</span>
              <SaudiFlagSvg />
            </span>
          </div>
        </div>
      </div>

      {/* Personal Signature Footer */}
      <div
        className={`p-4 sm:p-5 rounded-2xl bg-[#141418] border border-emerald-500/25 flex flex-col sm:flex-row items-center justify-between gap-3 text-center ${
          isEn ? "sm:text-left" : "sm:text-right"
        }`}
      >
        <div className="space-y-0.5">
          <div className="font-extrabold text-sm text-white">
            {isEn ? "Mohammed Yousef — Founder & Developer" : "محمد يوسف — المؤسس والمطور"}
          </div>
          <div className="text-xs text-neutral-400">
            {isEn
              ? "20 Years Old • Software & Web Development • Cybersecurity Enthusiast"
              : "20 سنة • البرمجة وتطوير الويب • هاوي الأمن السيبراني"}
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
          <Globe2 className="w-4 h-4" />
          <span className="inline-flex items-center gap-1.5">
            <span>{isEn ? "Saudi Arabia" : "المملكة العربية السعودية"}</span>
            <SaudiFlagSvg />
          </span>
        </div>
      </div>
    </div>
  );
};
