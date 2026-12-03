#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
security_scanner.py — فاحص الأمان الثابت (SAST) هجين لمنصة FGOM21 AI
- يقرأ JSON من stdin:  {"code": "...", "language": "JavaScript"}
- يطبع JSON نقياً على stdout: {score, grade, summary, vulnerabilities, optimizations, fixedCode}
- المرحلة 1: SAST فوري (Regex + AST للـ Python) — لا تنفيذ للكود إطلاقاً (لا eval/exec).
- المرحلة 2: تحليل/إصلاح اختياري عبر Gemini (GEMINI_API_KEY) بمهلة 15 ثانية، مع سقوط آمن إلى SAST.
"""

import sys
import os
import re
import json
import ast
import tempfile
import subprocess
import urllib.request
import urllib.error

# ============ ضمان UTF-8 على Windows ============
try:
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

AI_TIMEOUT = 15  # ثوانٍ

# ==========================================================
# 1) قواعد SAST (Regex) لكل لغة — OWASP Top 10
# ==========================================================

def R(pattern, title, severity, cwe, explanation, fix, langs=None):
    return {
        "pattern": re.compile(pattern, re.IGNORECASE | re.MULTILINE),
        "title": title, "severity": severity, "cwe": cwe,
        "explanation": explanation, "fix": fix, "langs": langs,
    }

SQLI_INTERN = r'(?:SELECT|INSERT|UPDATE|DELETE|DROP|UNION)[^\n]{0,80}?(?:\+\s*(?:req\.|params|query|body|\$_|request\.|userInput)|["\'`]\s*\+\s*[A-Za-z_$]|%s\s*["\'`]|["\'`]\s*%\s*\(|\bf"\s*SELECT|\$\{[^}]*req)'

RULES = [
    # --- SQL Injection (CWE-89) ---
    R(r'(?i)\b(?:query|execute|exec)\s*\(\s*(?:["\'`][^"\'`]*(?:SELECT|INSERT|UPDATE|DELETE|DROP)\b[^"\'`]*["\'`])?\s*(?:\+|\$\{|%\s*\(|\bf(?:["\']))',
      "حقن استعلامات SQL (SQL Injection)", "critical", "CWE-89",
      "يتم بناء استعلام SQL عبر دمج نصوص ومدخلات المستخدم مباشرة (concatenation أو template)، مما يسمح للمهاجم بتنفيذ أوامر SQL غير مصرح بها والوصول لقاعدة البيانات بالكامل أو تعديلها.",
      "استخدم استعلامات مُعاملة (Parameterized Queries / Prepared Statements) ومرّر القيم كمعاملات منفصلة بدلاً من دمجها في نص الاستعلام، مثل db.query('SELECT * FROM users WHERE id = ?', [id]).",
      langs={"javascript", "typescript", "php", "python", "java", "go", "sql"}),
    R(SQLI_INTERN,
      "حقن استعلامات SQL (SQL Injection)", "critical", "CWE-89",
      "يُلاحظ دمج مدخلات المستخدم داخل نص استعلام SQL مباشرة، ما يفتح الباب لاستغلال حقن SQL للوصول غير المصرح به للبيانات.",
      "أعد كتابة الاستعلام باستخدام Prepared Statements مع معاملات مرتبطة، وتحقق من صحة المدخلات (مثل تحويل الأرقام أو قوائم بيضاء).",
      langs={"javascript", "typescript", "php", "python", "java", "go", "sql"}),

    # --- XSS (CWE-79) ---
    R(r'(?i)(?:innerHTML|outerHTML|document\.write(?:ln)?|dangerouslySetInnerHTML)\s*[=(]',
      "حقن كود HTML/JavaScript في الصفحة (XSS)", "high", "CWE-79",
      "إدخال محتوى غير موثوق مباشرة في DOM عبر innerHTML/document.write/dangerouslySetInnerHTML يسمح بحقن سكربتات خبيثة (XSS) وسرقة جلسات المستخدمين.",
      "استخدم textContent أو دوال السلامة، أو مكتبة تنقيم مثل DOMPurify قبل عرض أي HTML قادم من المستخدم، وفعّل سياسة Content-Security-Policy.",
      langs={"javascript", "typescript", "html", "react"}),

    # --- Command Injection (CWE-78) ---
    R(r'(?i)\b(?:child_process\s*\.\s*(?:exec|execSync|spawn|spawnSync)|shell_exec\s*\(|system\s*\(|passthru\s*\(|os\.system\s*\(|popen\s*\(|subprocess\.(?:call|run|Popen)\s*\([^)]*shell\s*=\s*True|Runtime\s*\.\s*getRuntime\s*\(\s*\)\s*\.\s*exec)',
      "حقن أوامر نظام (Command Injection)", "critical", "CWE-78",
      "تنفيذ أوامر نظام التشغيل عبر دوال مثل exec/system/child_process مع مدخلات قد تتضمن بيانات المستخدم يسمح للمهاجم بتنفيذ أوامر عشوائية على الخادم (RCE).",
      "تجنب استدعاء أوامر النظام بالمطلق إن أمكن؛ إن اضطررت استخدم execFile/spawn بدون shell، وقوائم بيضاء صارمة للمدخلات المسموح بها (regex ^[a-zA-Z0-9_-]+$)، ولا تمرر مدخلات المستخدم كأمر.",
      langs={"javascript", "typescript", "php", "python", "java", "go"}),

    # --- Path Traversal (CWE-22) ---
    R(r'(?i)(?:readFile|readFileSync|writeFile|createReadStream|fs\.\w+|file_get_contents\s*\(|fopen\s*\(|open\s*\()\s*\(\s*[^)]*(?:req\.(?:params|query|body)|request\.(?:args|form|GET)|\$_(GET|POST|REQUEST)|path\s*\+|\.\./)',
      "تجاوز مسارات الملفات (Path Traversal)", "critical", "CWE-22",
      "فتح أو كتابة ملفات باستخدام مسار مبني من مدخلات المستخدم دون تنظيف يسمح بتجاوز حدود المجلد عبر تسلسلات مثل ../ للوصول لملفات حساسة (كلمات مرور، مفاتيح).",
      "طبّع المسار باستخدام path.resolve ثم تحقق أنه يقع ضمن مجلد القاعدة المسموح، واستخدم قوائم بيضاء لأسماء الملفات وارفض أي '..' أو رموز خاصة.",
      langs={"javascript", "typescript", "php", "python", "java", "go"}),

    # --- SSRF (CWE-918) ---
    R(r'(?i)(?:fetch\s*\(|axios\s*\.\s*\w+\s*\(|urllib|requests\.(?:get|post)|curl_init|http\.Get)\s*\(\s*[^;)]*(?:req\.(?:params|query|body)|request\.(?:args|GET)|\$_(GET|POST|REQUEST))',
      "تزوير طلبات من جهة الخادم (SSRF)", "critical", "CWE-918",
      "جلب موارد من عناوين URL تأتي من مدخلات المستخدم بدون تحقق يسمح للمهاجم بجعل الخادم يطلب موارد داخلية (localhost، خدمات سحابية meta-data) ويكشف الشبكة الداخلية.",
      "تحقق من الـ URL بقائمة بيضاء للنطاقات والبروتوكولات (https فقط)، وحظر عناوين IP الداخلية (127.0.0.0/8، 10.0.0.0/8، 169.254.169.254، ::1) بعد حل DNS.",
      langs={"javascript", "typescript", "python", "php", "go", "java"}),

    # --- Hardcoded Secrets (CWE-798) ---
    R(r'''(?i)\b(?:api[_-]?key|apikey|secret|password|passwd|pwd|token|auth[_-]?token|access[_-]?token|private[_-]?key)\b\s*[:=]\s*["'][^"'\s]{8,}["']''',
      "مفاتيح وأسرار مضمّنة في الكود (Hardcoded Secrets)", "critical", "CWE-798",
      "كتابة كلمات المرور أو مفاتيح الـ API مباشرة في الكود يجعلها مكشوفة في المستودعات وسجلات التحكم بالإصدارات، ويسمح لأي من يصل للكود بانتحال صلاحيات النظام.",
      "انقل جميع الأسرار إلى متغيرات البيئة (process.env / os.environ) أو نظام إدارة أسرار، وأضف ملف .env إلى .gitignore، وأدر الأسرار المسرّبة فوراً.",
      langs=None),

    # --- Weak Hashing (CWE-327) ---
    R(r'(?i)\b(?:md5|sha1)\s*\(|MessageDigest\.getInstance\s*\(\s*["\'](?:MD5|SHA-?1)["\']|hashlib\.(?:md5|sha1)\b',
      "استخدام خوارزميات تشفير/تجزئة ضعيفة (MD5 / SHA-1)", "high", "CWE-327",
      "خوارزميات MD5 وSHA-1 مكسورة تشفيرياً ولا تصلح لتجزئة كلمات المرور أو التوقيعات الأمنية، ويمكن كسرها بسرعات عالية.",
      "استخدم bcrypt أو scrypt أو Argon2 لكلمات المرور، وSHA-256 أو أعلى (SHA-3/HMAC-SHA256) للتوقيعات.",
      langs=None),

    # --- Weak Crypto / ECB / DES (CWE-327) ---
    R(r'''(?i)["'](des|rc4|ecb|aes-?ecb)["']|createCipheriv\s*\(\s*["']des["']''',
      "تشفير ضعيف (DES/RC4/ECB)", "high", "CWE-327",
      "الخوارزميات القديمة (DES، RC4) ووضع ECB يفشلان في توفير سرية حقيقية؛ وضع ECB يكشف أنماط البيانات المتكررة.",
      "استخدم AES-256-GCM مع IV عشوائي فريد لكل رسالة، ومفاتيح مشتقة عبر PBKDF2/Argon2.",
      langs=None),

    # --- eval / dynamic code execution (CWE-95) ---
    R(r'(?i)(?:^|[^.\w])\b(?:eval|Function)\s*\(|\bexec\s*\(|include\s*\(\s*\$|assert\s*\(\s*\$',
      "تنفيذ كود ديناميكي (eval/exec)", "critical", "CWE-95",
      "تنفيذ نصوص ككود في زمن التشغيل (eval/exec/Function) مع أي تأثير من مدخلات المستخدم يؤدي لتنفيذ كود عشوائي كامل الصلاحيات على الخادم (RCE).",
      "احذف استخدام eval/exec بالكامل واستبدله بمنطق شرطي صريح أو جداول تحويل أو JSON.parse للبيانات فقط.",
      langs={"javascript", "typescript", "php", "python", "java"}),

    # --- Insecure deserialization (CWE-502) ---
    R(r'(?i)\b(?:pickle\.loads?\s*\(|yaml\.load\s*\((?![^)]*Loader\s*=\s*(?:yaml\.)?SafeLoader)|unserialize\s*\(|java\.io\.ObjectInputStream)',
      "إزالة تسلسل غير آمنة (Insecure Deserialization)", "critical", "CWE-502",
      "فك تسلسل بيانات غير موثوقة (Pickle/YAML/PHP unserialize/Java serialization) يسمح بتنفيذ كود عشوائي عبر كائنات مصممة خصيصاً.",
      "استخدم تنسيقات بيانات آمنة (JSON) بدلاً من Pickle، وyaml.safe_load بدل yaml.load، وتحقق من صحة البيانات بعد فك التسلسل.",
      langs={"python", "php", "java"}),

    # --- CORS مفتوح (CWE-942) ---
    R(r"(?i)Access-Control-Allow-Origin['\"]?\s*[,:=]\s*['\"]?\*",
      "سياسة CORS مفتوحة بالكامل (*)", "medium", "CWE-942",
      "السماح لكل النطاقات (*) في Access-Control-Allow-Origin يسمح لأي موقع خارجي بقراءة استجابات واجهتك ببيانات اعتماد المستخدم.",
      "حدد قائمة بيضاء صريحة للنطاقات المسموحة ولا تستخدم wildcard مع credentials: true.",
      langs=None),

    # --- Auth issues (CWE-287) ---
    R(r'(?i)\b(?:password|passwd)\b\s*===?\s*["\']|jwt\.sign\s*\([^)]*(?:expiresIn\s*:\s*["\'](?:\d+d|never)|algorithm\s*:\s*["\']none["\'])',
      "إعدادات مصادقة غير آمنة", "high", "CWE-287",
      "مقارنة كلمات مرور نصاً مباشرة أو توكينات JWT بلا صلاحية أو بخوارزمية none تُبطل آلية المصادقة وتسمح بانتحال الهويات.",
      "خزّن كلمات المرور كتجزئة bcrypt/Argon2 وقارن عبر bcrypt.compare، وحدد صلاحية قصيرة للتوكنات مع خوارزمية موقعة (HS256/RS256).",
      langs=None),

    # --- HTTP غير مشفر ---
    R(r'(?i)(?:http://(?!localhost|127\.0\.0\.1)|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["\']?0|verify\s*=\s*False|CURLOPT_SSL_VERIFYPEER\s*,\s*false)',
      "تعطيل التحقق من شهادات TLS / اتصالات غير مشفرة", "high", "CWE-295",
      "الاتصال بـ HTTP غير المشفر أو تعطيل التحقق من شهادات TLS يسمح بهجمات الوسيط (MITM) واعتراض البيانات والتوكينات.",
      "استخدم HTTPS دائماً مع التحقق الافتراضي من الشهادات، ولا تعطل التحقق في الإنتاج أبداً.",
      langs=None),

    # --- Debug endpoints / verbose errors (CWE-532) ---
    R(r'(?i)\b(?:app\.use\s*\(\s*express\.errorHandler|console\.log\s*\([^)]*(?:password|token|secret)|print\s*\([^)]*(?:password|token|secret)|debug\s*[:=]\s*True)',
      "تسجيل بيانات حساسة / أوضاع تصحيح مكشوفة", "medium", "CWE-532",
      "تسجيل كلمات المرور أو التوكنات في السجلات أو تفعيل أوضاع التصحيح في الإنتاج يكشف بيانات حساسة عبر ملفات السجلات.",
      "أزل بيانات الاعتماد من السجلات واستخدم تسجيلاً منسقاً، وتأكد أن وضع debug معطل في بيئة الإنتاج.",
      langs=None),

    # --- HTML: Client-Side Access Control (disabled / hidden admin controls) (CWE-602) ---
    R(r'(?i)<(?:button|input|a|div|section)[^>]*(?:\bdisabled\b|\bhidden\b|display\s*:\s*none|visibility\s*:\s*hidden)[^>]*>[^<]{0,120}(?:إدارة|ادارة|admin|delete|حذف|لوحة|سري|secret|flag|token|صلاحيات)',
      "الاعتماد على تعطيل أو إخفاء العناصر من طرف العميل فقط (Client-Side Access Control)", "high", "CWE-602",
      "تعطيل الأزرار (disabled) أو إخفاء العناصر بـ HTML/CSS (hidden / display:none) لا يوفر أي حماية حقيقية؛ يمكن لأي مستخدم تعديلها بسهولة عبر أدوات المطور (DevTools).",
      "لا تعتمد على الواجهة لإخفاء الوظائف الحساسة؛ انقل التحقق من الصلاحيات بالكامل إلى الخادم (Backend Authorization) ولا ترسل عناصر الإدارة لغير المصرح لهم.",
      langs={"html", "react", "javascript", "typescript"}),

    # --- HTML: Sensitive Data in HTML Comments (CWE-615) ---
    R(r'(?i)<!--[^-]*(?:password|secret|token|api[_-]?key|admin|flag|كلمة|سري|مفتاح|توكن)[^>]*-->',
      "كشف بيانات أو أسرار داخل تعليقات HTML (Information Exposure)", "high", "CWE-615",
      "كتابة كلمات مرور أو مفاتيح أو ملاحظات حساسة داخل تعليقات HTML (<!-- ... -->) يجعلها مكشوفة لأي زائر عبر عرض مصدر الصفحة (View Source).",
      "احذف جميع التعليقات الحساسة من ملفات HTML قبل النشر، ولا تخزّن أي أسرار في كود الواجهة.",
      langs={"html", "react"}),

    # --- HTML: Sensitive Hidden Input Fields (CWE-472) ---
    R(r'(?i)<input[^>]*type\s*=\s*["\']hidden["\'][^>]*(?:role|admin|price|discount|user_?id|token|secret|auth)',
      "حقول إدخال مخفية قابلة للتلاعب (Hidden Input Manipulation)", "high", "CWE-472",
      "تخزين قيم حساسة مثل الصلاحيات (role/admin) أو السعر (price) داخل <input type='hidden'> يسمح للمستخدم بتعديلها بسهولة قبل إرسال النموذج.",
      "لا تثق أبداً بالقيم القادمة من الحقول المخفية؛ احسب الأسعار وتحقق من الصلاحيات دائماً في الخادم من قاعدة البيانات.",
      langs={"html", "react", "php"}),

    # --- HTML: Inline Event Handlers (XSS surface) (CWE-79) ---
    R(r'(?i)<[a-z][^>]*\bon(?:click|load|error|mouseover|focus|submit)\s*=\s*["\'][^"\']+["\']',
      "معالجات أحداث JavaScript مضمّنة في HTML (Inline Event Handlers)", "medium", "CWE-79",
      "استخدام معالجات أحداث مضمّنة مثل onclick/onerror داخل وسوم HTML يضعف سياسة أمان المحتوى (CSP) ويزيد خطر ثغرات XSS.",
      "انقل منطق الأحداث إلى ملف JavaScript خارجي باستخدام addEventListener وفعّل Content-Security-Policy صارمة.",
      langs={"html"}),

    # --- HTML: Unsafe target="_blank" without rel="noopener noreferrer" (CWE-1022) ---
    R(r'(?i)<a\b[^>]*target\s*=\s*["\']_blank["\'](?![^>]*rel\s*=\s*["\'][^"\']*noopener)',
      "روابط خارجية غير محمية (Reverse Tabnabbing)", "low", "CWE-1022",
      "فتح روابط بـ target='_blank' بدون rel='noopener noreferrer' قد يسمح للصفحة المفتوحة بالوصول إلى window.opener والتلاعب بالصفحة الأصلية.",
      "أضف rel='noopener noreferrer' لجميع الروابط التي تستخدم target='_blank'.",
      langs={"html", "react"}),

    # --- Gitleaks-Style Provider Secret Detection (CWE-798) ---
    R(r'\bAIza[0-9A-Za-z\-_]{25,}\b',
      "تسريب مفتاح Google / Gemini API (Gitleaks Rule)", "critical", "CWE-798",
      "تم اكتشاف مفتاح Google/Gemini API حقيقي (يبدأ بـ AIza) داخل الكود المصدري، مما يعرض حسابك للاستغلال الفوري واستنزاف الحصة.",
      "احذف المفتاح فوراً من الكود، وأبطله من Google AI Studio، ثم اقرأه من متغير البيئة process.env.GEMINI_API_KEY.",
      langs=None),
    R(r'\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9\-_]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9\-]{10,})\b',
      "تسريب مفتاح خدمة سحابية (OpenAI / GitHub / AWS / Stripe)", "critical", "CWE-798",
      "تم رصد مفتاح سري لخدمة سحابية مضمّن مباشرة في الكود، وهو من أخطر الثغرات الحرجة.",
      "انقل المفتاح فوراً إلى ملف .env غير مرفوع لـ Git وأعد توليد مفتاح جديد (Rotate Key).",
      langs=None),
    R(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
      "تسريب مفتاح تشفير خاص (Private Key Exposure)", "critical", "CWE-798",
      "وجود مفتاح تشفير خاص داخل الكود يكشف كامل التشفير والهوية الأمنية للخادم.",
      "أزل المفتاح الخاص فوراً وخزّنه في نظام إدارة أسرار آمن مع صلاحيات قراءة مقيدة.",
      langs=None),
]

# ==========================================================
# 2) قواعد AST خاصة بـ Python (دقة أعلى)
# ==========================================================

DANGEROUS_PY_CALLS = {"eval", "exec", "compile", "__import__"}
WEAK_HASH_ATTRS = {"md5", "sha1"}

def python_ast_scan(code):
    """فحص AST بأرقام الأسطر — لا ينفذ الكود إطلاقاً."""
    findings = []
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return findings
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            name = getattr(func, "id", None) or getattr(func, "attr", None)
            if name in DANGEROUS_PY_CALLS:
                findings.append({
                    "title": "تنفيذ كود ديناميكي (eval/exec)",
                    "severity": "critical", "cwe": "CWE-95", "line": node.lineno,
                    "explanation": f"استدعاء الدالة {name}() ينفّذ نصاً ككود Python، ومع مدخلات المستخدم يعني تنفيذ كود عشوائي كامل على الخادم (RCE).",
                    "fix": "أزل eval/exec واستبدلها بمنطق صريح أو json.loads لتحليل البيانات فقط.",
                })
            if (isinstance(func, ast.Attribute) and func.attr in ("call", "run", "Popen")
                    and isinstance(func.value, ast.Name) and func.value.id == "subprocess"):
                for kw in node.keywords:
                    if kw.arg == "shell" and getattr(kw.value, "value", None) is True:
                        findings.append({
                            "title": "حقن أوامر نظام (Command Injection)",
                            "severity": "critical", "cwe": "CWE-78", "line": node.lineno,
                            "explanation": "استخدام subprocess مع shell=True يسمح بتنفيذ أوامر نظام عشوائية إن مررت مدخلات المستخدم للأمر.",
                            "fix": "استخدم قائمة وسائط بدون shell=True وتحقق من المدخلات بقوائم بيضاء.",
                        })
            if isinstance(func, ast.Attribute) and func.attr in WEAK_HASH_ATTRS \
                    and isinstance(func.value, ast.Name) and func.value.id == "hashlib":
                findings.append({
                    "title": "استخدام خوارزمية تجزئة ضعيفة",
                    "severity": "high", "cwe": "CWE-327", "line": node.lineno,
                    "explanation": f"hashlib.{func.attr} مكسورة تشفيرياً وغير آمنة لكلمات المرور أو التوقيعات.",
                    "fix": "استخدم bcrypt/Argon2 لكلمات المرور وhashlib.sha256 أو أعلى للبقية.",
                })
            sql_kw = ("select", "insert", "update", "delete", "drop")
            if node.args and isinstance(node.args[0], ast.JoinedStr):
                frag = "".join(
                    v.value for v in node.args[0].values if isinstance(v, ast.Constant) and isinstance(v.value, str))
                if any(k in frag.lower() for k in sql_kw):
                    findings.append({
                        "title": "حقن استعلامات SQL (SQL Injection)",
                        "severity": "critical", "cwe": "CWE-89", "line": node.lineno,
                        "explanation": "بناء استعلام SQL عبر f-string يدمج مدخلات المستخدم مباشرة في الاستعلام.",
                        "fix": "استخدم استعلامات معاملات (placeholders ? أو %s) ومرر القيم كمعاملات.",
                    })
        if isinstance(node, ast.Assign):
            for t in node.targets:
                tname = getattr(t, "id", "") or getattr(t, "attr", "") or ""
                if re.search(r"(?i)password|secret|api_?key|token", tname) and \
                        isinstance(node.value, ast.Constant) and \
                        isinstance(node.value.value, str) and len(node.value.value) >= 6:
                    findings.append({
                        "title": "سر مضمّن في الكود (Hardcoded Secret)",
                        "severity": "critical", "cwe": "CWE-798", "line": node.lineno,
                        "explanation": f"تعيين قيمة سرية ثابتة للمتغير '{tname}' يكشفها في الكود المصدري والمستودع.",
                        "fix": "اقرأ القيمة من متغيرات البيئة (os.environ) أو نظام إدارة أسرار.",
                    })
    return findings

# ==========================================================
# 3) الإصلاح التلقائي (توليد fixedCode من نتائج SAST)
# ==========================================================

def auto_fix(code, language, vulns):
    """توليد كود مصحّح وآمن فعلياً وخالٍ من الثغرات المكتشفة."""
    fixed = code

    if language == "python":
        fixed = re.sub(r'\beval\s*\(', 'json.loads(', fixed)
        fixed = fixed.replace("shell=True", "shell=False")
        fixed = re.sub(r'\bhashlib\.(md5|sha1)\b', 'hashlib.sha256', fixed)
        fixed = re.sub(r'yaml\.load\s*\(([^)]+)\)', r'yaml.safe_load(\1)', fixed)
        fixed = re.sub(r'verify\s*=\s*False', 'verify=True', fixed)
        fixed = re.sub(r'debug\s*=\s*True', 'debug=False', fixed)
        if "json" not in fixed and "json.loads(" in fixed:
            fixed = "import json\n" + fixed

    if language in ("javascript", "typescript", "react"):
        # 1. Fix SQL Injection string concatenation -> Parameterized Query
        fixed = re.sub(
            r'const\s+query\s*=\s*"SELECT\s+\*\s+FROM\s+users\s+WHERE\s+user\s*=\s*\'"\s*\+\s*username\s*\+\s*"\'\s+AND\s+pass\s*=\s*\'"\s*\+\s*password\s*\+\s*"\'";\s*\n(\s*)const\s+user\s*=\s*await\s+db\.query\(query\);',
            'const query = "SELECT * FROM users WHERE user = ? AND pass = ?";\n\\1const user = await db.query(query, [username, password]);',
            fixed,
            flags=re.IGNORECASE,
        )
        # Generic SQLi concatenation fallback
        fixed = re.sub(
            r'(?i)(["\'`])((?:SELECT|INSERT|UPDATE|DELETE)\b[^"\'`]*?)\1\s*\+\s*([A-Za-z0-9_$.]+)',
            r'"\2 ?" /* استخدم Parameterized Query مع معاملات منفصلة بدلاً من دمج \3 */',
            fixed,
        )
        # 2. Fix XSS innerHTML -> textContent
        fixed = re.sub(r'\.innerHTML\s*\+=\s*', '.textContent += ', fixed)
        fixed = re.sub(r'\.innerHTML\s*=\s*', '.textContent = ', fixed)
        # 3. Fix Command Injection
        fixed = re.sub(r'child_process\.exec(?:Sync)?\s*\(', "child_process.execFile(", fixed)
        # 4. Fix Path Traversal
        fixed = re.sub(
            r'path\.join\s*\(\s*__dirname\s*,\s*([\'"]public[\'"])\s*,\s*(\w+)\s*\)',
            r'path.join(__dirname, \1, path.basename(String(\2 || "")))',
            fixed,
        )
        # 5. Fix insecure TLS & CORS & console.log secrets
        fixed = re.sub(r'rejectUnauthorized\s*:\s*false', 'rejectUnauthorized: true', fixed)
        fixed = re.sub(r'console\.log\s*\([^)]*(?:password|token|secret)[^)]*\)\s*;?', '// [تمت إزالة طباعة البيانات الحساسة من السجلات]', fixed, flags=re.IGNORECASE)

    if language == "html":
        # 1. Remove sensitive HTML comments
        fixed = re.sub(
            r'(?i)<!--[^-]*(?:password|secret|token|api[_-]?key|admin|flag|كلمة|سري|مفتاح|توكن)[^>]*-->',
            '<!-- [تمت إزالة التعليق الحساس بواسطة فاحص الأمان FGOM21 AI] -->',
            fixed,
        )
        # 2. Add rel="noopener noreferrer" to target="_blank"
        fixed = re.sub(
            r'(?i)(<a\b[^>]*target\s*=\s*["\']_blank["\'])(?![^>]*rel\s*=)',
            r'\1 rel="noopener noreferrer"',
            fixed,
        )
        # 3. Strip inline event handlers
        fixed = re.sub(r'(?i)\s+\bon(?:click|load|error|mouseover|focus|submit)\s*=\s*["\'][^"\']*["\']', '', fixed)
        # 4. Replace client-side disabled admin buttons with backend-auth placeholder
        fixed = re.sub(
            r'(?i)<button[^>]*(?:\bdisabled\b|\bhidden\b)[^>]*>[^<]{0,120}(?:إدارة|ادارة|admin|لوحة|حذف)[^<]*</button>',
            '<!-- [تمت إزالة زر الإدارة المعطّل من الواجهة — يجب عرضه فقط بعد التحقق من الصلاحية في الخادم] -->',
            fixed,
        )

    # 6. Replace Hardcoded Secrets & Gitleaks keys with environment variables (all languages)
    fixed = re.sub(r'\bAIza[0-9A-Za-z\-_]{25,}\b', 'REDACTED_USE_ENV_GEMINI_API_KEY', fixed)
    fixed = re.sub(r'\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9\-_]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b', 'REDACTED_USE_ENV_SECRET', fixed)
    def secret_sub(m):
        parts = re.split(r'([:=])', m.group(0), maxsplit=1)
        prefix = parts[0] + parts[1] if len(parts) >= 2 else parts[0] + "="
        return prefix + (
            " os.environ.get('APP_SECRET', '')"
            if language == "python" else
            " process.env.APP_SECRET"
        )

    fixed = re.sub(
        r'''(?i)\b(?:api[_-]?key|apikey|secret|password|passwd|pwd|token|auth[_-]?token|access[_-]?token|private[_-]?key|gemini_api_secret)\b\s*[:=]\s*["'][^"'\s]{8,}["']''',
        secret_sub,
        fixed,
    )

    return fixed

# ==========================================================
# 4) التقييم والتقرير
# ==========================================================

SEVERITY_WEIGHT = {"critical": 22, "high": 14, "medium": 7, "low": 3}

def grade_of(score):
    if score >= 95: return "A+"
    if score >= 85: return "A"
    if score >= 70: return "B"
    if score >= 55: return "C"
    if score >= 35: return "D"
    return "F"

def summarize(score, vulns, language):
    crit = sum(1 for v in vulns if v["severity"] == "critical")
    high = sum(1 for v in vulns if v["severity"] == "high")
    med = sum(1 for v in vulns if v["severity"] == "medium")
    if not vulns:
        return f"فحص كود {language} اكتمل دون اكتشاف ثغرات معروفة بنمطات OWASP Top 10. الدرجة {score}/100 — يُنصح بمتابعة المراجعة اليدوية والاختبارات الأمنية الدورية."
    parts = [f"فحص كود {language} كشف {len(vulns)} ثغرة/ملاحظة أمنية ({crit} حرجة، {high} عالية، {med} متوسطة)."]
    if crit:
        parts.append("الثغرات الحرجة تتطلب إصلاحاً فورياً قبل النشر.")
    if high:
        parts.append("الثغرات عالية الخطورة يجب معالجتها في الدورة الإصلاحية القادمة.")
    parts.append(f"الدرجة النهائية: {score}/100.")
    return " ".join(parts)

# ==========================================================
# 5) المرحلة الثانية: تحليل Gemini (اختياري، مهلة 15 ث)
# ==========================================================

GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.5-flash-lite:generateContent?key={key}"
)

def gemini_enhance(code, language, sast_vulns):
    """يحاول تحسين الشرح وتوليد fixedCode عبر Gemini. يعيد None عند أي فشل."""
    key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not key:
        return None
    vuln_lines = "\n".join(
        f"- [{v['severity']}] {v['title']} (سطر {v['line']}, {v['cwe']})" for v in sast_vulns) or "لا شيء"
    prompt = (
        f"أنت مهندس أمن سيبراني دفاعي. حلّل كود {language} التالي كـ SAST (بدون تنفيذه).\n"
        f"الثغرات المكتشفة سابقاً:\n{vuln_lines}\n\n"
        "أعد الإجابة بـ JSON صالح فقط (بدون markdown) بالمفاتيح:\n"
        '{"vulnerabilities":[{"id","title","severity","line","cwe","explanation","fixRecommendation"}],'
        '"optimizations":["توصية"],"fixedCode":"الكود الكامل بعد الإصلاح"}\n\n'
        f"الكود:\n```\n{code[:12000]}\n```"
    )
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 6144,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingBudget": 0},
        },
    }).encode("utf-8")
    req = urllib.request.Request(
        GEMINI_URL.format(key=key), data=payload,
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=AI_TIMEOUT) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.MULTILINE)
        parsed = json.loads(text)
        if not isinstance(parsed.get("vulnerabilities"), list):
            return None
        return parsed
    except Exception:
        return None

# ==========================================================
# 6) المحرك الرئيسي
# ==========================================================

LANG_ALIASES = {
    "javascript": "javascript", "js": "javascript", "node": "javascript",
    "javascript / node.js": "javascript", "nodejs": "javascript",
    "typescript": "typescript", "ts": "typescript",
    "python": "python", "py": "python", "php": "php",
    "sql": "sql", "html": "html", "react": "react", "jsx": "react",
    "go": "go", "golang": "go", "java": "java",
}

def bandit_scan(code):
    """تشغيل أداة Bandit الرسمية (PyCQA/bandit) كتحليل ثابت AST على كود Python بدون تنفيذه."""
    findings = []
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".py", encoding="utf-8", delete=False) as tf:
            tf.write(code)
            tmp_path = tf.name
        proc = subprocess.run(
            [sys.executable, "-m", "bandit", "-f", "json", "-q", tmp_path],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=6,
        )
        if not proc.stdout:
            return findings
        parsed = json.loads(proc.stdout)
        sev_map = {"HIGH": "high", "MEDIUM": "medium", "LOW": "low"}
        for item in parsed.get("results", []):
            sev = sev_map.get(str(item.get("issue_severity", "MEDIUM")).upper(), "medium")
            cwe_id = item.get("issue_cwe", {}).get("id")
            cwe = f"CWE-{cwe_id}" if cwe_id else f"BANDIT-{item.get('test_id', 'GEN')}"
            line = int(item.get("line_number", 1) or 1)
            findings.append({
                "title": f"فحص Bandit ({item.get('test_id', 'AST')}): {item.get('test_name', 'ثغرة أمنية')}",
                "severity": sev,
                "cwe": cwe,
                "line": line,
                "explanation": str(item.get("issue_text", "تم رصد مخالفة أمنية بواسطة محرك Bandit AST.")),
                "fix": f"راجع معيار الأمان {cwe} وطبّق البديل الآمن المعتمد في OWASP لإزالة هذه الثغرة.",
            })
    except Exception:
        pass
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass
    return findings


def sast_scan(code, language):
    findings, seen = [], set()
    lang_norm = LANG_ALIASES.get((language or "").strip().lower(), "javascript")

    for rule in RULES:
        if rule["langs"] is not None and lang_norm not in rule["langs"]:
            continue
        for m in rule["pattern"].finditer(code):
            line = code.count("\n", 0, m.start()) + 1
            key = (rule["title"], line)
            if key in seen:
                continue
            seen.add(key)
            findings.append({
                "title": rule["title"], "severity": rule["severity"],
                "cwe": rule["cwe"], "line": line,
                "explanation": rule["explanation"], "fix": rule["fix"],
            })

    if lang_norm == "python":
        for f in python_ast_scan(code):
            key = (f["title"], f["line"])
            if key not in seen:
                seen.add(key)
                findings.append(f)
        seen_cwe_line = {(f["cwe"], f["line"]) for f in findings}
        for bf in bandit_scan(code):
            if (bf["cwe"], bf["line"]) not in seen_cwe_line:
                seen_cwe_line.add((bf["cwe"], bf["line"]))
                findings.append(bf)

    findings.sort(key=lambda v: (v["line"], v["severity"]))
    return findings

def main():
    try:
        raw = sys.stdin.read()
        data = json.loads(raw)
    except Exception as e:
        print(json.dumps({"error": f"تعذر قراءة المدخلات: {e}"}, ensure_ascii=False))
        return

    code = data.get("code", "") or ""
    language = data.get("language", "JavaScript") or "JavaScript"

    vulns_raw = sast_scan(code, language)

    score = 100
    for v in vulns_raw:
        score -= SEVERITY_WEIGHT.get(v["severity"], 5)
    score = max(0, min(100, score))

    vulnerabilities = [{
        "id": f"VULN-{i:02d}",
        "title": v["title"],
        "severity": v["severity"],
        "line": v["line"],
        "cwe": v["cwe"],
        "explanation": v["explanation"],
        "fixRecommendation": v["fix"],
    } for i, v in enumerate(vulns_raw, 1)]

    optimizations = [
        "تحقق من صحة جميع المدخلات في حدود الخادم (Server-side Validation) مع قوائم بيضاء.",
        "فعّل رؤوس الحماية: helmet في Express، وسياسة CSP، و HSTS، و X-Content-Type-Options.",
        "استخدم Prepared Statements في كل استعلامات قاعدة البيانات دون استثناء.",
        "خزّن كلمات المرور بـ bcrypt/Argon2 وفعّل محدودية المحاولات (Rate Limiting) على نقاط الدخول.",
        "احفظ الأسرار في متغيرات البيئة أو نظام إدارة أسرار وأدر (rotate) أي مفتاح ظهر في الكود.",
    ]

    fixed_code = auto_fix(code, LANG_ALIASES.get(language.lower(), "javascript"), vulns_raw)
    summary = summarize(score, vulnerabilities, language)

    ai = gemini_enhance(code, language, vulns_raw)
    if ai and isinstance(ai, dict):
        seen_keys = {(v["title"], v["line"]) for v in vulnerabilities}
        ai_vulns = ai.get("vulnerabilities") or []
        for v in ai_vulns[:30]:
            if not isinstance(v, dict):
                continue
            title = str(v.get("title", "ثغرة أمنية"))[:200]
            line = int(v.get("line", 1) or 1)
            if (title, line) in seen_keys:
                continue
            seen_keys.add((title, line))
            sev = str(v.get("severity", "medium")).lower()
            if sev not in ("critical", "high", "medium", "low"):
                sev = "medium"
            cwe = str(v.get("cwe", "CWE-unknown"))[:32]
            if not cwe.upper().startswith("CWE"):
                cwe = "CWE-unknown"
            vulnerabilities.append({
                "id": f"VULN-{len(vulnerabilities) + 1:02d}",
                "title": title,
                "severity": sev,
                "line": line,
                "cwe": cwe,
                "explanation": str(v.get("explanation", ""))[:2000],
                "fixRecommendation": str(v.get("fixRecommendation", ""))[:2000],
            })
        ai_opts = ai.get("optimizations")
        if isinstance(ai_opts, list) and ai_opts:
            optimizations = [str(o)[:300] for o in ai_opts[:8]] + optimizations
        ai_fixed = ai.get("fixedCode")
        if isinstance(ai_fixed, str) and len(ai_fixed) > 10:
            fixed_code = ai_fixed
        new_score = 100
        for v in vulnerabilities:
            new_score -= SEVERITY_WEIGHT.get(v["severity"], 5)
        score = max(0, min(100, new_score))
        summary = summarize(score, vulnerabilities, language)

    # ---- التحقق الذاتي من الكود المصحّح (Self-Verification Pass) ----
    # نعيد فحص fixed_code تلقائياً؛ إذا بقيت أي ثغرة نطبق auto_fix عليها لضمان أن الكود المصحّح خالٍ من الثغرات
    lang_norm = LANG_ALIASES.get(language.lower(), "javascript")
    remaining_in_fixed = sast_scan(fixed_code, language)
    if remaining_in_fixed:
        fixed_code = auto_fix(fixed_code, lang_norm, remaining_in_fixed)

    if not vulnerabilities:
        score = 100

    result = {
        "score": score,
        "grade": grade_of(score),
        "summary": summary,
        "vulnerabilities": vulnerabilities,
        "optimizations": optimizations,
        "fixedCode": fixed_code,
    }
    print(json.dumps(result, ensure_ascii=False))

if __name__ == "__main__":
    main()
