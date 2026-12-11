<div dir="rtl">

# 🚀 FGOM21 AI – المنصة الذكية لهندسة البرمجيات والمطورين العرب

> **بيئة تطوير برمجية متكاملة (IDE & AI Studio) تجمع بين المحادثة التفاعلية، استوديو الأكواد الحي (VS Code Simulator)، الوكيل البرمجي الذاتي (Autonomous Agent Builder)، فاحص الأمان وفق معايير OWASP، ومسار إطلاق التطبيقات الشامل.**

---

## 🌟 نظرة عامة

منصة **FGOM21 AI** هي مشروع عربي رائد في مجال الذكاء الاصطناعي وهندسة البرمجيات، صممه وتطوره المطور **محمد يوسف (Mohammed Yousef / FGOM21)** بهدف توفير بيئة ويب عربية متكاملة تتيح للمطورين والمهندسين العرب كتابة وتعديل ومعاينة واختبار البرمجيات في مكان واحد، دون الحاجة للتنقل بين الأدوات المختلفة، وبأمان ومعمارية خصوصية مطلقة (**Zero-Database Architecture**).

---

## 🔥 المزايا والخصائص الرئيسية

- 🤖 **محرك ذكاء اصطناعي متعدد المزودات (Multi-Provider AI Engine):**
  - دعم المحرك السحابي المدمج المجاني.
  - دعم 8 مزودات عالمية بمفاتيحك الخاصة (`Google Gemini 3.8/3.6`, `OpenAI ChatGPT GPT-4o/o1`, `DeepSeek V3/R1`, `Groq LPU Llama 3.3`, `Anthropic Claude 3.5 Sonnet`, `OpenRouter`, `Cloudflare Workers AI`).
- 🖥️ **استوديو الأكواد الحي (FGOM21 VS Code Studio Simulator):**
  - محرر كود متعدد الملفات يتيح المعاينة الحية المباشرة (Live Preview Sandbox) وتطبيق تعديلات الذكاء الاصطناعي بنقرة واحدة.
- ⚡ **الوكيل البرمجي الذاتي (FGOM21 Autonomous Agent Builder):**
  - بناء وتوليد مشاريع ويب وتطبيقات كاملة متجاوبة (`HTML/CSS/JS`) خلال ثوانٍ معدودة.
- 🚀 **المسار الشامل لإطلاق التطبيقات (Full App Lifecycle Engine - 5 Stages):**
  - توليد وثيقة المتطلبات (PRD)، مخطط قواعد البيانات (SQL Schema)، نظام المصادقة (JWT Auth)، ودليل النشر الشامل لأبل ستور وقوقل بلاي.
- 🛡️ **فاحص الأمان وجودة الأكواد (OWASP Security Audit & Arcjet Shield):**
  - فحص أمني دقيق لثغرات SQLi و XSS وحظر البوتات وتحديد معدل الاستهلاك عبر درع **Arcjet** ومكتبة **Helmet**.
- 🔍 **مفتش ومحلل مستودعات GitHub المباشر (GitHub Repository Inspector):**
  - فحص وتحليل أي مستودع مفتوح المصدر على GitHub وتوليد التقرير المعماري.
- 📁 **رفع وتحليل المرفقات والمستندات (Smart File Upload Carousel):**
  - شريط عرض أفقياً يتسع لـ 50 ملفاً أو صورة تصميم للتحليل الفوري (UI-to-Code).
- 🔒 **معمارية الخصوصية المطلقة (Zero-Database Architecture):**
  - بياناتك ومفاتيحك تُحفظ محلياً في متصفحك (`LocalStorage`) ولا يتم تتبعك أو الاحتفاظ بأكوادك في قواعد بيانات سحابية.

---

## 🛠️ التقنيات والمكتبات المستخدمة

- **الواجهة الأمامية (Frontend):** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, ESBuild.
- **الخادم والأمان (Backend & Security):** Node.js, Express, Helmet, `@arcjet/node` (Rate Limiting, Shield, Bot Detection).
- **التجميع والتشغيل (Bundling & Runtime):** ESBuild CommonJS Bundle (`dist/server.cjs`), Express Listener on `0.0.0.0:3001` & `0.0.0.0:5500`.

---

## 💻 المتطلبات التشغيلية

- **Node.js:** إصدار v18.0.0 أو أحدث.
- **npm** أو **pnpm** أو **yarn**.
- **مفتاح Google Gemini API** (اختياري، يضاف في الإعدادات أو في ملف `.env`).

---

## ⚙️ التشغيل المحلي (Local Setup)

1. **استنسخ المستودع:**
   ```bash
   git clone https://github.com/Mn121212/FGOM-21_AI.git
   cd FGOM-21_AI
   ```

2. **ثبّت الاعتماديات:**
   ```bash
   npm install
   ```

3. **أنشئ ملف `.env` المحلي (اختياري):**
   ```env
   PORT=3001
   APP_URL="http://localhost:3001"
   ARCJET_KEY="ajkey_01m5jbehn5enz834kme0xwq2t2"
   GEMINI_API_KEY="AIzaSy..."
   ```

4. **شغّل الخادم والمنصة:**
   ```bash
   # تشغيل وضع التطوير
   npm run dev

   # أو بناء وتشغيل النسخة الإنتاجية
   npm run build
   node dist/server.cjs
   ```

5. **افتح الرابط في المتصفح:**
   - **الموقع الرئيسي:** [http://localhost:3001/](http://localhost:3001/)
   - **مسار بورت 5500:** [http://localhost:5500/FGOM21-AI/](http://localhost:5500/FGOM21-AI/)

---

## ☁️ الاستضافة على Railway

يستخدم النشر ثلاثة خدمات: التطبيق كخدمة عامة، وn8n وOpenVSCode كخدمتين خاصتين لا يمكن الوصول إليهما إلا عبر التطبيق. أضف مجلد `FGOM21-AI` كمجلد جذر للمشروع في Railway، وأنشئ الخدمات التالية:

1. **التطبيق:** ابنِ باستخدام `Dockerfile` الموجود، وأنشئ له النطاق العام الوحيد.
2. **n8n:** استخدم صورة `n8nio/n8n`، وأضف قرصاً دائماً إلى `/home/node/.n8n`.
3. **OpenVSCode:** ابنِ باستخدام `hosting/railway/vscode.Dockerfile`، وأضف قرصاً دائماً إلى `/workspace`.

في خدمة التطبيق، اضبط `VSCODE_PROXY_HOST` و`N8N_PROXY_HOST` على النطاقين الخاصين للخدمتين، واضبط المنفذين على منفذي الخدمة الداخليين (عادةً `3000` لـ OpenVSCode و`5678` لـ n8n). اضبط `VSCODE_CONNECTION_TOKEN` على التطبيق وOpenVSCode بالقيمة العشوائية القوية نفسها، ولا تضعها في Git. أبقِ n8n وOpenVSCode دون نطاقات عامة.

في خدمة n8n، اضبط `N8N_PATH=/FGOM21-AI/n8n/` و`N8N_PROXY_HOPS=1`، واجعل `N8N_EDITOR_BASE_URL` و`WEBHOOK_URL` يشيران إلى نطاق التطبيق العام متبوعاً بـ`/FGOM21-AI/n8n/`. بعد إنشاء النطاق العام للتطبيق، تكون الروابط:

- التطبيق: `https://<نطاق-التطبيق>/FGOM21-AI/`
- n8n: `https://<نطاق-التطبيق>/FGOM21-AI/n8n/`
- OpenVSCode: `https://<نطاق-التطبيق>/FGOM21-AI/vscode`

ينشئ Railway النطاق بعد ربط الحساب ونشر الخدمات؛ لذلك لا يمكن تحديد الروابط النهائية مسبقاً. تحقّق من التكلفة الحالية للخطة والأقراص الدائمة قبل النشر.

---

## 📁 بنية ومجلدات المشروع

```text
FGOM21-AI/
├── public/                     # الأصول العامة والشعارات وحزم الأيقونات
│   ├── assets/                 # شعارات المنصة الرسمية
│   └── robots.txt              # قواعد مفهرسات البحث
├── src/                        # الشفرة المصدرية للواجهة الأمامية
│   ├── components/             # النوافذ والمودالات والمكونات الرئيسية
│   │   ├── AutonomousAgentModal.tsx     # الوكيل البرمجي الذاتي
│   │   ├── CodeSandboxModal.tsx         # استوديو VS Code الحي
│   │   ├── FullAppLifecycleModal.tsx    # مسار إطلاق التطبيقات
│   │   ├── ProjectDatabaseAssistant.tsx # مساعد قواعد البيانات
│   │   ├── SecurityAuditModal.tsx       # فاحص الأمان OWASP
│   │   ├── GitHubInspectorModal.tsx     # مفتش مستودعات جيت هب
│   │   └── SettingsModal.tsx            # مفاتيح الذكاء والقصة والخصوصية
│   ├── utils/                  # أدوات المساعدة والتشفير والتخزين المحلي
│   ├── App.tsx                 # الحاوية الرئيسية للتطبيق
│   └── main.tsx                # نقطة الانطلاق مع ErrorBoundary
├── server.ts                   # خادم Node.js / Express المدمج مع درع Arcjet
├── dist/                       # حزمة الإنتاج المجمعة (server.cjs)
├── package.json                # التبعيات والسكربتات
└── README.md                   # التوثيق الرسمي للمشروع
```

---

## 🔒 الخصوصية والأمان

- **حفظ المفاتيح:** جميع مفاتيح API (Gemini, ChatGPT, DeepSeek, Claude) تُحفظ في `LocalStorage` المتصفح الخاص بك فقط.
- **الحماية السحابية:** حماية خادم Express عبر درع **Arcjet** للحد من الهجمات التكرارية والفيضانية، ورؤوس **Helmet** لمنع هجمات XSS و Clickjacking و MIME Sniffing.

---

## 👨‍💻 المؤسس والمطور

- **تطوير وإخراج:** **محمد (Mohammed / FGOM21)**
</div>
