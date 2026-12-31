export type SeverityLevel = "critical" | "high" | "medium" | "low";

export interface StaticVulnerability {
  id: string;
  title: string;
  severity: SeverityLevel;
  owasp: string;
  cwe: string;
  lineNumber: number;
  lineSnippet: string;
  line: string;
  explanation: string;
  fixRecommendation: string;
  source: "static" | "ai";
}

export interface HybridAuditResult {
  score: number;
  grade: string;
  summary: string;
  vulnerabilities: StaticVulnerability[];
  optimizations: string[];
  fixedCode: string;
  mode: "hybrid-ai" | "guest-static";
}

interface ScannerRule {
  id: string;
  title: string;
  severity: SeverityLevel;
  owasp: string;
  cwe: string;
  pattern: RegExp;
  explanation: string;
  fixRecommendation: string;
}

const OWASP_RULES: ScannerRule[] = [
  // A03:2021 - Injection (SQLi)
  {
    id: "sqli-concat",
    title: "ثغرة حقن قواعد البيانات (SQL Injection)",
    severity: "critical",
    owasp: "OWASP A03:2021",
    cwe: "CWE-89",
    pattern:
      /(["'`])[^"'`]*\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b[^"'`]*\1\s*\+|`[^`]*\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b[^`]*\$\{[^}]+\}/i,
    explanation:
      "تم اكتشاف دمج مباشر لمتغيرات أو مدخلات مستخدم داخل استعلام SQL نصي. يتيح ذلك للمهاجم التلاعب ببنية الاستعلام وتسريب أو حذف قاعدة البيانات بالكامل.",
    fixRecommendation:
      "استخدم الاستعلامات المعلمية (Parameterized Queries / Prepared Statements) مثل db.query('SELECT * FROM users WHERE user = $1 AND pass = $2', [username, password]).",
  },
  // A03:2021 - Cross-Site Scripting (XSS)
  {
    id: "xss-dom-sink",
    title: "ثغرة حقن البرمجيات عبر المواقع (DOM XSS)",
    severity: "high",
    owasp: "OWASP A03:2021",
    cwe: "CWE-79",
    pattern:
      /\.(innerHTML|outerHTML)\s*(\+?=)|\bdangerouslySetInnerHTML\b|\bdocument\.write\s*\(|\bv-html\s*=/i,
    explanation:
      "استخدام دوال حقن HTML المباشر مع مدخلات غير معقّمة يسمح للمهاجم بحقن أكواد JavaScript خبيثة وسرقة جلسات المستخدمين (Cookies/Tokens).",
    fixRecommendation:
      "استبدل innerHTML بـ textContent أو createElement، أو عقّم المحتوى باستخدام مكتبة DOMPurify قبل عرضه في الواجهة.",
  },
  // A02:2021 - Cryptographic Failures / Hardcoded Secrets
  {
    id: "hardcoded-secret",
    title: "تسريب مفاتيح سرية أو كلمات مرور داخل الكود (Hardcoded Secret)",
    severity: "critical",
    owasp: "OWASP A02:2021",
    cwe: "CWE-798",
    pattern:
      /(\b(SECRET_KEY|API_KEY|GEMINI_API_SECRET|PRIVATE_KEY|ACCESS_TOKEN|AUTH_TOKEN|JWT_SECRET|DB_PASS|PASSWORD)\b\s*[:=]\s*["'`][^"'`]{4,}["'`])|(\b(token|password|secret|apiKey)\b\s*:\s*["'`][^"'`]{6,}["'`])|(AIza[0-9A-Za-z\-_]{12,}|sk-[0-9A-Za-z]{16,}|ghp_[0-9A-Za-z]{20,})/i,
    explanation:
      "تضمين مفاتيح API أو كلمات مرور أو توكنات سرية بشكل نصي ثابت داخل الشيفرة يعرّضها للكشف الفوري في المستودعات العامة أو متصفح المستخدم.",
    fixRecommendation:
      "انقل جميع الأسرار إلى متغيرات البيئة (process.env.SECRET_KEY) واستخدم التوقيع المشفر (JWT) بدلاً من القيم الثابتة، وتأكد من إضافة .env إلى .gitignore.",
  },
  // A01:2021 - Broken Access Control / Path Traversal
  {
    id: "path-traversal",
    title: "ثغرة اختراق المسارات وقراءة ملفات النظام (Path Traversal)",
    severity: "high",
    owasp: "OWASP A01:2021",
    cwe: "CWE-22",
    pattern:
      /(path\.(join|resolve)\s*\([^)]*(req\.(query|params|body)|fileName|filePath|userInput)|\b(fs\.readFile|fs\.readFileSync|res\.sendFile)\s*\([^)]*(req\.|filePath|fileName)|\.\.[/\\])/i,
    explanation:
      "تمرير اسم ملف قادم من المستخدم مباشرة إلى دوال نظام الملفات دون التحقق من المسار يسمح باستخدام ../ لقراءة ملفات حساسة في الخادم مثل /etc/passwd أو .env.",
    fixRecommendation:
      "استخدم path.basename() لتجريد المسار، ثم تحقق من أن المسار النهائي يبدأ فعلياً بمجلد الملفات المسموح عبر resolvedPath.startsWith(allowedDir).",
  },
  // A05:2021 - Unsafe Code Execution (eval / Function / exec)
  {
    id: "unsafe-eval-exec",
    title: "تنفيذ أوامر أو شيفرة غير آمن (Remote Code / Command Execution)",
    severity: "critical",
    owasp: "OWASP A05:2021",
    cwe: "CWE-95",
    pattern:
      /\b(eval\s*\(|new\s+Function\s*\(|child_process\.exec\s*\(|execSync\s*\()/i,
    explanation:
      "استدعاء eval() أو new Function() أو child_process.exec() يفتح باباً مباشراً لتنفيذ أوامر عشوائية على الخادم أو المتصفح (RCE / Command Injection).",
    fixRecommendation:
      "تجنب eval تماماً، واستبدل exec() بـ execFile() مع تمرير المعاملات كمصفوفة ثابتة بدون تفعيل shell.",
  },
  // A05:2021 - Security Misconfiguration (SSL / Wildcard CORS)
  {
    id: "insecure-tls-cors",
    title: "إعدادات أمان ضعيفة (تعطيل SSL أو CORS مفتوح)",
    severity: "medium",
    owasp: "OWASP A05:2021",
    cwe: "CWE-295",
    pattern:
      /(rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["'`]0["'`]|Access-Control-Allow-Origin["'`]?\s*[:,]\s*["'`]\*["'`])/i,
    explanation:
      "تعطيل التحقق من شهادات SSL/TLS أو فتح CORS لجميع النطاقات (*) يعرّض الاتصال لهجمات الوسيط (MITM) وسرقة البيانات الحساسة.",
    fixRecommendation:
      "أبقِ التحقق من شهادات SSL مفعّلاً دائماً، وحدد النطاقات الموثوقة فقط في إعدادات CORS.",
  },
  // Gitleaks - Cloud & Private Key Leaks
  {
    id: "gitleaks-cloud-keys",
    title: "تسريب مفتاح سحابي أو مفتاح خاص (Gitleaks Secret Leak)",
    severity: "critical",
    owasp: "OWASP A02:2021",
    cwe: "CWE-798",
    pattern:
      /(AKIA[0-9A-Z]{16}|sk_live_[0-9a-zA-Z]{16,}|xox[baprs]-[0-9a-zA-Z-]{10,}|github_pat_[0-9a-zA-Z_]{20,}|-----BEGIN\s+(?:RSA|EC|DSA|OPENSSH|PGP)?\s*PRIVATE KEY-----)/,
    explanation:
      "اكتشف محرك Gitleaks مفتاحاً سحابياً حقيقياً (AWS / Stripe / Slack / GitHub PAT / Private Key) مضمّناً داخل الكود.",
    fixRecommendation:
      "أزل المفتاح فوراً، قم بتدويره (Revoke & Rotate) من لوحة المزوّد، وخزّنه حصراً في متغيرات البيئة الآمنة.",
  },
  // Mozilla no-unsanitized - DOM XSS (insertAdjacentHTML / javascript: URI)
  {
    id: "mozilla-no-unsanitized",
    title: "حقن DOM غير معقّم أو رابط javascript: (Mozilla No-Unsanitized)",
    severity: "high",
    owasp: "OWASP A03:2021",
    cwe: "CWE-79",
    pattern:
      /(\.insertAdjacentHTML\s*\(|javascript\s*:\s*|href\s*=\s*["']?\s*\+\s*\w+)/i,
    explanation:
      "استخدام insertAdjacentHTML أو تمرير رابط غير مفحوص (قد يبدأ بـ javascript:) يسمح بتنفيذ سكربتات خبيثة مباشرة في المتصفح.",
    fixRecommendation:
      "استخدم DOMPurify.sanitize() لتعقيم أي HTML ديناميكي، وتحقق من أن الروابط تبدأ حصراً بـ https:// أو http://.",
  },
  // Ruff / Bandit - Python Command Injection & Unsafe Deserialization
  {
    id: "ruff-bandit-python",
    title: "ثغرة تنفيذ أوامر أو فك تسلسل غير آمن في بايثون (Ruff / Bandit)",
    severity: "critical",
    owasp: "OWASP A03:2021",
    cwe: "CWE-78",
    pattern:
      /(subprocess\.\w+\s*\([^)]*shell\s*=\s*True|\bos\.system\s*\(|\bpickle\.loads?\s*\(|\byaml\.load\s*\((?!.*SafeLoader))/i,
    explanation:
      "استخدام subprocess مع shell=True أو os.system أو pickle.loads أو yaml.load غير الآمن يتيح تنفيذ أوامر عشوائية على السيرفر (RCE).",
    fixRecommendation:
      "استخدم subprocess.run([...], shell=False) مع مصفوفة معاملات، واستبدل yaml.load بـ yaml.safe_load، وتجنب pickle للبيانات غير الموثوقة.",
  },
  // ESLint Security - ReDoS & Prototype Pollution
  {
    id: "eslint-security-proto-redos",
    title: "ثغرة تلوث النموذج الأولي أو ReDoS (ESLint Security)",
    severity: "high",
    owasp: "OWASP A08:2021",
    cwe: "CWE-1321",
    pattern:
      /(__proto__|constructor\.prototype|new\s+RegExp\s*\(\s*(?:req\.|input|user|query|param))/i,
    explanation:
      "التعديل على __proto__ يعرّض التطبيق لتلوث الكائنات (Prototype Pollution)، وبناء RegExp من مدخلات المستخدم يسبب هجوم ReDoS لتجميد السيرفر.",
    fixRecommendation:
      "استخدم Object.create(null) أو Map بدلاً من الكائنات العادية للمفاتيح الديناميكية، ولا تمرّر مدخلات المستخدم مباشرة إلى new RegExp().",
  },
  // Semgrep OWASP - Weak Cryptography (MD5 / SHA1)
  {
    id: "semgrep-weak-crypto",
    title: "خوارزمية تشفير أو تجزئة ضعيفة (MD5 / SHA1)",
    severity: "medium",
    owasp: "OWASP A02:2021",
    cwe: "CWE-327",
    pattern:
      /(createHash\s*\(\s*["'`](md5|sha1)["'`]\s*\)|hashlib\.(md5|sha1)\s*\()/i,
    explanation:
      "خوارزميات MD5 وSHA1 مكسورة أمنياً ولا تصلح لتشفير كلمات المرور أو التواقيع الحساسة.",
    fixRecommendation:
      "استخدم SHA-256/SHA-512 للتحقق من السلامة، واستخدم Argon2 أو bcrypt أو scrypt لتجزئة كلمات المرور.",
  },
  // A09:2021 - Logging Sensitive Data
  {
    id: "sensitive-logging",
    title: "تسريب بيانات حساسة في سجلات التشغيل (Sensitive Data Logging)",
    severity: "low",
    owasp: "OWASP A09:2021",
    cwe: "CWE-532",
    pattern:
      /console\.(log|info|debug|warn)\s*\([^)]*(SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE)/i,
    explanation:
      "طباعة المفاتيح السرية أو كلمات المرور داخل console.log يؤدي إلى حفظها في سجلات المتصفح أو الخادم ويسهّل سرقتها.",
    fixRecommendation:
      "أزل طباعة أي مفاتيح أو كلمات مرور من السجلات، أو قم بإخفاء قيمتها (Masking) قبل التسجيل.",
  },
];

export function calculateSecurityScore(vulns: StaticVulnerability[]): {
  score: number;
  grade: string;
} {
  let score = 100;
  for (const v of vulns) {
    if (v.severity === "critical") score -= 28;
    else if (v.severity === "high") score -= 18;
    else if (v.severity === "medium") score -= 10;
    else score -= 5;
  }
  score = Math.max(5, Math.min(100, score));
  const grade =
    score >= 90 ? "A" : score >= 75 ? "B" : score >= 55 ? "C" : score >= 35 ? "D" : "F";
  return { score, grade };
}

/**
 * Deterministic Static Analysis Engine (OWASP Top 10)
 * Runs synchronously in the browser with zero network dependency.
 */
export function runStaticSecurityScan(code: string): StaticVulnerability[] {
  const lines = code.split(/\r?\n/);
  const findings: StaticVulnerability[] = [];
  const seen = new Set<string>();

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }

    for (const rule of OWASP_RULES) {
      if (rule.pattern.test(rawLine)) {
        const dedupeKey = `${rule.id}:${idx + 1}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        findings.push({
          id: `${rule.id}-L${idx + 1}`,
          title: rule.title,
          severity: rule.severity,
          owasp: rule.owasp,
          cwe: rule.cwe,
          lineNumber: idx + 1,
          lineSnippet: trimmed.slice(0, 140),
          line: `السطر ${idx + 1}: ${trimmed.slice(0, 90)}`,
          explanation: rule.explanation,
          fixRecommendation: rule.fixRecommendation,
          source: "static",
        });
      }
    }
  });

  return findings;
}

export function stripCodeComments(code: string): string {
  return code
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("//"))
    .map((line) => line.replace(/\/\*[\s\S]*?\*\//g, "").trimEnd())
    .join("\n")
    .replace(/^\s*\n+/, "")
    .trim();
}

/**
 * Deterministic Patcher for Guest Demo Mode (Zero-API Fallback)
 */
export function generateDeterministicPatchedCode(
  code: string,
  findings: StaticVulnerability[]
): string {
  if (findings.length === 0) {
    return stripCodeComments(code);
  }

  let patched = stripCodeComments(code);

  // Patch SQLi concatenation pattern
  if (findings.some((f) => f.id.startsWith("sqli-concat"))) {
    patched = patched.replace(
      /const\s+query\s*=\s*["'`]SELECT\s+\*\s+FROM\s+users\s+WHERE\s+user\s*=\s*['"]\s*\+\s*username\s*\+\s*['"]\s+AND\s+pass\s*=\s*['"]\s*\+\s*password\s*\+\s*['"]['"`];?/i,
      `// [OWASP A03:2021 Fixed] استخدام استعلام معلمي آمن لمنع حقن SQL\n  const query = "SELECT id, role, password_hash FROM users WHERE user = $1 LIMIT 1";`
    );
    patched = patched.replace(
      /await\s+db\.query\(\s*query\s*\)/i,
      `await db.query(query, [username])`
    );
  }

  // Patch Hardcoded Secrets
  if (findings.some((f) => f.id.startsWith("hardcoded-secret"))) {
    patched = patched.replace(
      /token\s*:\s*["'`][^"'`]+["'`]/gi,
      `token: process.env.JWT_SECRET /* [OWASP A02:2021 Fixed] مفتاح من متغيرات البيئة */`
    );
    patched = patched.replace(
      /(const|let|var)\s+(GEMINI_API_SECRET|API_KEY|SECRET_KEY)\s*=\s*["'`][^"'`]+["'`];?/gi,
      `// [OWASP A02:2021 Fixed] قراءة المفتاح من متغيرات البيئة الآمنة\n$1 $2 = process.env.$2 || "";`
    );
  }

  // Patch DOM XSS innerHTML
  if (findings.some((f) => f.id.startsWith("xss-dom-sink"))) {
    patched = patched.replace(
      /document\.getElementById\(([^)]+)\)\.innerHTML\s*\+=\s*[^;]+;/gi,
      `// [OWASP A03:2021 Fixed] استخدام textContent الآمن لمنع XSS\n  const itemEl = document.createElement("div");\n  itemEl.className = "item";\n  itemEl.textContent = String(userInput ?? "");\n  document.getElementById($1)?.appendChild(itemEl);`
    );
  }

  // Patch Path Traversal
  if (findings.some((f) => f.id.startsWith("path-traversal"))) {
    patched = patched.replace(
      /const\s+filePath\s*=\s*path\.join\(__dirname,\s*['"]public['"],\s*fileName\);?/i,
      `// [OWASP A01:2021 Fixed] منع اختراق المسارات عبر basename والتحقق من المجلد المسموح\n  const safeName = path.basename(String(fileName || ""));\n  const publicDir = path.resolve(__dirname, "public");\n  const filePath = path.resolve(publicDir, safeName);\n  if (!filePath.startsWith(publicDir + path.sep)) {\n    return res.status(403).send("Access denied");\n  }`
    );
  }

  // Patch Sensitive Logging
  if (findings.some((f) => f.id.startsWith("sensitive-logging"))) {
    patched = patched.replace(
      /console\.(log|info|debug|warn)\s*\([^)]*(SECRET|TOKEN|PASSWORD|API_KEY)[^)]*\);?/gi,
      `// [OWASP A09:2021 Fixed] تم إزالة طباعة البيانات السرية في السجلات`
    );
  }

  return stripCodeComments(patched);
}

export function buildMarkdownReport(
  languageLabel: string,
  result: HybridAuditResult
): string {
  const dateStr = new Date().toLocaleString("ar-SA");
  const lines: string[] = [
    `# 🛡️ تقرير الفحص الأمني — FGOM21 AI (OWASP Audit)`,
    ``,
    `- **التاريخ:** ${dateStr}`,
    `- **اللغة:** ${languageLabel}`,
    `- **تقييم الأمان:** ${result.score}/100 (Grade ${result.grade})`,
    `- **وضع الفحص:** ${result.mode === "hybrid-ai" ? "هجين (Static Engine + AI)" : "وضع التجربة الحية (Deterministic Static Engine)"}`,
    `- **عدد الثغرات المكتشفة:** ${result.vulnerabilities.length}`,
    ``,
    `## الملخص التنفيذي`,
    result.summary,
    ``,
    `## الثغرات المكتشفة`,
  ];

  if (result.vulnerabilities.length === 0) {
    lines.push(`لم يتم اكتشاف أي ثغرات أمنية حرجة.`);
  } else {
    result.vulnerabilities.forEach((v, idx) => {
      lines.push(
        `### ${idx + 1}. ${v.title}`,
        `- **التصنيف:** ${v.owasp} | **${v.cwe}**`,
        `- **الخطورة:** ${v.severity.toUpperCase()}`,
        `- **رقم السطر:** ${v.lineNumber}`,
        `- **السطر المصاب:** \`${v.lineSnippet}\``,
        `- **الشرح:** ${v.explanation}`,
        `- **الحل المقترح:** ${v.fixRecommendation}`,
        ``
      );
    });
  }

  lines.push(`## الكود المصحح والآمن`, "```", result.fixedCode, "```");
  return lines.join("\n");
}
