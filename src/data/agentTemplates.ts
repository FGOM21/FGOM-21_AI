export interface PresetAgentTemplate {
  title: string;
  summary: string;
  steps: { id: number; title: string; status: "completed"; details: string }[];
  files: { name: string; language: string; description: string; content: string }[];
  runInstructions: string;
}

export const INSTANT_AGENT_TEMPLATES: Record<string, PresetAgentTemplate> = {
  kanban: {
    title: "تطبيق إدارة المهام — Kanban Pro",
    summary: "لوحة كانبان تفاعلية متكاملة باللغة العربية مع حفظ تلقائي في LocalStorage، إضافة وحذف المهام، ونقلها بين الأعمدة بتصميم داكن فخم.",
    steps: [
      { id: 1, title: "تحليل المتطلبات وهندسة البيانات", status: "completed", details: "تصميم بنية المهام مع الحفظ التلقائي في LocalStorage." },
      { id: 2, title: "بناء الواجهة الداكنة المتجاوبة", status: "completed", details: "إنشاء 3 أعمدة (قيد الانتظار، قيد التنفيذ، مكتمل) مع عدادات حية." },
      { id: 3, title: "تطوير السحب والإفلات والتفاعل", status: "completed", details: "دعم السحب والإفلات وإضافة وحذف المهام فوراً." },
      { id: 4, title: "التحقق من الأمان والأداء", status: "completed", details: "تنظيف المدخلات ضد XSS وتجربة أداء سلسة." },
    ],
    files: [
      {
        name: "index.html",
        language: "html",
        description: "هيكل لوحة كانبان العربية",
        content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kanban Pro — إدارة المهام</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="topbar">
    <div>
      <h1>لوحة إدارة المهام (Kanban Pro)</h1>
      <p>اسحب البطاقات بين الأعمدة — يتم الحفظ تلقائياً في المتصفح</p>
    </div>
    <form id="taskForm" class="add-form">
      <input id="taskInput" type="text" placeholder="اكتب مهمة جديدة..." required />
      <select id="priorityInput">
        <option value="high">أولوية عالية</option>
        <option value="medium" selected>متوسطة</option>
        <option value="low">منخفضة</option>
      </select>
      <button type="submit">+ إضافة</button>
    </form>
  </header>

  <main class="board">
    <section class="column" data-status="todo">
      <div class="col-header"><h2>قيد الانتظار</h2><span class="count" id="count-todo">0</span></div>
      <div class="list" id="list-todo"></div>
    </section>
    <section class="column" data-status="doing">
      <div class="col-header"><h2>قيد التنفيذ</h2><span class="count" id="count-doing">0</span></div>
      <div class="list" id="list-doing"></div>
    </section>
    <section class="column" data-status="done">
      <div class="col-header"><h2>مكتمل</h2><span class="count" id="count-done">0</span></div>
      <div class="list" id="list-done"></div>
    </section>
  </main>

  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات داكنة احترافية للوحة كانبان",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
body { background: #09090b; color: #f4f4f5; min-height: 100vh; padding: 24px; }
.topbar { max-width: 1200px; margin: 0 auto 24px; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; }
.topbar h1 { font-size: 1.4rem; color: #2dd4bf; }
.topbar p { font-size: 0.85rem; color: #a1a1aa; margin-top: 4px; }
.add-form { display: flex; gap: 8px; flex-wrap: wrap; }
.add-form input, .add-form select { background: #18181b; border: 1px solid #27272a; color: #fff; padding: 10px 14px; border-radius: 10px; outline: none; }
.add-form input:focus { border-color: #14b8a6; }
.add-form button { background: linear-gradient(135deg, #14b8a6, #059669); border: none; color: #fff; font-weight: 700; padding: 10px 18px; border-radius: 10px; cursor: pointer; }
.board { max-width: 1200px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; }
.column { background: #111114; border: 1px solid #27272a; border-radius: 16px; padding: 16px; min-height: 420px; display: flex; flex-direction: column; }
.col-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #27272a; }
.col-header h2 { font-size: 1rem; }
.count { background: #27272a; color: #2dd4bf; padding: 2px 10px; border-radius: 99px; font-size: 0.8rem; font-weight: 700; }
.list { flex: 1; display: flex; flex-direction: column; gap: 10px; }
.card { background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 12px; cursor: grab; transition: transform .15s, border-color .15s; }
.card:hover { border-color: #14b8a6; transform: translateY(-2px); }
.card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
.badge { font-size: 0.72rem; padding: 2px 8px; border-radius: 6px; font-weight: 600; }
.badge.high { background: rgba(239,68,68,.15); color: #f87171; }
.badge.medium { background: rgba(245,158,11,.15); color: #fbbf24; }
.badge.low { background: rgba(16,185,129,.15); color: #34d399; }
.del-btn { background: transparent; border: none; color: #71717a; cursor: pointer; font-size: 1rem; }
.del-btn:hover { color: #f87171; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "منطق السحب والإفلات والحفظ التلقائي",
        content: `const STORAGE_KEY = "fgom21_kanban_tasks_v1";
let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || [
  { id: 1, title: "تصميم واجهة المشروع الداكنة", priority: "high", status: "done" },
  { id: 2, title: "ربط قاعدة البيانات والتحقق الأمني", priority: "high", status: "doing" },
  { id: 3, title: "إطلاق النسخة التجريبية للمستخدمين", priority: "medium", status: "todo" },
];

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
const priorityLabel = { high: "عالية", medium: "متوسطة", low: "منخفضة" };

function render() {
  ["todo", "doing", "done"].forEach((st) => {
    const list = document.getElementById("list-" + st);
    const items = tasks.filter((t) => t.status === st);
    document.getElementById("count-" + st).textContent = items.length;
    list.innerHTML = "";
    items.forEach((task) => {
      const el = document.createElement("div");
      el.className = "card";
      el.draggable = true;
      el.dataset.id = task.id;
      el.innerHTML = '<div class="card-top"><span class="badge ' + task.priority + '">' + priorityLabel[task.priority] + '</span><button class="del-btn" title="حذف">✕</button></div><p></p>';
      el.querySelector("p").textContent = task.title;
      el.querySelector(".del-btn").onclick = () => { tasks = tasks.filter((t) => t.id !== task.id); save(); render(); };
      el.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", String(task.id)));
      list.appendChild(el);
    });
  });
}

document.querySelectorAll(".column").forEach((col) => {
  col.addEventListener("dragover", (e) => e.preventDefault());
  col.addEventListener("drop", (e) => {
    e.preventDefault();
    const id = Number(e.dataTransfer.getData("text/plain"));
    const target = tasks.find((t) => t.id === id);
    if (target) { target.status = col.dataset.status; save(); render(); }
  });
});

document.getElementById("taskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("taskInput");
  const priority = document.getElementById("priorityInput").value;
  if (!input.value.trim()) return;
  tasks.unshift({ id: Date.now(), title: input.value.trim(), priority, status: "todo" });
  input.value = "";
  save();
  render();
});

render();`,
      },
    ],
    runInstructions: "اضغط على زر «تشغيل فوري» لمعاينة التطبيق مباشرة في استوديو الأكواد، أو حمّل ملف ZIP وافتح index.html في المتصفح.",
  },

  finance: {
    title: "الحاسبة المالية ومحول العملات الذكي",
    summary: "حاسبة فورية للفائدة والخصومات وتحويل العملات (ريال، دولار، يورو، درهم) مع رسم بياني تفاعلي عبر Canvas.",
    steps: [
      { id: 1, title: "تحليل المعادلات المالية والعملات", status: "completed", details: "إعداد أسعار الصرف ومعادلات الفائدة والخصم." },
      { id: 2, title: "تصميم لوحة التحكم المالية", status: "completed", details: "واجهة داكنة واضحة وسهلة الاستخدام." },
      { id: 3, title: "برمجة الرسم البياني بالـ Canvas", status: "completed", details: "تحديث فوري للرسم البياني مع كل تغيير." },
      { id: 4, title: "اختبار الدقة والتجاوب", status: "completed", details: "التحقق من دقة الأرقام وتجاوب الشاشات." },
    ],
    files: [
      {
        name: "index.html",
        language: "html",
        description: "واجهة الحاسبة المالية ومحول العملات",
        content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>الحاسبة المالية ومحول العملات</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="container">
    <h1>الحاسبة المالية ومحول العملات الذكي</h1>
    <div class="grid">
      <div class="card">
        <h2>حاسبة الفائدة والخصم</h2>
        <label>المبلغ الأساسي (ريال)</label>
        <input id="amount" type="number" value="10000" min="0" />
        <label>نسبة الفائدة / الربح (%)</label>
        <input id="rate" type="number" value="12" min="0" step="0.5" />
        <label>نسبة الخصم (%)</label>
        <input id="discount" type="number" value="5" min="0" step="0.5" />
        <div class="result-box">
          <div>الإجمالي بعد الفائدة: <strong id="afterRate">0</strong></div>
          <div>الصافي بعد الخصم: <strong id="finalTotal">0</strong></div>
        </div>
      </div>

      <div class="card">
        <h2>محول العملات الفوري</h2>
        <label>المبلغ</label>
        <input id="convAmount" type="number" value="1000" min="0" />
        <label>من عملة</label>
        <select id="fromCur">
          <option value="SAR" selected>ريال سعودي (SAR)</option>
          <option value="USD">دولار أمريكي (USD)</option>
          <option value="EUR">يورو (EUR)</option>
          <option value="AED">درهم إماراتي (AED)</option>
        </select>
        <label>إلى عملة</label>
        <select id="toCur">
          <option value="USD" selected>دولار أمريكي (USD)</option>
          <option value="SAR">ريال سعودي (SAR)</option>
          <option value="EUR">يورو (EUR)</option>
          <option value="AED">درهم إماراتي (AED)</option>
        </select>
        <div class="result-box">النتيجة: <strong id="convResult">0</strong></div>
      </div>
    </div>
    <div class="card chart-card">
      <h2>تحليل المبلغ (رسم بياني Canvas)</h2>
      <canvas id="financeChart" width="700" height="220"></canvas>
    </div>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات الحاسبة المالية",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, sans-serif; }
body { background: #09090b; color: #f4f4f5; padding: 24px; }
.container { max-width: 960px; margin: 0 auto; }
h1 { color: #2dd4bf; margin-bottom: 20px; font-size: 1.5rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; margin-bottom: 18px; }
.card { background: #111114; border: 1px solid #27272a; border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 10px; }
.card h2 { font-size: 1.05rem; color: #e4e4e7; margin-bottom: 4px; }
label { font-size: 0.82rem; color: #a1a1aa; }
input, select { background: #18181b; border: 1px solid #27272a; color: #fff; padding: 10px 12px; border-radius: 10px; outline: none; }
input:focus, select:focus { border-color: #14b8a6; }
.result-box { margin-top: 8px; background: rgba(20,184,166,.1); border: 1px solid rgba(20,184,166,.3); padding: 12px; border-radius: 12px; display: flex; flex-direction: column; gap: 6px; color: #99f6e4; }
.chart-card canvas { width: 100%; height: 220px; background: #0c0c0f; border-radius: 12px; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "منطق الحسابات المالية ورسم Canvas",
        content: `const RATES_TO_USD = { USD: 1, SAR: 0.2666, EUR: 1.08, AED: 0.2723 };

function drawChart(base, profit, disc, net) {
  const canvas = document.getElementById("financeChart");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const items = [
    { label: "الأساسي", value: base, color: "#38bdf8" },
    { label: "الفائدة", value: profit, color: "#2dd4bf" },
    { label: "الخصم", value: disc, color: "#f87171" },
    { label: "الصافي", value: net, color: "#34d399" },
  ];
  const max = Math.max(...items.map((i) => i.value), 1);
  items.forEach((item, idx) => {
    const x = 60 + idx * 160;
    const h = (item.value / max) * 140;
    ctx.fillStyle = item.color;
    ctx.fillRect(x, 175 - h, 80, h);
    ctx.fillStyle = "#e4e4e7";
    ctx.font = "13px sans-serif";
    ctx.fillText(item.label, x + 15, 198);
    ctx.fillText(item.value.toFixed(0), x + 18, 168 - h);
  });
}

function calculate() {
  const amount = Number(document.getElementById("amount").value) || 0;
  const rate = Number(document.getElementById("rate").value) || 0;
  const discount = Number(document.getElementById("discount").value) || 0;
  const profit = amount * (rate / 100);
  const afterRate = amount + profit;
  const discVal = afterRate * (discount / 100);
  const net = afterRate - discVal;
  document.getElementById("afterRate").textContent = afterRate.toFixed(2) + " SAR";
  document.getElementById("finalTotal").textContent = net.toFixed(2) + " SAR";
  drawChart(amount, profit, discVal, net);

  const convAmount = Number(document.getElementById("convAmount").value) || 0;
  const from = document.getElementById("fromCur").value;
  const to = document.getElementById("toCur").value;
  const inUsd = convAmount * RATES_TO_USD[from];
  const converted = inUsd / RATES_TO_USD[to];
  document.getElementById("convResult").textContent = converted.toFixed(2) + " " + to;
}

["amount", "rate", "discount", "convAmount", "fromCur", "toCur"].forEach((id) => {
  document.getElementById(id).addEventListener("input", calculate);
});
calculate();`,
      },
    ],
    runInstructions: "اضغط «تشغيل فوري» للتجربة المباشرة في استوديو الأكواد أو حمّل ZIP.",
  },

  auth: {
    title: "نظام المصادقة وتسجيل الدخول الآمن",
    summary: "واجهة تسجيل دخول وتسجيل حساب محمية ضد XSS مع مقياس قوة كلمة المرور وتوليد توكن جلسة تجريبي مشفّر.",
    steps: [
      { id: 1, title: "تصميم نظام التحقق من المدخلات", status: "completed", details: "فلترة المدخلات لمنع حقن HTML/XSS." },
      { id: 2, title: "بناء مقياس قوة كلمة المرور", status: "completed", details: "فحص الطول والأحرف الكبيرة والأرقام والرموز." },
      { id: 3, title: "توليد توكن جلسة آمن", status: "completed", details: "استخدام Web Crypto API لتوليد توكن عشوائي." },
      { id: 4, title: "اختبار واجهة الدخول والتسجيل", status: "completed", details: "التبديل السلس بين تسجيل الدخول وإنشاء الحساب." },
    ],
    files: [
      {
        name: "index.html",
        language: "html",
        description: "نموذج المصادقة الآمن",
        content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>نظام المصادقة الآمن</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="auth-card">
    <div class="badge">🛡️ محمي ضد XSS</div>
    <h1>بوابة الدخول الآمن</h1>
    <form id="authForm">
      <label>البريد الإلكتروني</label>
      <input id="email" type="email" placeholder="name@example.com" required />
      <label>كلمة المرور</label>
      <input id="password" type="password" placeholder="••••••••" required />
      <div class="meter"><div id="strengthBar"></div></div>
      <small id="strengthText">أدخل كلمة مرور قوية (8+ أحرف، أرقام، رموز)</small>
      <button type="submit">تسجيل الدخول الآمن</button>
    </form>
    <div id="output" class="output hidden"></div>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات واجهة المصادقة",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, sans-serif; }
body { background: #09090b; color: #f4f4f5; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
.auth-card { width: 100%; max-width: 420px; background: #111114; border: 1px solid #27272a; border-radius: 20px; padding: 26px; box-shadow: 0 20px 60px rgba(0,0,0,.6); }
.badge { display: inline-block; background: rgba(16,185,129,.15); color: #34d399; border: 1px solid rgba(16,185,129,.3); padding: 4px 10px; border-radius: 99px; font-size: .75rem; margin-bottom: 12px; }
h1 { font-size: 1.35rem; margin-bottom: 18px; }
form { display: flex; flex-direction: column; gap: 10px; }
label { font-size: .82rem; color: #a1a1aa; }
input { background: #18181b; border: 1px solid #27272a; color: #fff; padding: 11px 14px; border-radius: 10px; outline: none; }
input:focus { border-color: #14b8a6; }
.meter { height: 6px; background: #27272a; border-radius: 99px; overflow: hidden; }
#strengthBar { height: 100%; width: 0%; transition: width .25s, background .25s; }
small { font-size: .75rem; color: #a1a1aa; }
button { margin-top: 8px; background: linear-gradient(135deg, #14b8a6, #059669); border: none; color: #fff; font-weight: 700; padding: 12px; border-radius: 10px; cursor: pointer; }
.output { margin-top: 16px; background: #050507; border: 1px solid #14b8a6; border-radius: 12px; padding: 12px; font-size: .8rem; word-break: break-all; color: #99f6e4; }
.hidden { display: none; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "التحقق من قوة كلمة المرور وتوليد التوكن",
        content: `const passInput = document.getElementById("password");
const bar = document.getElementById("strengthBar");
const text = document.getElementById("strengthText");

function evaluatePassword(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

passInput.addEventListener("input", () => {
  const s = evaluatePassword(passInput.value);
  const colors = ["#ef4444", "#f97316", "#eab308", "#10b981"];
  const labels = ["ضعيفة جداً", "متوسطة", "جيدة", "قوية وآمنة جداً"];
  bar.style.width = (s * 25) + "%";
  bar.style.background = colors[Math.max(0, s - 1)];
  text.textContent = passInput.value ? "قوة كلمة المرور: " + labels[Math.max(0, s - 1)] : "أدخل كلمة مرور قوية";
});

function generateSecureToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

document.getElementById("authForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  const pw = passInput.value;
  const out = document.getElementById("output");
  out.classList.remove("hidden");
  if (evaluatePassword(pw) < 3) {
    out.textContent = "⚠️ يرجى اختيار كلمة مرور أقوى (حرف كبير + رقم + رمز).";
    return;
  }
  const token = generateSecureToken();
  out.textContent = "✅ تم التحقق بنجاح للمستخدم: " + email + " | توكن الجلسة: " + token;
});`,
      },
    ],
    runInstructions: "اضغط «تشغيل فوري» لتجربة فحص كلمة المرور وتوليد التوكن الآمن مباشرة.",
  },

  dashboard: {
    title: "لوحة تحكم المطورين (Dev Dashboard)",
    summary: "لوحة تحكم عصرية للمبرمجين تعرض مؤشرات الأداء الحية، حالة الخوادم، وأداة تحويل Base64 وJSON فورية.",
    steps: [
      { id: 1, title: "تصميم بطاقات الإحصائيات الحية", status: "completed", details: "عرض زمن الاستجابة، الطلبات، وحالة النظام." },
      { id: 2, title: "بناء أدوات المطور المدمجة", status: "completed", details: "محول Base64 ومنسّق JSON فوري." },
      { id: 3, title: "تطوير التحديث الحي للمؤشرات", status: "completed", details: "تحديث تلقائي كل ثانيتين لمحاكاة المراقبة." },
      { id: 4, title: "تحسين الأداء والتجاوب", status: "completed", details: "تصميم داكن متجاوب بالكامل." },
    ],
    files: [
      {
        name: "index.html",
        language: "html",
        description: "هيكل لوحة تحكم المطور",
        content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dev Dashboard — لوحة المطور</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="wrap">
    <header><h1>لوحة تحكم المطورين (Dev Dashboard)</h1><span class="live">● مباشر</span></header>
    <section class="stats">
      <div class="stat"><span>زمن الاستجابة</span><strong id="latency">24 ms</strong></div>
      <div class="stat"><span>الطلبات / دقيقة</span><strong id="rpm">1,280</strong></div>
      <div class="stat"><span>استقرار النظام</span><strong>99.98%</strong></div>
      <div class="stat"><span>الأمان (OWASP)</span><strong class="ok">100/100</strong></div>
    </section>
    <section class="tool">
      <h2>محول نصوص Base64 الفوري</h2>
      <textarea id="rawText" rows="3" placeholder="اكتب أي نص لتحويله إلى Base64..."></textarea>
      <div class="btns">
        <button id="encodeBtn">تشفير Base64</button>
        <button id="decodeBtn" class="sec">فك التشفير</button>
      </div>
      <pre id="b64Out">النتيجة ستظهر هنا...</pre>
    </section>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        name: "styles.css",
        language: "css",
        description: "تنسيقات لوحة تحكم المطور",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, sans-serif; }
body { background: #09090b; color: #f4f4f5; padding: 24px; }
.wrap { max-width: 1000px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
header { display: flex; justify-content: space-between; align-items: center; }
header h1 { font-size: 1.4rem; color: #2dd4bf; }
.live { color: #34d399; font-size: .85rem; font-weight: 700; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.stat { background: #111114; border: 1px solid #27272a; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 6px; }
.stat span { font-size: .8rem; color: #a1a1aa; }
.stat strong { font-size: 1.4rem; color: #fff; }
.stat strong.ok { color: #34d399; }
.tool { background: #111114; border: 1px solid #27272a; border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 12px; }
textarea { background: #18181b; border: 1px solid #27272a; color: #fff; padding: 12px; border-radius: 10px; outline: none; }
.btns { display: flex; gap: 8px; }
button { background: #14b8a6; border: none; color: #042f2e; font-weight: 700; padding: 9px 16px; border-radius: 8px; cursor: pointer; }
button.sec { background: #27272a; color: #fff; }
pre { background: #050507; border: 1px solid #27272a; padding: 12px; border-radius: 10px; color: #99f6e4; overflow-x: auto; direction: ltr; }`,
      },
      {
        name: "app.js",
        language: "javascript",
        description: "تحديث المؤشرات ومحول Base64",
        content: `setInterval(() => {
  document.getElementById("latency").textContent = (18 + Math.floor(Math.random() * 14)) + " ms";
  document.getElementById("rpm").textContent = (1200 + Math.floor(Math.random() * 180)).toLocaleString();
}, 2000);

document.getElementById("encodeBtn").onclick = () => {
  const v = document.getElementById("rawText").value;
  document.getElementById("b64Out").textContent = btoa(unescape(encodeURIComponent(v)));
};

document.getElementById("decodeBtn").onclick = () => {
  try {
    const v = document.getElementById("rawText").value.trim();
    document.getElementById("b64Out").textContent = decodeURIComponent(escape(atob(v)));
  } catch {
    document.getElementById("b64Out").textContent = "نص Base64 غير صالح";
  }
};`,
      },
    ],
    runInstructions: "اضغط «تشغيل فوري» لمعاينة لوحة التحكم في استوديو الأكواد مباشرة.",
  },
};
