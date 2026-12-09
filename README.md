<div align="center">
<img width="1916" height="868" alt="image" src="https://github.com/user-attachments/assets/a8a97266-62aa-4cc7-85ad-adb877e099d5" />

# 🚀 FGOM21 AI – Intelligent Software Engineering & Security Platform

**An all-in-one AI IDE & Security Workspace combining interactive coding, a Live VS Code Simulator, an Autonomous Agent Builder, an OWASP Security Auditor, and a Full App Lifecycle Engine.**

🌐 **[Launch Live Platform](https://fgom21-ai-7jgc.onrender.com/)** | 🇸🇦 **[النسخة العربية أدناه](#-fgom21-ai--المنصة-الذكية-لهندسة-البرمجيات-والمطورين-العرب)**

</div>

---

## 🌟 Overview

**FGOM21 AI** is an AI software engineering platform designed and developed by **Mohammed (FGOM21)**. It provides developers and engineers with a unified web-based environment to write, preview, audit, and build software in one place—without switching between multiple tools—powered by a **Zero-Database Architecture** focused on privacy.

---

## 🔥 Key Features

- 🤖 **Multi-Provider AI Engine:**
  - Built-in free cloud engine ready to use out of the box.
  - Supports 8+ global AI providers using your own API keys (`Google Gemini`, `OpenAI GPT-4o/o1`, `DeepSeek V3/R1`, `Groq LPU Llama 3.3`, `Anthropic Claude 3.5 Sonnet`, `Mistral AI`, `OpenRouter`, `Cloudflare Workers AI`).
- 🖥️ **Live Code Studio (VS Code Simulator):**
  - Multi-file code editor with an instant **Live Preview Sandbox** and one-click AI code edits.
- ⚡ **Autonomous Agent Builder:**
  - Generate complete, responsive web apps and projects (`HTML/CSS/JS/React`) from a single prompt.
- 🚀 **Full App Lifecycle Engine (5 Stages):**
  - Generate Product Requirements Documents (PRD), SQL database schemas, JWT authentication flows, and deployment guides for the App Store and Google Play.
- 🛡️ **OWASP Security Audit & Arcjet Shield:**
  - Scan code and URLs for vulnerabilities such as SQL injection, XSS, path traversal, and exposed secrets. Arcjet provides bot protection and rate limiting, with Helmet security headers.
- 🔍 **GitHub Repository Inspector:**
  - Analyze public GitHub repositories and generate architectural reports.
- 📁 **Smart File Upload Carousel:**
  - Upload up to 50 project files or UI design screenshots for analysis and UI-to-code generation.
- 🔒 **Zero-Database Privacy Architecture:**
  - Chats, code, and API keys are stored locally in your browser (`LocalStorage`); the application does not use a cloud database to store them.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, ESBuild.
- **Backend & Security:** Node.js, Express, Helmet, `@arcjet/node` (rate limiting, shield, and bot detection).
- **Bundling & Runtime:** ESBuild CommonJS bundle (`dist/server.cjs`), Express listeners on `0.0.0.0:3001` and `0.0.0.0:5500`.

---

## 💻 Prerequisites

- **Node.js:** v18.0.0 or higher.
- **npm**, **pnpm**, or **yarn**.
- **Google Gemini API key** (optional; can be added in the UI settings or in `.env`).

---

## ⚙️ Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/FGOM21/FGOM-21_AI.git
   cd FGOM-21_AI
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create a local `.env` file (optional):**
   ```env
   PORT=3001
   APP_URL="http://localhost:3001"
   ARCJET_KEY="your_arcjet_key_here"
   GEMINI_API_KEY="your_gemini_api_key_here"
   ```

4. **Run the application:**
   ```bash
   # Development mode
   npm run dev

   # Production build and run
   npm run build
   node dist/server.cjs
   ```

5. **Open in your browser:**
   - Main App: [http://localhost:3001/](http://localhost:3001/)
   - Port 5500 Path: [http://localhost:5500/FGOM21-AI/](http://localhost:5500/FGOM21-AI/)

---

## 📁 Project Structure

```text
FGOM21-AI/
├── public/                     # Static assets, logos, and icons
│   ├── assets/                 # Official platform branding
│   └── robots.txt              # Search engine crawler rules
├── src/                        # Frontend source code
│   ├── components/             # Core modals and workspace modules
│   │   ├── AutonomousAgentModal.tsx     # Autonomous Agent Builder
│   │   ├── CodeSandboxModal.tsx         # Live VS Code Simulator
│   │   ├── FullAppLifecycleModal.tsx    # App Lifecycle Engine
│   │   ├── ProjectDatabaseAssistant.tsx # Database Assistant
│   │   ├── SecurityAuditModal.tsx       # OWASP Security Auditor
│   │   ├── GitHubInspectorModal.tsx     # GitHub Repository Inspector
│   │   └── SettingsModal.tsx            # AI keys and privacy settings
│   ├── utils/                  # Helpers, encryption, and LocalStorage
│   ├── App.tsx                 # Main application container
│   └── main.tsx                # Entry point with ErrorBoundary
├── server.ts                   # Node.js / Express server with Arcjet Shield
├── dist/                       # Compiled production bundle (server.cjs)
├── package.json                # Dependencies and scripts
└── README.md                   # Project documentation
```

---

## 🔒 Privacy & Security

- **Local Key Storage:** API keys (Gemini, OpenAI, DeepSeek, Claude, and others) are saved exclusively in your browser's `LocalStorage`.
- **Server Protection:** The Express server is secured with Arcjet rate limiting and bot protection, plus Helmet headers for XSS, clickjacking, and MIME-sniffing protection.

---

## 👨‍💻 Founder & Developer

Created & Developed by: **Mohammed (FGOM21)**

---

<div dir="rtl">

# 🚀 FGOM21 AI – المنصة الذكية لهندسة البرمجيات والمطورين العرب

**بيئة تطوير برمجية متكاملة (IDE & AI Studio) تجمع بين المحادثة التفاعلية، واستوديو الأكواد الحي (VS Code Simulator)، والوكيل البرمجي الذاتي، وفاحص الأمان وفق معايير OWASP، ومسار إطلاق التطبيقات الشامل.**

🌐 **[إطلاق المنصة](https://fgom21-ai-7jgc.onrender.com/)** | 🇬🇧 **[English version above](#-fgom21-ai--intelligent-software-engineering--security-platform)**

---

## 🌟 نظرة عامة

منصة **FGOM21 AI** هي منصة لهندسة البرمجيات باستخدام الذكاء الاصطناعي، صممها وطوّرها **Mohammed (FGOM21)**. توفر للمطورين والمهندسين بيئة ويب موحدة لكتابة البرمجيات ومعاينتها وفحصها وبنائها في مكان واحد، مع معمارية **Zero-Database** تركّز على الخصوصية.

---

## 🔥 المزايا والخصائص الرئيسية

- 🤖 **محرك ذكاء اصطناعي متعدد المزودات:**
  - محرك سحابي مجاني مدمج وجاهز للاستخدام.
  - دعم أكثر من 8 مزودات عالمية باستخدام مفاتيح API الخاصة بك (`Google Gemini`, `OpenAI GPT-4o/o1`, `DeepSeek V3/R1`, `Groq LPU Llama 3.3`, `Anthropic Claude 3.5 Sonnet`, `Mistral AI`, `OpenRouter`, `Cloudflare Workers AI`).
- 🖥️ **استوديو الأكواد الحي (VS Code Simulator):**
  - محرر أكواد متعدد الملفات مع معاينة مباشرة وتطبيق تعديلات الذكاء الاصطناعي بنقرة واحدة.
- ⚡ **الوكيل البرمجي الذاتي:**
  - إنشاء تطبيقات ويب ومشاريع متجاوبة كاملة (`HTML/CSS/JS/React`) انطلاقاً من وصف واحد.
- 🚀 **المسار الشامل لإطلاق التطبيقات (5 مراحل):**
  - إنشاء وثائق المتطلبات (PRD)، ومخططات قواعد بيانات SQL، وتدفقات مصادقة JWT، وأدلة النشر إلى App Store وGoogle Play.
- 🛡️ **فاحص الأمان وفق OWASP ودرع Arcjet:**
  - فحص الشفرة والروابط بحثاً عن ثغرات مثل SQL injection وXSS وPath Traversal والأسرار المكشوفة. يوفر Arcjet الحماية من البوتات وتحديد معدل الطلبات، مع ترويسات الأمان من Helmet.
- 🔍 **مفتش مستودعات GitHub:**
  - تحليل المستودعات العامة على GitHub وإنشاء تقارير معمارية عنها.
- 📁 **رفع الملفات الذكي:**
  - رفع ما يصل إلى 50 ملفاً من ملفات المشروع أو صور التصاميم لتحليلها وتحويل واجهات المستخدم إلى كود.
- 🔒 **معمارية الخصوصية دون قاعدة بيانات:**
  - تُحفظ المحادثات والشفرة ومفاتيح API محلياً في متصفحك (`LocalStorage`)؛ ولا يستخدم التطبيق قاعدة بيانات سحابية لحفظها.

---

## 🛠️ التقنيات والمكتبات المستخدمة

- **الواجهة الأمامية:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, ESBuild.
- **الخادم والأمان:** Node.js, Express, Helmet, `@arcjet/node` (تحديد معدل الطلبات، والدرع الأمني، واكتشاف البوتات).
- **التجميع والتشغيل:** حزمة ESBuild بصيغة CommonJS (`dist/server.cjs`)، ومستمعا Express على `0.0.0.0:3001` و`0.0.0.0:5500`.

---

## 💻 المتطلبات التشغيلية

- **Node.js:** الإصدار v18.0.0 أو أحدث.
- **npm** أو **pnpm** أو **yarn**.
- **مفتاح Google Gemini API** (اختياري؛ يمكن إضافته من إعدادات الواجهة أو في ملف `.env`).

---

## ⚙️ التشغيل المحلي

1. **استنسخ المستودع:**
   ```bash
   git clone https://github.com/FGOM21/FGOM-21_AI.git
   cd FGOM-21_AI
   ```

2. **ثبّت الاعتماديات:**
   ```bash
   npm install
   ```

3. **أنشئ ملف `.env` محلياً (اختياري):**
   ```env
   PORT=3001
   APP_URL="http://localhost:3001"
   ARCJET_KEY="your_arcjet_key_here"
   GEMINI_API_KEY="your_gemini_api_key_here"
   ```

4. **شغّل التطبيق:**
   ```bash
   # وضع التطوير
   npm run dev

   # بناء وتشغيل نسخة الإنتاج
   npm run build
   node dist/server.cjs
   ```

5. **افتح التطبيق في المتصفح:**
   - التطبيق الرئيسي: [http://localhost:3001/](http://localhost:3001/)
   - مسار المنفذ 5500: [http://localhost:5500/FGOM21-AI/](http://localhost:5500/FGOM21-AI/)

---

## 📁 بنية المشروع

```text
FGOM21-AI/
├── public/                     # الملفات العامة والشعارات والأيقونات
│   ├── assets/                 # الهوية البصرية الرسمية للمنصة
│   └── robots.txt              # قواعد برامج فهرسة محركات البحث
├── src/                        # الشفرة المصدرية للواجهة الأمامية
│   ├── components/             # النوافذ والوحدات الرئيسية
│   │   ├── AutonomousAgentModal.tsx     # الوكيل البرمجي الذاتي
│   │   ├── CodeSandboxModal.tsx         # محاكي VS Code الحي
│   │   ├── FullAppLifecycleModal.tsx    # مسار إطلاق التطبيقات
│   │   ├── ProjectDatabaseAssistant.tsx # مساعد قواعد البيانات
│   │   ├── SecurityAuditModal.tsx       # فاحص الأمان وفق OWASP
│   │   ├── GitHubInspectorModal.tsx     # مفتش مستودعات GitHub
│   │   └── SettingsModal.tsx            # إعدادات مفاتيح الذكاء الاصطناعي والخصوصية
│   ├── utils/                  # أدوات مساعدة وتشفير وتخزين محلي
│   ├── App.tsx                 # الحاوية الرئيسية للتطبيق
│   └── main.tsx                # نقطة الدخول مع ErrorBoundary
├── server.ts                   # خادم Node.js / Express مع درع Arcjet
├── dist/                       # حزمة الإنتاج المجمعة (server.cjs)
├── package.json                # الاعتماديات والأوامر
└── README.md                   # توثيق المشروع
```

---

## 🔒 الخصوصية والأمان

- **حفظ المفاتيح محلياً:** تُحفظ مفاتيح API (Gemini وOpenAI وDeepSeek وClaude وغيرها) حصرياً في `LocalStorage` الخاص بمتصفحك.
- **حماية الخادم:** خادم Express محمي بواسطة Arcjet لتحديد معدل الطلبات ومكافحة البوتات، إضافةً إلى ترويسات Helmet للحماية من XSS وClickjacking وMIME Sniffing.

---

## 👨‍💻 المؤسس والمطور

تم الإنشاء والتطوير بواسطة: **Mohammed (FGOM21)**

</div>
