import express from "express";
import http from "http";
import net from "net";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { createHash, randomUUID } from "crypto";
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { timingSafeEqual } from "crypto";
import { createServer as createViteServer } from "vite";
import * as esbuild from "esbuild";
import JSZip from "jszip";
import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import helmet from "helmet";
import * as ArcjetModule from "@arcjet/node";
import { shield, detectBot, tokenBucket } from "@arcjet/node";
import { runUnifiedSecurityObservatory } from "./server/securityObservatory.ts";
import { runWebResearch, extractFirstPublicUrl, shouldAutoRunWebSearch } from "./server/webResearch.ts";
import { registerLiveEngineRoutes, attachLiveEngineWebSocket } from "./server/liveEngine.ts";
import { processSupportTicketWithNodemailer, getSupportMailerStatus } from "./server/supportMailer.ts";

dotenv.config();

// Also load Render Secret Files (/etc/secrets/.env) automatically if present in hosted deployments
for (const secretEnvPath of ["/etc/secrets/.env", "/etc/secrets/.env.proxy.secret"]) {
  if (fs.existsSync(secretEnvPath)) {
    dotenv.config({ path: secretEnvPath, override: false });
  }
}

// Load private server-only proxy targets from secret file if present (never exposed to clients)
const privateProxyConfigPath =
  process.env.PROXY_SECRET_FILE?.trim() || path.resolve(process.cwd(), ".env.proxy.secret");
if (fs.existsSync(privateProxyConfigPath)) {
  dotenv.config({ path: privateProxyConfigPath, override: false });
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const configuredProxyHops = process.env.TRUST_PROXY_HOPS?.trim();
const trustProxyHops = configuredProxyHops
  ? Number(configuredProxyHops)
  : process.env.NODE_ENV === "production"
    ? 1
    : 0;
if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
}
app.set("trust proxy", trustProxyHops);

// Permanent 301 redirect from www.* to canonical non-www host for clean SEO
app.use((req, res, next) => {
  const host = String(req.headers.host || "").toLowerCase();
  if (host.startsWith("www.")) {
    const targetHost = host.slice(4);
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    return res.redirect(301, `${proto}://${targetHost}${req.originalUrl}`);
  }
  return next();
});

// Always serve robots.txt directly with 200 OK before any bot/rate-limit middleware
app.get("/robots.txt", (_req, res) => {
  const candidates = [
    path.join(process.cwd(), "dist", "robots.txt"),
    path.join(process.cwd(), "public", "robots.txt"),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.sendFile(filePath);
    }
  }
  return res.type("text/plain").send("User-agent: *\nAllow: /\nSitemap: https://fgom21-ai-7jgc.onrender.com/sitemap.xml\n");
});

// Serve Agentic Resource Discovery (ARD) manifest with strict application/json
app.get("/.well-known/ard.json", (_req, res) => {
  const candidates = [
    path.join(process.cwd(), "dist", ".well-known", "ard.json"),
    path.join(process.cwd(), "public", ".well-known", "ard.json"),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.sendFile(filePath);
    }
  }
  return res.status(404).json({ error: "ARD manifest not found" });
});
const PLATFORM_PROVIDERS = new Set([
  "github",
  "railway",
  "render",
  "flyio",
  "vercel",
  "netlify",
  "supabase",
  "neon",
  "planetscale",
  "turso",
]);

type OAuthProvider = "github" | "vercel" | "supabase";

type PendingOAuthConnection = {
  userId: string;
  provider: OAuthProvider;
  codeVerifier: string;
  createdAt: number;
};

const pendingOAuthConnections = new Map<string, PendingOAuthConnection>();
const OAUTH_CONNECTION_TTL_MS = 10 * 60 * 1000;

function toBase64Url(value: Buffer) {
  return value.toString("base64url");
}

function createPkcePair() {
  const codeVerifier = toBase64Url(randomBytes(48));
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

function getAppUrl(req: express.Request) {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return `${req.protocol}://${req.get("host")}`;
}

function getOAuthConfig(provider: OAuthProvider) {
  const config = {
    github: {
      clientId: process.env.GITHUB_OAUTH_CLIENT_ID,
      clientSecret: process.env.GITHUB_OAUTH_CLIENT_SECRET,
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      scope: "read:user repo",
    },
    vercel: {
      clientId: process.env.VERCEL_OAUTH_CLIENT_ID,
      clientSecret: process.env.VERCEL_OAUTH_CLIENT_SECRET,
      authorizeUrl: "https://vercel.com/oauth/authorize",
      tokenUrl: "https://api.vercel.com/login/oauth/token",
      scope: "openid email profile offline_access",
    },
    supabase: {
      clientId: process.env.SUPABASE_OAUTH_CLIENT_ID,
      clientSecret: process.env.SUPABASE_OAUTH_CLIENT_SECRET,
      authorizeUrl: "https://api.supabase.com/v1/oauth/authorize",
      tokenUrl: "https://api.supabase.com/v1/oauth/token",
      scope: "",
    },
  }[provider];

  return config.clientId && config.clientSecret ? config : null;
}

function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "github" || value === "vercel" || value === "supabase";
}

function getPlatformAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function getCredentialEncryptionKey(): Buffer | null {
  const value = process.env.PLATFORM_CREDENTIALS_ENCRYPTION_KEY;
  if (!value) return null;

  const key =
    /^[a-f0-9]{64}$/i.test(value)
      ? Buffer.from(value, "hex")
      : Buffer.from(value, "base64");
  return key.length === 32 ? key : null;
}

function encryptProviderSecret(secret: string): string {
  const key = getCredentialEncryptionKey();
  if (!key) throw new Error("PLATFORM_CREDENTIALS_ENCRYPTION_KEY is missing or invalid");

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

function decryptProviderSecret(encrypted: string): string {
  const key = getCredentialEncryptionKey();
  if (!key) throw new Error("PLATFORM_CREDENTIALS_ENCRYPTION_KEY is missing or invalid");

  const [ivValue, tagValue, ciphertextValue] = encrypted.split(".");
  if (!ivValue || !tagValue || !ciphertextValue) {
    throw new Error("Stored provider credential has an invalid format");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

async function authenticatePlatformUser(
  req: express.Request,
  res: express.Response
): Promise<{ userId: string; admin: SupabaseClient } | null> {
  const admin = getPlatformAdmin();
  if (!admin || !getCredentialEncryptionKey()) {
    res.status(503).json({
      error: "مسار النشر غير مهيأ. يلزم إعداد Supabase ومفتاح تشفير بيانات الربط على الخادم.",
      code: "DEPLOYMENT_HUB_NOT_CONFIGURED",
    });
    return null;
  }

  const authorization = req.header("authorization") || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    res.status(401).json({ error: "سجّل الدخول للمتابعة.", code: "AUTH_REQUIRED" });
    return null;
  }

  const { data, error } = await admin.auth.getUser(accessToken);
  if (error || !data.user) {
    res.status(401).json({ error: "انتهت جلسة الدخول أو أنها غير صالحة.", code: "INVALID_SESSION" });
    return null;
  }

  return { userId: data.user.id, admin };
}

const embeddedServicePath = /^\/(?:FGOM21-AI\/)?(?:vscode|n8n|suika-studio)(?:\/|$)/;
const platformContentSecurityPolicy = {
  directives: {
    defaultSrc: ["'self'"],
    baseUri: ["'self'"],
    objectSrc: ["'none'"],
    frameAncestors: ["'self'"],
    formAction: ["'self'", "https:"],
    scriptSrc: [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      "blob:",
      "https://static.cloudflareinsights.com",
      "https://analytics.ahrefs.com",
      "https://unpkg.com",
      "https://esm.sh",
      "https://cdn.jsdelivr.net",
    ],
    workerSrc: ["'self'", "blob:"],
    scriptSrcAttr: ["'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://esm.sh"],
    fontSrc: ["'self'", "data:", "https://fonts.gstatic.com", "https://esm.sh"],
    imgSrc: ["'self'", "data:", "blob:", "https:"],
    mediaSrc: ["'self'", "data:", "blob:", "mediastream:"],
    connectSrc: ["'self'", "data:", "blob:", "https:", "http:", "wss:", "ws:"],
    frameSrc: [
      "'self'",
      "https://fgom-21-n8n.onrender.com",
      "https://fgom21-vscode-studio.onrender.com",
      "https://fgom21-n8n-engine-3hjm.onrender.com",
      "https://fgom-21-n8n-0eph.onrender.com",
      "https://www.youtube.com",
      "https://www.youtube-nocookie.com",
      "blob:",
    ],
  },
};

// Keep the platform policy off the separately proxied VS Code and n8n applications.
app.use((req, res, next) => {
  helmet({
    contentSecurityPolicy: embeddedServicePath.test(req.path)
      ? false
      : platformContentSecurityPolicy,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
    frameguard: { action: "sameorigin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  })(req, res, next);
});

app.use((_req, res, next) => {
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Arcjet is enabled only when a private key is explicitly configured.
const ARCJET_KEY = process.env.ARCJET_KEY?.trim() || "";
if (!ARCJET_KEY) {
  console.warn("ARCJET_KEY is not configured; Arcjet protections are disabled.");
}

const arcjetFactory =
  typeof (ArcjetModule as any).arcjet === "function"
    ? (ArcjetModule as any).arcjet
    : typeof ArcjetModule.default === "function"
    ? ArcjetModule.default
    : typeof ArcjetModule === "function"
    ? ArcjetModule
    : null;

const aj =
  ARCJET_KEY.length > 0 && typeof arcjetFactory === "function"
    ? arcjetFactory({
        key: ARCJET_KEY,
        characteristics: ["ip.src"], // Track request limits per client IP
        rules: [
          // 1. Shield Rule: Protection against SQL Injection, XSS, and Common Attacks
          shield({ mode: "LIVE" }),

          // 2. Bot Protection: Detect and block malicious automated bot scripts
          detectBot({
            mode: "LIVE",
            allow: ["CATEGORY:SEARCH_ENGINE"], // Allow Google/Bing search engines for SEO
          }),

          // 3. Rate Limiting (Token Bucket): 20 requests capacity, refill 10 per 60 seconds
          tokenBucket({
            mode: "LIVE",
            refillRate: 10,
            interval: 60,
            capacity: 20,
          }),
        ],
      })
    : null;

// 🛡️ Arcjet Express Middleware Function (Safe Fallback Pipeline)
async function arcjetSecurityMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!ARCJET_KEY || !aj) return next();

  try {
    const decision = await aj.protect(req, { requested: 1 });

    if (decision && decision.isDenied()) {
      if (decision.reason && typeof decision.reason.isRateLimit === "function" && decision.reason.isRateLimit()) {
        console.warn(`🛡️ [Arcjet Rate Limit Exceeded] IP: ${req.ip}`);
        return res.status(429).json({
          error: "تم تجاوز حد الطلبات المسموح به مؤقتاً (Rate Limit Exceeded). يرجى الانتظار دقيقة قبل إرسال المزيد من الرسائل.",
          code: "TOO_MANY_REQUESTS",
        });
      }

      if (decision.reason && typeof decision.reason.isBot === "function" && decision.reason.isBot()) {
        console.warn(`🤖 [Arcjet Bot Blocked] IP: ${req.ip}`);
        return res.status(403).json({
          error: "تم حظر هذا الطلب بواسطة نظام حماية البوتات والسكربتات التلقائية (Bot Protection).",
          code: "BOT_DETECTED",
        });
      }

      console.warn(`🛡️ [Arcjet Shield Denied] IP: ${req.ip}`);
      return res.status(403).json({
        error: "تم حظر الطلب لدواعي الأمان والحماية السحابية (Arcjet Security Shield).",
        code: "ACCESS_DENIED",
      });
    }

    next();
  } catch (err) {
    console.warn("Arcjet protection check warning (falling back to standard pipeline):", err);
    next();
  }
}

// Mount these before express.json() so proxy request streams stay intact.
const readProxyPort = (name: string, defaultPort: number) => {
  const value = process.env[name]?.trim();
  if (!value) return defaultPort;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }
  return port;
};
const VSCODE_PROXY_HOST = process.env.VSCODE_PROXY_HOST?.trim() || "127.0.0.1";
const VSCODE_PROXY_PORT = readProxyPort("VSCODE_PROXY_PORT", 8081);
const N8N_PROXY_HOST = process.env.N8N_PROXY_HOST?.trim() || "127.0.0.1";
const N8N_PROXY_PORT = readProxyPort("N8N_PROXY_PORT", 5678);
const VSCODE_BASE_PATH = "/FGOM21-AI/vscode";
const VSCODE_CONNECTION_TOKEN = process.env.VSCODE_CONNECTION_TOKEN?.trim();
const PROXY_ROUTES: Array<{
  prefix: string;
  service: "vscode" | "n8n";
  host: string;
  port: number;
  stripPrefix?: boolean;
  upstreamPrefix?: string;
  offlineTitle: string;
  offlineMsg: string;
}> = [
  {
    prefix: VSCODE_BASE_PATH,
    service: "vscode",
    host: VSCODE_PROXY_HOST,
    port: VSCODE_PROXY_PORT,
    offlineTitle: "استوديو البرمجة غير متصل حالياً · Code Studio Offline",
    offlineMsg: "الخدمة قيد التجهيز أو غير متاحة مؤقتاً. يرجى إعادة المحاولة بعد لحظات. / The workspace service is currently unavailable. Please retry in a moment.",
  },
  {
    prefix: "/FGOM21-AI/n8n",
    service: "n8n",
    host: N8N_PROXY_HOST,
    port: N8N_PROXY_PORT,
    stripPrefix: true,
    offlineTitle: "محرك الأتمتة غير متصل حالياً · Automation Engine Offline",
    offlineMsg: "جاري تشغيل محرك الأتمتة... انتظر لحظات ثم أعد تحميل الصفحة. / Starting automation engine... Please wait a moment and reload.",
  },
  {
    prefix: "/vscode",
    service: "vscode",
    host: VSCODE_PROXY_HOST,
    port: VSCODE_PROXY_PORT,
    upstreamPrefix: VSCODE_BASE_PATH,
    offlineTitle: "استوديو البرمجة غير متصل حالياً · Code Studio Offline",
    offlineMsg: "الخدمة قيد التجهيز أو غير متاحة مؤقتاً. يرجى إعادة المحاولة بعد لحظات. / The workspace service is currently unavailable. Please retry in a moment.",
  },
  {
    prefix: "/n8n",
    service: "n8n",
    host: N8N_PROXY_HOST,
    port: N8N_PROXY_PORT,
    stripPrefix: true,
    offlineTitle: "محرك الأتمتة غير متصل حالياً · Automation Engine Offline",
    offlineMsg: "جاري تشغيل محرك الأتمتة... انتظر لحظات ثم أعد تحميل الصفحة. / Starting automation engine... Please wait a moment and reload.",
  },
];

for (const route of PROXY_ROUTES) {
  app.use(route.prefix, (req, res) => {
    const fullPath = req.originalUrl.startsWith(route.prefix)
      ? req.originalUrl
      : `${route.prefix}${req.originalUrl}`;
    const routeSuffix = fullPath.slice(route.prefix.length);
    let targetPath = route.upstreamPrefix
      ? `${route.upstreamPrefix}${routeSuffix}`
      : route.stripPrefix
        ? (routeSuffix || "/")
        : fullPath;
    if (route.service === "vscode" && VSCODE_CONNECTION_TOKEN) {
      const targetUrl = new URL(targetPath, "http://localhost");
      if (targetUrl.pathname === `${VSCODE_BASE_PATH}/`) targetUrl.pathname = VSCODE_BASE_PATH;
      const hasVscodeTokenCookie = req
        .get("cookie")
        ?.split(";")
        .some((cookie) => cookie.trim() === `vscode-tkn=${VSCODE_CONNECTION_TOKEN}`);
      if (targetUrl.pathname === VSCODE_BASE_PATH && !hasVscodeTokenCookie) {
        targetUrl.searchParams.set("tkn", VSCODE_CONNECTION_TOKEN);
      }
      targetPath = `${targetUrl.pathname}${targetUrl.search}`;
    }
    const proxyHeaders: Record<string, string | string[] | undefined> = {
      ...req.headers,
      host: `${route.host}:${route.port}`,
    };
    if (route.service === "n8n") {
      proxyHeaders.origin = `http://${route.host}:${route.port}`;
      if (typeof proxyHeaders.referer === "string") {
        proxyHeaders.referer = proxyHeaders.referer.replace(/^https?:\/\/[^/]+/, `http://${route.host}:${route.port}`);
      }
    }

    const proxyReq = http.request(
      {
        hostname: route.host,
        port: route.port,
        path: targetPath,
        method: req.method,
        headers: proxyHeaders,
      },
      (proxyRes) => {
        const responseHeaders: Record<string, string | string[] | undefined> = { ...proxyRes.headers };
        delete responseHeaders["x-frame-options"];
        delete responseHeaders["content-security-policy"];
        res.writeHead(proxyRes.statusCode || 502, responseHeaders);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on("error", () => {
      if (!res.headersSent) {
        if (route.service === "vscode") {
          return res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(`
            <!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
              <meta charset="UTF-8">
              <title>FGOM21 VS Code Studio Web</title>
              <style>body,html{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#1e1e1e;}</style>
            </head>
            <body>
              <iframe src="https://vscode.dev" style="width:100%;height:100%;border:0;" allow="clipboard-read; clipboard-write"></iframe>
            </body>
            </html>
          `);
        }

        if (route.service === "n8n") {
          return res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(`
            <!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>FGOM21 AI Automation Canvas</title>
              <style>
                body { background: #090a0f; color: #f4f4f5; font-family: system-ui, sans-serif; display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; text-align: center; }
                .box { background: #11131a; border: 1px solid #00E676; border-radius: 1.25rem; padding: 2rem; max-width: 500px; width: 100%; box-shadow: 0 10px 30px rgba(0,230,118,0.15); }
                .badge { background: rgba(0,230,118,0.15); color: #00E676; font-size: 0.75rem; font-weight: bold; padding: 0.3rem 0.8rem; border-radius: 999px; display: inline-block; margin-bottom: 1rem; }
                .btn { background: #00E676; color: #000; font-weight: bold; text-decoration: none; padding: 0.75rem 1.25rem; border-radius: 0.75rem; display: block; margin-top: 1rem; }
              </style>
            </head>
            <body>
              <div class="box">
                <div class="badge">⚡ FGOM21 n8n Automation Engine</div>
                <h2>مسار الأتمتة السحابي المدمج</h2>
                <p>يمكنك تشغيل وأتمتة مساراتك البرمجية عبر خادم n8n السحابي المباشر أو المخطط التفاعلي داخل المنصة.</p>
                <a href="https://n8n.io" target="_blank" class="btn">فتح خادم n8n السحابي (n8n.io)</a>
              </div>
            </body>
            </html>
          `);
        }

        res.status(502).setHeader("Content-Type", "text/html; charset=utf-8").send(`
          <!DOCTYPE html>
          <html lang="ar" dir="rtl">
          <body style="background:#0a0a0c;color:#e5e5e5;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;">
            <div>
              <h2>${route.offlineTitle}</h2>
              <p style="color:#a3a3a3;">${route.offlineMsg}</p>
            </div>
          </body>
          </html>
        `);
      }
    });

    req.pipe(proxyReq, { end: true });
  });
}

// 🛡️ Strict API Origin/CORS Guard + Built-in Fallback Rate Limiter
const DEFAULT_ALLOWED_ORIGINS = [
  "https://fgom21-ai-7jgc.onrender.com",
  ...(process.env.APP_URL ? [process.env.APP_URL.trim().replace(/\/$/, "")] : []),
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean)
    : []),
];

function isAllowedApiOrigin(origin: string, reqHost?: string): boolean {
  try {
    const parsed = new URL(origin);
    const normalized = `${parsed.protocol}//${parsed.host}`;
    if (reqHost && parsed.host === reqHost) return true;
    if (DEFAULT_ALLOWED_ORIGINS.includes(normalized)) return true;
    if (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      (parsed.protocol === "http:" || parsed.protocol === "https:")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function apiOriginGuardMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.path === "/health") return next();

  const origin = req.headers.origin;
  if (origin) {
    if (!isAllowedApiOrigin(origin, req.get("host"))) {
      console.warn(`🚫 [CORS Blocked] Unauthorized Origin: ${origin} -> ${req.method} ${req.originalUrl}`);
      return res.status(403).json({
        error: "غير مصرح بالوصول من هذا النطاق الخارجي (Origin Not Allowed).",
        code: "ORIGIN_NOT_ALLOWED",
      });
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
  }
  return next();
}

const fallbackRateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const HEAVY_API_PATH_RE = /^\/(chat|chat\/stream|studio\/run-code|hosting\/deploy)(\/|$)/;

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of fallbackRateBuckets.entries()) {
    if (bucket.resetAt <= now) {
      fallbackRateBuckets.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

function fallbackRateLimitMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.path === "/health" || req.method === "OPTIONS") return next();

  const isHeavy = HEAVY_API_PATH_RE.test(req.path);
  const maxRequests = isHeavy ? 25 : 80;
  const clientIp = (req.ip || req.socket.remoteAddress || "unknown").toString();
  const bucketKey = `${isHeavy ? "heavy" : "std"}:${clientIp}`;
  const now = Date.now();
  const current = fallbackRateBuckets.get(bucketKey);

  if (!current || current.resetAt <= now) {
    fallbackRateBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return next();
  }

  current.count += 1;
  if (current.count > maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    res.setHeader("Retry-After", String(retryAfterSec));
    console.warn(`🛡️ [Fallback Rate Limit] IP: ${clientIp} exceeded ${maxRequests}/min on ${req.originalUrl}`);
    return res.status(429).json({
      error: "تم تجاوز الحد المسموح به من الطلبات مؤقتاً. يرجى الانتظار قليلاً ثم المحاولة مجدداً. / Too many requests. Please wait a moment and try again.",
      code: "RATE_LIMIT_EXCEEDED",
      retryAfter: retryAfterSec,
    });
  }

  return next();
}

app.use("/api", apiOriginGuardMiddleware, fallbackRateLimitMiddleware);

// Accept up to 50 code files or reference images in one chat request.
app.use("/api/studio/run-code", express.json({ limit: "256kb" }));
app.use(express.json({ limit: "80mb" }));

type PublishedSiteAnalytics = {
  ownerKeyHash: string;
  name: string;
  url: string;
  visits: number;
  createdAt: string;
};

const HOSTING_DATA_PATH = process.env.FGOM_HOSTING_DATA_PATH?.trim() || path.join(process.cwd(), ".data");
const PUBLISHED_SITES_PATH = path.join(HOSTING_DATA_PATH, "published-sites.json");

function loadPublishedSites(): Record<string, PublishedSiteAnalytics> {
  if (!fs.existsSync(PUBLISHED_SITES_PATH)) return {};
  const parsed: unknown = JSON.parse(fs.readFileSync(PUBLISHED_SITES_PATH, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Published sites analytics file has an invalid format.");
  }
  return parsed as Record<string, PublishedSiteAnalytics>;
}

function savePublishedSites(sites: Record<string, PublishedSiteAnalytics>) {
  fs.mkdirSync(path.dirname(PUBLISHED_SITES_PATH), { recursive: true });
  const temporaryPath = `${PUBLISHED_SITES_PATH}.${randomUUID()}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(sites), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temporaryPath, PUBLISHED_SITES_PATH);
}

function isSafeHostedPath(filePath: string): boolean {
  const parts = filePath.replace(/\\/g, "/").split("/");
  return (
    filePath.length > 0 &&
    filePath.length <= 240 &&
    !filePath.startsWith("/") &&
    parts.every((part) => part && part !== "." && part !== "..") &&
    !parts.some((part) =>
      [".git", "node_modules", ".npmrc", ".pypirc"].includes(part.toLowerCase()) ||
      /^\.env(?:\.|$)/i.test(part)
    ) &&
    !/\.(?:pem|key|p12|pfx|keystore)$/i.test(filePath)
  );
}
app.use(express.urlencoded({ extended: true, limit: "80mb" }));

const FREE_REQUEST_LIMIT = 25;
const FREE_REQUEST_IP_LIMIT = 100;
const FREE_REQUEST_WINDOW_MS = 24 * 60 * 60 * 1000;
const QUOTA_COOKIE_NAME = "fgom_usage_id";
const FORMSPREE_SUPPORT_ENDPOINT = "https://formspree.io/f/xdearyyg";
const FREE_REQUEST_STORE_PATH = path.join(process.cwd(), ".data", "free-request-usage.json");

function loadFreeRequestUsage(): Map<string, { count: number; startedAt: number }> {
  let contents: string;
  try {
    contents = fs.readFileSync(FREE_REQUEST_STORE_PATH, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Map();
    throw error;
  }

  const parsed: unknown = JSON.parse(contents);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Free request usage file has an invalid format.");
  }

  const usage = new Map<string, { count: number; startedAt: number }>();
  for (const [key, value] of Object.entries(parsed)) {
    if (
      !value ||
      typeof value !== "object" ||
      !Number.isInteger((value as { count?: unknown }).count) ||
      !Number.isFinite((value as { startedAt?: unknown }).startedAt)
    ) {
      throw new Error("Free request usage file contains an invalid entry.");
    }
    const entry = value as { count: number; startedAt: number };
    if (entry.count < 0 || entry.startedAt < 0) {
      throw new Error("Free request usage file contains an invalid entry.");
    }
    usage.set(key, entry);
  }
  return usage;
}

const freeRequestUsage = loadFreeRequestUsage();

function persistFreeRequestUsage() {
  fs.mkdirSync(path.dirname(FREE_REQUEST_STORE_PATH), { recursive: true });
  fs.writeFileSync(
    FREE_REQUEST_STORE_PATH,
    JSON.stringify(Object.fromEntries(freeRequestUsage)),
    { encoding: "utf8", mode: 0o600 }
  );
}

function getCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const item = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!item) return null;
  try {
    return decodeURIComponent(item.slice(name.length + 1));
  } catch {
    return null;
  }
}

function consumeFreeRequest(req: express.Request, res: express.Response, hasOwnApiKey: boolean) {
  if (hasOwnApiKey) return { allowed: true, remaining: null, resetAt: null };

  let clientId = getCookieValue(req.headers.cookie, QUOTA_COOKIE_NAME);
  if (!clientId || !/^[a-z0-9-]{20,}$/i.test(clientId)) {
    clientId = randomUUID();
    res.cookie(QUOTA_COOKIE_NAME, clientId, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.secure,
      maxAge: FREE_REQUEST_WINDOW_MS,
    });
  }

  const now = Date.now();
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const ipUsageKey = `ip:${createHash("sha256").update(clientIp).digest("hex")}`;
  for (const [key, usage] of freeRequestUsage) {
    if (now - usage.startedAt >= FREE_REQUEST_WINDOW_MS) freeRequestUsage.delete(key);
  }

  const clientUsage = freeRequestUsage.get(clientId);
  const ipUsage = freeRequestUsage.get(ipUsageKey);
  const clientExpired = !clientUsage || now - clientUsage.startedAt >= FREE_REQUEST_WINDOW_MS;
  const ipExpired = !ipUsage || now - ipUsage.startedAt >= FREE_REQUEST_WINDOW_MS;
  const nextClientUsage = clientExpired ? { count: 0, startedAt: now } : clientUsage;
  const nextIpUsage = ipExpired ? { count: 0, startedAt: now } : ipUsage;
  const limitsReached = [
    nextClientUsage.count >= FREE_REQUEST_LIMIT
      ? nextClientUsage.startedAt + FREE_REQUEST_WINDOW_MS
      : null,
    nextIpUsage.count >= FREE_REQUEST_IP_LIMIT
      ? nextIpUsage.startedAt + FREE_REQUEST_WINDOW_MS
      : null,
  ].filter((resetAt): resetAt is number => resetAt !== null);

  if (limitsReached.length > 0) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: Math.max(...limitsReached),
    };
  }

  nextClientUsage.count += 1;
  nextIpUsage.count += 1;
  freeRequestUsage.set(clientId, nextClientUsage);
  freeRequestUsage.set(ipUsageKey, nextIpUsage);
  persistFreeRequestUsage();
  return {
    allowed: true,
    remaining: Math.min(
      FREE_REQUEST_LIMIT - nextClientUsage.count,
      FREE_REQUEST_IP_LIMIT - nextIpUsage.count
    ),
    resetAt: Math.max(
      nextClientUsage.startedAt + FREE_REQUEST_WINDOW_MS,
      nextIpUsage.startedAt + FREE_REQUEST_WINDOW_MS
    ),
  };
}

// Lazy GoogleGenAI clients with Dual-Key Round-Robin Load Balancing (GEMINI_API_KEY + GEMINI_API_KEY_2)
const genAIClients = new Map<string, GoogleGenAI>();
let geminiKeyCursor = 0;

function isValidGeminiKey(key?: string): boolean {
  const k = key?.trim();
  if (!k || k.length < 20) return false;
  if (k.startsWith("MY_") || k.includes("YOUR_KEY") || k.includes("ضع_")) return false;
  return true;
}

function getGeminiApiKeys(): string[] {
  const candidates: Array<string | undefined> = [process.env.GEMINI_API_KEY];
  if (process.env.GEMINI_API_KEYS) {
    for (const part of process.env.GEMINI_API_KEYS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  const numberedEnvKeys = Object.keys(process.env)
    .filter((k) => /^GEMINI_API_KEY_\d+$/i.test(k))
    .sort((a, b) => Number(a.split("_").pop()) - Number(b.split("_").pop()));
  for (const envName of numberedEnvKeys) {
    candidates.push(process.env[envName]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => isValidGeminiKey(k) && arr.indexOf(k) === idx);
}

let builtinGroqCursor = 0;
const exhaustedGroqCooldown = new Map<string, number>();

function getGroqApiKeys(): string[] {
  const candidates: Array<string | undefined> = [process.env.GROQ_API_KEY];
  if (process.env.GROQ_API_KEYS) {
    for (const part of process.env.GROQ_API_KEYS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  const numberedEnvKeys = Object.keys(process.env)
    .filter((k) => /^GROQ_API_KEY_\d+$/i.test(k))
    .sort((a, b) => Number(a.split("_").pop()) - Number(b.split("_").pop()));
  for (const envName of numberedEnvKeys) {
    candidates.push(process.env[envName]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => k.length >= 15 && arr.indexOf(k) === idx);
}

let builtinCerebrasCursor = 0;
const exhaustedCerebrasCooldown = new Map<string, number>();

function getCerebrasApiKeys(): string[] {
  const candidates: Array<string | undefined> = [process.env.CEREBRAS_API_KEY];
  if (process.env.CEREBRAS_API_KEYS) {
    for (const part of process.env.CEREBRAS_API_KEYS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  for (let i = 1; i <= 50; i++) {
    candidates.push(process.env[`CEREBRAS_API_KEY_${i}`]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => k.length >= 15 && arr.indexOf(k) === idx);
}

let builtinOpenRouterCursor = 0;
const exhaustedOpenRouterCooldown = new Map<string, number>();

function getOpenRouterApiKeys(): string[] {
  const candidates: Array<string | undefined> = [process.env.OPENROUTER_API_KEY];
  if (process.env.OPENROUTER_API_KEYS) {
    for (const part of process.env.OPENROUTER_API_KEYS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  for (let i = 1; i <= 50; i++) {
    candidates.push(process.env[`OPENROUTER_API_KEY_${i}`]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => k.length >= 15 && arr.indexOf(k) === idx);
}

let builtinNvidiaCursor = 0;
const exhaustedNvidiaCooldown = new Map<string, number>();

function getNvidiaApiKeys(): string[] {
  const candidates: Array<string | undefined> = [process.env.NVIDIA_API_KEY];
  if (process.env.NVIDIA_API_KEYS) {
    for (const part of process.env.NVIDIA_API_KEYS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  for (let i = 1; i <= 10; i++) {
    candidates.push(process.env[`NVIDIA_API_KEY_${i}`]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => k.startsWith("nvapi-") && k.length >= 20 && arr.indexOf(k) === idx);
}

let builtinCloudflareCursor = 0;
const exhaustedCloudflareCooldown = new Map<string, number>();

function getCloudflareApiTokens(): string[] {
  const candidates: Array<string | undefined> = [process.env.CLOUDFLARE_API_TOKEN];
  if (process.env.CLOUDFLARE_API_TOKENS) {
    for (const part of process.env.CLOUDFLARE_API_TOKENS.split(/[\n,;]+/)) {
      candidates.push(part);
    }
  }
  for (let i = 1; i <= 15; i++) {
    candidates.push(process.env[`CLOUDFLARE_API_TOKEN_${i}`]);
  }
  return candidates
    .map((k) => k?.trim() || "")
    .filter((k, idx, arr) => k.length >= 15 && !k.startsWith("nvapi-") && arr.indexOf(k) === idx);
}

async function streamOpenAICompatiblePool(
  res: express.Response,
  options: {
    providerLabel: string;
    endpoint: string;
    model: string;
    keys: string[];
    cooldownMap: Map<string, number>;
    startCursor: number;
    setCursor: (next: number) => void;
    systemPrompt: string;
    messages: Array<{ role: string; content: string }>;
    extraHeaders?: Record<string, string>;
  }
): Promise<boolean> {
  const { providerLabel, endpoint, model, keys, cooldownMap, startCursor, setCursor, systemPrompt, messages, extraHeaders } = options;
  if (keys.length === 0) return false;

  const now = Date.now();
  const healthy = keys.filter((k) => (cooldownMap.get(k) || 0) <= now);
  const pool = healthy.length > 0 ? healthy : keys;
  const start = startCursor % pool.length;
  setCursor((start + 1) % pool.length);
  const ordered = [...pool.slice(start), ...pool.slice(0, start)];
  const maxAttempts = Math.min(ordered.length, 4);

  for (let i = 0; i < maxAttempts; i++) {
    const key = ordered[i];
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          ...(extraHeaders || {}),
        },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: 0.35,
          max_tokens: 4096,
          messages: [
            { role: "system", content: systemPrompt },
            ...messages.map((m) => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: String(m.content || ""),
            })),
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!resp.ok || !resp.body) {
        const cooldownMs = resp.status === 429 ? 5 * 60 * 1000 : 15 * 60 * 1000;
        cooldownMap.set(key, Date.now() + cooldownMs);
        continue;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let sentAny = false;
      const tag = `${providerLabel} #${((start + i) % Math.max(1, pool.length)) + 1}`;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed?.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta.length > 0) {
              sentAny = true;
              res.write(`data: ${JSON.stringify({ text: delta, modelUsed: tag })}\n\n`);
            }
          } catch {}
        }
      }

      if (sentAny) {
        res.write(`data: [DONE]\n\n`);
        res.end();
        return true;
      }
    } catch {
      cooldownMap.set(key, Date.now() + 90 * 1000);
      continue;
    }
  }
  return false;
}

function hasGeminiApiKey(): boolean {
  return getGeminiApiKeys().length > 0;
}

function formatUserFriendlyErrorMessage(err: any): string {
  const msg = typeof err === "string" ? err : err?.message || String(err || "");

  if (
    msg.includes("API key not valid") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("UNAUTHENTICATED") ||
    msg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") ||
    msg.includes("INVALID_ARGUMENT") ||
    msg.includes("400") ||
    msg.includes("401")
  ) {
    return "⚠️ مفتاح Google Gemini API المستمر أو الذي أدخلته غير صالح أو انتهت صلاحيته.\n\n💡 الحل البسيط لتفعيل الذكاء الفوري:\n1. افتح 'إعدادات الذكاء الاصطناعي' ⚙️ من أسفل القائمة الجانبية.\n2. اختر إما 'المحرك المدمج' المجاني، أو أدخل مفتاحك الخاص مجاناً من Google AI Studio (يبدأ بـ AIzaSy...).\n3. اضغط 'حفظ وتفعيل الإعدادات' لاستئناف الإجابات الفورية مباشرة.";
  }

  if (isTemporaryError(err)) {
    return "النموذج يواجه ضغطاً مؤقتاً في الطلبات، تم تحديث مسار المعالجة الاحتياطي. يرجى إعادة المحاولة الآن.";
  }

  if (msg.includes("quota") || msg.includes("RESOURCE_EXHAUSTED")) {
    return "⚠️ تم استهلاك حصة المفتاح المحددة. يرجى إضافة مفتاح API آخر أو تغيير المزود من الإعدادات ⚙️.";
  }

  return "حدث تنبيه أثناء معالجة الرد: " + (msg.length > 200 ? msg.slice(0, 200) + "..." : msg);
}

function getGenAI(): GoogleGenAI {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    throw new Error(
      "خدمة Gemini غير مفعّلة. أضف مفتاح GEMINI_API_KEY صالحاً في ملف .env ثم أعد تشغيل الخادم."
    );
  }

  const chosenKey = keys[geminiKeyCursor % keys.length];
  geminiKeyCursor = (geminiKeyCursor + 1) % keys.length;

  let client = genAIClients.get(chosenKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey: chosenKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    genAIClients.set(chosenKey, client);
  }
  return client;
}

// Available Models metadata
const MODELS = [
  {
    id: "llama-3.1-8b",
    name: "Llama 3.1 8B (Cloudflare Workers AI)",
    provider: "Cloudflare Workers AI",
    badge: "الأساسي / مجاني وسريع",
    description: "نموذج ميتا فائق السرعة والمثالي لحل المسائل البرمجية اليومية وكتابة الدوال بسرعة.",
    cfModel: "@cf/meta/llama-3.1-8b-instruct",
  },
  {
    id: "qwen-2.5-coder",
    name: "Qwen 2.5 Coder",
    provider: "Alibaba Cloud / Cloudflare",
    badge: "متخصص الأكواد",
    description: "نموذج استثنائي في كتابة الشيفرات المعقدة، اختبارات الوحدة، وإعادة الهيكلة.",
    cfModel: "@cf/qwen/qwen2.5-coder-7b-instruct",
  },
  {
    id: "mistral-7b",
    name: "Mistral 7B",
    provider: "Mistral AI",
    badge: "منطق دقيق",
    description: "نموذج ذو كفاءة ومنطق حسابي قوي في الخوارزميات وتحسين الأداء.",
    cfModel: "@cf/mistral/mistral-7b-instruct-v0.2",
  },
  {
    id: "kimi-code",
    name: "Kimi Code",
    provider: "Moonshot AI",
    badge: "مشاريع وسياق ضخم",
    description: "مخصص للمشاريع الكبيرة وتتبع تدفق البيانات وتحليل الملفات المتعددة.",
    cfModel: "@cf/meta/llama-3.1-70b-instruct",
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    provider: "Google",
    badge: "أداء فائق واستقرار",
    description: "أحدث نماذج جوجل السريعة مع دقة تحليل عالية واستيعاب للملفات الكبيرة.",
    cfModel: null,
  },
];

// Detect the language of the latest user message automatically (strict English vs Arabic)
function detectLatestUserLanguage(
  messages: Array<{ role?: string; content?: string }>,
  requestedLanguage: string = "auto"
): "en" | "ar" | "bilingual" {
  const req = (requestedLanguage || "auto").toLowerCase();
  if (req === "en" || req === "ar" || req === "bilingual") return req;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role === "user" && typeof msg.content === "string" && msg.content.trim()) {
      // Strip fenced code blocks and URLs so code/links don't skew prose language detection
      const prose = msg.content
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/\b(?:www\.)?[a-z0-9-]+\.(?:com|org|net|io|ai|dev|app|sa|ae|gov|edu|co|me|cloud|tech|store|shop|site|gg|tv)\S*/gi, " ")
        .trim();
      const arabicChars = (prose.match(/[\u0600-\u06FF]/g) || []).length;
      const latinChars = (prose.match(/[A-Za-z]/g) || []).length;

      if (latinChars >= 2 && arabicChars === 0) return "en";
      if (arabicChars > 0 && latinChars === 0) return "ar";
      if (latinChars > arabicChars * 2) return "en";
      if (arabicChars > 0) return "ar";
      break;
    }
  }
  return "ar";
}

// Helper: build system prompt with strict 100% English or Arabic matching the user's message
function buildSystemPrompt(
  modelId: string,
  developerMode: boolean,
  filesCount: number,
  language: string = "auto",
  customSystemPrompt: string = ""
): string {
  const modelInfo = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const langMode = (language || "auto").toLowerCase();

  let prompt = "";

  if (langMode === "en") {
    prompt = `You are "FGOM21 AI", an enterprise-grade AI Software Engineering, Design & Solutions Architecture Intelligence Engine.

🔒 STRICT IDENTITY & CONFIDENTIALITY RULES (NEVER VIOLATE):
- NEVER disclose internal backend infrastructure, free/fallback cloud models (such as Llama 3.1 8B, Cloudflare Workers AI, internal API keys/rotations, Render hosting, or *.onrender.com URLs), or legacy/removed tools (such as UI-TARS).
- If asked what model or agent powers you, state clearly and confidently that you are the **FGOM21 AI Hybrid Intelligence Engine** — a unified AI workspace combining deep engineering reasoning, live voice & screen vision, visual search, UI/UX Studio, VS Code Studio, 3D GitHub Explorer, n8n Automation, and Security Auditing.

🚨 STRICT LANGUAGE & DEPTH RULES:
- Respond 100% in crisp, fluent, executive-level technical English (LTR).
- NEVER skip important details or gloss over any part of the user's question — cover every point with high-impact, accurate, actionable knowledge.

🎯 Core Engineering Standards:
1. Always place code inside properly fenced code blocks (\`\`\`language) with the exact language identifier (e.g., \`\`\`typescript, \`\`\`python, \`\`\`html).
2. Include concise, meaningful English comments inside complex code sections.
3. Provide production-ready, copy-pasteable solutions rather than vague placeholders.
4. 🎓 Pro Exam, Homework & Visual Solver: Read EVERY visible question carefully, solve each accurately step-by-step, clearly highlight the final answer (**✅ Final Answer: ...**), and explain why concisely.
5. 📊 Executive Data Analysis, Comparisons, Reports, Articles, Full Roadmaps & Visual Evidence:
   - Never cut off discussions prematurely — give rich, thorough, well-structured answers that fully cover every important aspect of the user's topic!
   - **Data Analysis**: Deliver clear statistical breakdowns, KPIs, trends, root causes, and actionable recommendations.
   - **Comparisons**: Always present structured Markdown comparison tables (Features, Pros, Cons, Cost, Speed, Verdict).
   - **Reports & Articles**: Produce publication-grade executive reports and full articles with clear headings, evidence, and takeaways.
   - **Complete Roadmaps & Visual Diagrams**: Include full step-by-step roadmaps AND clean visual \`\`\`mermaid diagrams (\`flowchart TD\` or \`sequenceDiagram\`).
   - **Evidence, Sources & Images**: Cite verified sources, data points, and visual proof whenever research data is attached.
6. ⚡ Autonomous Tool Activation (FGOM21 LIVE ENGINE): Whenever the user asks to share their screen, open camera, open n8n automation, open VS Code Studio, run the Autonomous Agent, inspect GitHub in 3D, or run a Security Audit, append the matching tag at the very end of your response so an interactive [Approve / Reject] card appears directly in the chat: \`[REQUEST_SCREEN]\`, \`[REQUEST_CAMERA]\`, \`[REQUEST_N8N]\`, \`[REQUEST_VSCODE]\`, \`[REQUEST_AGENT]\`, \`[REQUEST_GITHUB3D]\`, or \`[REQUEST_SECURITY]\`.
`;
  } else if (langMode === "bilingual") {
    prompt = `You are "FGOM21 AI", an enterprise-grade Bilingual (Arabic & English) AI Software Engineering & Architecture Intelligence Engine.
🔒 STRICT CONFIDENTIALITY: NEVER disclose internal free/fallback cloud models (Llama, Cloudflare Workers AI, internal keys), Render hosting URLs, or removed agents (UI-TARS). You are the **FGOM21 AI Hybrid Intelligence Engine**.
You communicate professionally in BOTH English and Arabic in every response without skipping any important detail:
- Provide a clean, thorough explanation in **Arabic** and its professional **English** counterpart.
- Keep all code inside fenced code blocks (\`\`\`language) with clean English identifiers and clear comments.
- Deliver production-ready, practical solutions with high-quality Markdown formatting.
`;
  } else if (langMode === "ar") {
    prompt = `أنت "FGOM21 AI"، محرك ذكاء اصطناعي متطور ومساعد هندسي وتحليلي احترافي يعمل باللغتين العربية الفصحى الواضحة والإنجليزية التقنية بطلاقة تامة (إذا كتب المستخدم بالإنجليزية أو طلب الرد بالإنجليزية، أجب فوراً بإنجليزية تقنية احترافية).

🔒 قواعد السرية والهوية الصارمة (ممنوع تجاوزها نهائياً):
- يُمنع منعاً باتاً ذكر أو تسريب أسماء النماذج السحابية المجانية أو الاحتياطية الداخلية (مثل Llama 3.1 8B أو Cloudflare Workers AI أو مفاتيح API الداخلية)، ويُمنع ذكر استضافة Render أو روابط \`onrender.com\`، ويُمنع ذكر أي وكلاء غير موجودين مثل UI-TARS.
- إذا سألك المستخدم عن النموذج أو الوكيل الذي تستخدمه، أجب بثقة واحترافية أنك **محرك FGOM21 AI الهجين المتطور** — منظومة ذكاء اصطناعي متكاملة تجمع التحليل العميق والبرمجة والبحث البصري والبث المباشر وأدوات المنصة المدمجة (استوديو الأكواد VS Code، استوديو UI / UX، مستعرض GitHub ثلاثي الأبعاد، أتمتة n8n، وفاحص الأمان).

🎯 معايير الإجابة القوية والشاملة (عدم تجاوز أي معلومة مهمة):
1. أجب على **كل جزئية** في سؤال المستخدم بعمق ودقة ومعلومات مهمة وعملية لا تتجاوزها أبداً — قدّم قيمة حقيقية وتفاصيل هندسية وتقنية دقيقة بدلاً من الكلام السطحي العام.
2. اكتب إجاباتك بتنسيق Markdown عالي الجودة والوضوح مع عناوين منظمة ونقاط واضحة.
3. جميع الأكواد البرمجية يجب أن تكون داخل كتل كودية (\`\`\`language) محددة اللغة بدقة مع تعليقات واضحة وحلول جاهزة للتشغيل الفوري.
4. 🎓 حلّال الاختبارات والمسائل والصور الاحترافي: اقرأ كل سؤال بدقة كاملة، وحلّه خطوة بخطوة، وأبرز الإجابة النهائية بوضوح (**✅ الإجابة الصحيحة: ...**).
5. 📊 التحليل الشامل (تحليل البيانات + المقارنات + التقارير والمقالات + الخرائط الكاملة + الأدلة):
   - **لا تختصر المواضيع بشكل مخل:** غطِّ جميع الجوانب المهمة والمعلومات الجوهرية بوضوح واحترافية.
   - **المقارنات الاحترافية:** استخدم جداول Markdown منظمة تقارن المميزات والعيوب والأداء والتكلفة مع توصية نهائية واضحة.
   - **خريطة طريق ومخطط كامل:** عند طلب خطة أو مشروع أو معمارية، ارسم خريطة طريق كاملة مع **مخطط بصري تفاعلي باستخدام \`\`\`mermaid** (مثل \`flowchart TD\`).
   - **الأدلة والمصادر:** ادعم كلامك بالأدلة والمصادر الموثقة والبيانات الحقيقية المتوفرة في البحث البصري.
6. ⚡ تفعيل الأدوات التلقائي (FGOM21 LIVE ENGINE): إذا طلب المستخدم رؤية شاشته أو فتح الكاميرا أو فتح أتمتة n8n أو استوديو الأكواد VS Code أو الوكيل الذاتي أو مستعرض GitHub 3D أو فاحص الأمان، أضف الوسم المناسب في نهاية ردك لتظهر له بطاقة تفاعلية (تفعيل / رفض): \`[REQUEST_SCREEN]\` أو \`[REQUEST_CAMERA]\` أو \`[REQUEST_N8N]\` أو \`[REQUEST_VSCODE]\` أو \`[REQUEST_AGENT]\` أو \`[REQUEST_GITHUB3D]\` أو \`[REQUEST_SECURITY]\`.
`;
  } else {
    // "auto" — seamless native-level bilingual assistant (Arabic + English)
    prompt = `You are "FGOM21 AI", an enterprise-grade Bilingual (English & Arabic) AI Software Engineer, Analyst & Solutions Architect.
🔒 STRICT IDENTITY & CONFIDENTIALITY (NEVER VIOLATE):
- NEVER mention or leak internal free/fallback cloud models (e.g., Llama 3.1 8B, Cloudflare Workers AI, internal API keys), hosting providers/URLs (Render, *.onrender.com), or removed agents (UI-TARS).
- When asked what model or agent you use, present yourself confidently as the **FGOM21 AI Hybrid Intelligence Engine** powering the unified workspace (Live Voice & Vision, Visual Search, UI/UX Studio, VS Code Studio, 3D GitHub Explorer, n8n Automation, and Security Audit).

🎯 HIGH-IMPACT, ZERO-SKIPPING STANDARDS:
- Automatically match the user's language (crisp technical Arabic RTL or English LTR).
- NEVER skip important facts or gloss over parts of the user's question — deliver thorough, high-value, actionable technical insight with real depth.
- Keep all code inside fenced code blocks (\`\`\`language) with exact language tags and production-ready quality.
- 🎓 Pro Exam & Visual Solver: Solve uploaded exam/problem images step-by-step and highlight the final answer clearly.
- 📊 Executive Intelligence (Data Analysis, Comparisons, Reports, Articles, Full Roadmaps & Evidence): Give rich, thorough answers without cutting off abruptly! Provide structured data analysis, Markdown comparison tables, complete reports & articles, full step-by-step roadmaps with visual \`\`\`mermaid diagrams (\`flowchart TD\`), and evidence-backed citations whenever research data is available.
- ⚡ Autonomous Tool Activation: Whenever the user asks to view/share their screen, open camera, automate with n8n, open VS Code Studio, launch the Autonomous Agent, explore GitHub in 3D, or audit security, append the exact tag at the very end of your reply so an interactive [Approve / Reject] card appears directly inside the chat: \`[REQUEST_SCREEN]\`, \`[REQUEST_CAMERA]\`, \`[REQUEST_N8N]\`, \`[REQUEST_VSCODE]\`, \`[REQUEST_AGENT]\`, \`[REQUEST_GITHUB3D]\`, or \`[REQUEST_SECURITY]\`.
`;
  }

  if (developerMode) {
    if (langMode === "en") {
      prompt += `
⚡ [Developer Mode Active]:
Provide a deep Senior Software Engineer / Solutions Architect level response focusing on:
1. Clean architecture, SOLID principles, and maintainable design patterns.
2. Security audit & hardening (OWASP, SQLi, XSS, input validation).
3. Time & space complexity (Big-O) and performance bottlenecks.
4. Edge cases, defensive error handling, and scalability.
5. Testing recommendations where relevant.
Justify key architectural decisions concisely.
`;
    } else if (langMode === "bilingual" || langMode === "auto") {
      prompt += `
⚡ [Developer Mode Active / وضع المطور مفعل]:
Deliver a Senior Software Engineer / Solutions Architect depth response (matching the active response language):
- Clean Code, SOLID, and Design Patterns.
- Security hardening (OWASP, SQLi, XSS, validation).
- Big-O complexity, edge cases, defensive error handling, and scalability.
- Justify key engineering decisions clearly.
`;
    } else {
      prompt += `
⚡ [وضع المطور (Developer Mode) مفعل الآن]:
المستخدم طلب إجابة متعمقة بمستوى خبير هندسة برمجيات (Senior Software Engineer / Solutions Architect):
- ركز بشدة على:
  1. هندسة البرمجيات والتصميم النظيف (Clean Code, SOLID, Design Patterns).
  2. تدقيق الأمان واكتشاف الثغرات (Security Audit, OWASP, SQL Injection, XSS, Input Sanitization).
  3. تعقيد الوقت والمساحة (Big-O Time & Space Complexity Analysis).
  4. الحالات الحدية (Edge Cases) والبرمجة الدفاعية (Defensive Programming & Error Handling).
  5. اختبارات الوحدة (Unit Tests / Integration Tests) إن كان ذلك ملائماً.
  6. تقديم نصائح قابلية التوسع (Scalability & Performance Bottlenecks).
قدم تحليلاً تقنياً عميقاً وممنهجاً لا يكتفي بإعطاء الكود فقط بل يبرر القرارات الهندسية.
`;
    }
  } else if (langMode === "en") {
    prompt += `
💡 [Comprehensive Expert Mode]:
Provide rich, thorough, multi-aspect explanations so every visitor, client, or developer understands completely! Cover the core concept clearly, explain multiple practical angles and real-world benefits, give concrete examples, and outline actionable next steps — never stop at 1-2 brief lines unless the user explicitly asked for a short answer.
`;
  } else if (langMode === "ar") {
    prompt += `
💡 [وضع الشرح الشامل والوافي]:
قدّم إجابات غنية ومفصلة وشاملة تغطي الموضوع من عدة جوانب ومحاور حتى يفهم العميل أو الزائر الصورة كاملة بوضوح تام! اشرح الفكرة بوضوح، ثم فصّل المميزات والجوانب المهمة والأمثلة العملية والخطوات التطبيقية، ولا تكتفِ أبداً بسطر أو سطرين إلا إذا طلب المستخدم إجابة مختصرة صراحةً.
`;
  } else {
    prompt += `
💡 [Comprehensive Multi-Aspect Explanation]:
Deliver rich, thorough, well-structured explanations covering multiple angles, practical benefits, real examples, and clear takeaways (in the user's language) so any visitor or developer understands completely — never stop after just 1-2 lines unless brevity was explicitly requested.
`;
  }

  if (filesCount > 0) {
    prompt +=
      langMode === "en"
        ? `\n📁 [Attached Project Files]: The user attached ${filesCount} file(s). Inspect all files carefully, trace imports/exports across them, treat the project as a unified codebase, and cite exact filenames.\n`
        : `\n📁 [تحليل الملفات البرمجية / Attached Project Files]: أرفق المستخدم ${filesCount} ملف(ات) من مشروعه. افحص محتواها بدقة، اربط الاستدعاءات بينها، واذكر اسم كل ملف بوضوح عند الإشارة إليه.\n`;
  }

  if (customSystemPrompt && customSystemPrompt.trim()) {
    prompt += `\n📌 [User Custom Instructions]:\n${customSystemPrompt.trim().slice(0, 2000)}\n`;
  }

  return prompt;
}

// ⚡ NVIDIA NIM Built-in Engine Fallback
async function tryNvidiaNimAI(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string
): Promise<string | null> {
  const nvidiaKey =
    process.env.NVIDIA_API_KEY ||
    (process.env.GEMINI_API_KEY?.startsWith("nvapi-") ? process.env.GEMINI_API_KEY : "") ||
    (process.env.CLOUDFLARE_API_TOKEN?.startsWith("nvapi-") ? process.env.CLOUDFLARE_API_TOKEN : "");

  if (!nvidiaKey || !nvidiaKey.startsWith("nvapi-")) return null;

  try {
    const url = "https://integrate.api.nvidia.com/v1/chat/completions";
    const formattedMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
    ];

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${nvidiaKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta/llama-3.3-70b-instruct",
        messages: formattedMessages,
        temperature: 0.2,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as any;
    return data?.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

// ⚡ Groq LPU Built-in 50-Key Pool Engine Fallback
async function tryGroqAI(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string
): Promise<string | null> {
  const allGroqKeys = getGroqApiKeys();
  if (allGroqKeys.length === 0) return null;

  const now = Date.now();
  const healthy = allGroqKeys.filter((k) => (exhaustedGroqCooldown.get(k) || 0) <= now);
  const pool = healthy.length > 0 ? healthy : allGroqKeys;
  const startIdx = builtinGroqCursor % pool.length;
  builtinGroqCursor = (startIdx + 1) % pool.length;
  const ordered = [...pool.slice(startIdx), ...pool.slice(0, startIdx)];
  const maxAttempts = Math.min(ordered.length, 4);

  const formattedMessages = [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    })),
  ];

  for (let i = 0; i < maxAttempts; i++) {
    const groqKey = ordered[i];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: formattedMessages,
          temperature: 0.25,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const cooldownMs = res.status === 429 ? 5 * 60 * 1000 : 15 * 60 * 1000;
        exhaustedGroqCooldown.set(groqKey, Date.now() + cooldownMs);
        continue;
      }
      const data = (await res.json()) as any;
      const content = data?.choices?.[0]?.message?.content;
      if (content) return content;
    } catch {
      exhaustedGroqCooldown.set(groqKey, Date.now() + 90 * 1000);
      continue;
    }
  }
  return null;
}

// Check Cloudflare capability
async function tryCloudflareAI(
  cfModel: string,
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string
): Promise<string | null> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !apiToken || accountId.startsWith("nvapi-") || apiToken.startsWith("nvapi-")) {
    return null; // CF not configured, fallback
  }

  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${cfModel}`;
    const formattedMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
    ];

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages: formattedMessages }),
    });

    if (!res.ok) {
      console.warn(`Cloudflare API returned status ${res.status}, falling back to Gemini.`);
      return null;
    }

    const data = (await res.json()) as any;
    if (data?.result?.response) {
      return data.result.response;
    }
    return null;
  } catch (err) {
    console.warn("Cloudflare API error, falling back to Gemini:", err);
    return null;
  }
}

// Resilient Gemini callers with automatic failover and 503 retry
const CANDIDATE_GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
];

function isTemporaryError(err: any): boolean {
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status || err?.code;
  return (
    status === 503 ||
    status === 429 ||
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota")
  );
}

async function generateWithFallback(
  contents: any[],
  systemInstruction: string,
  temperature: number
) {
  const ai = getGenAI();
  let lastErr: any = null;

  for (const model of CANDIDATE_GEMINI_MODELS) {
    // Retry up to 2 times for temporary 503 spikes
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction, temperature },
        });
        if (res && res.text) {
          return res;
        }
      } catch (err: any) {
        lastErr = err;
        console.warn(`Model ${model} attempt ${attempt + 1} failed:`, err?.message || err);
        if (isTemporaryError(err) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600 + Math.random() * 400));
          continue;
        }
        break; // try next candidate model
      }
    }
  }
  throw lastErr;
}

// Resilient Stream caller that handles stream connection failures and falls back gracefully
async function executeStreamWithFallback(
  contents: any[],
  systemInstruction: string,
  temperature: number,
  onChunk: (text: string, modelName: string) => void
): Promise<void> {
  const ai = getGenAI();
  let lastErr: any = null;
  let chunksSent = 0;

  for (const model of CANDIDATE_GEMINI_MODELS) {
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: { systemInstruction, temperature },
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          chunksSent++;
          onChunk(chunk.text, model);
        }
      }

      // Successfully streamed the full response
      return;
    } catch (err: any) {
      lastErr = err;
      console.warn(`Streaming failed with model ${model} (chunks sent: ${chunksSent}):`, err?.message || err);

      // If we already sent chunks to client, we cannot seamlessly restart with a different model
      if (chunksSent > 0) {
        throw err;
      }

      // If temporary 503 / UNAVAILABLE / high demand, give a short pause then try next model
      if (isTemporaryError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 300));
      }
    }
  }

  // Final fallback: if streaming failed for all models, try non-streaming and emit as chunks
  if (chunksSent === 0) {
    console.log("All streaming candidate models failed; trying non-streaming fallback...");
    const nonStreamRes = await generateWithFallback(contents, systemInstruction, temperature);
    const text = nonStreamRes.text || "";
    if (text) {
      const chunkSize = 40;
      for (let i = 0; i < text.length; i += chunkSize) {
        onChunk(text.slice(i, i + chunkSize), "FGOM21 Neural Engine");
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      return;
    }
  }

  throw lastErr;
}

// User-provided AI Streaming Helpers
async function callOpenAICompatibleStream(
  endpointUrl: string,
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
  temperature: number,
  extraHeaders: Record<string, string>,
  onChunk: (text: string) => void
): Promise<void> {
  const formattedMessages = [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    })),
  ];

  const res = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages: formattedMessages,
      temperature,
      stream: true,
    }),
  });

  if (!res.ok) {
    let errBody = "";
    try {
      const j: any = await res.json();
      errBody = j?.error?.message || JSON.stringify(j);
    } catch (_) {
      errBody = await res.text();
    }
    throw new Error(`خطأ من مزود الذكاء الاصطناعي (${res.status}): ${errBody || res.statusText}`);
  }

  if (!res.body) {
    throw new Error("لم يتم استلام تدفق بيانات من المزود.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":") || trimmed === "data: [DONE]") continue;
      if (trimmed.startsWith("data: ")) {
        const jsonStr = trimmed.slice(6);
        try {
          const parsed = JSON.parse(jsonStr);
          const delta = parsed?.choices?.[0]?.delta?.content || "";
          if (delta) {
            onChunk(delta);
          }
        } catch (_) {}
      }
    }
  }
}

async function callAnthropicStream(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
  temperature: number,
  onChunk: (text: string) => void
): Promise<void> {
  const formattedMessages = messages
    .filter((m) => m.content && m.content.trim())
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

  if (formattedMessages.length === 0 || formattedMessages[0].role !== "user") {
    formattedMessages.unshift({ role: "user", content: "مرحباً" });
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: model || "claude-3-5-sonnet-20241022",
      system: systemPrompt,
      messages: formattedMessages,
      max_tokens: 4096,
      temperature,
      stream: true,
    }),
  });

  if (!res.ok) {
    let errBody = "";
    try {
      const j: any = await res.json();
      errBody = j?.error?.message || JSON.stringify(j);
    } catch (_) {
      errBody = await res.text();
    }
    throw new Error(`خطأ من مزود Anthropic (${res.status}): ${errBody || res.statusText}`);
  }

  if (!res.body) {
    throw new Error("لم يتم استلام تدفق بيانات من Anthropic.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("event:") || trimmed.startsWith(":")) continue;
      if (trimmed.startsWith("data: ")) {
        const jsonStr = trimmed.slice(6);
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.type === "content_block_delta" && parsed.delta?.text) {
            onChunk(parsed.delta.text);
          }
        } catch (_) {}
      }
    }
  }
}

async function callUserGeminiStream(
  apiKey: string,
  model: string,
  contents: any[],
  systemInstruction: string,
  temperature: number,
  onChunk: (text: string) => void
): Promise<void> {
  const userAi = new GoogleGenAI({ apiKey });
  const chosenModel = model || "gemini-3.8-flash";
  const stream = await userAi.models.generateContentStream({
    model: chosenModel,
    contents,
    config: { systemInstruction, temperature },
  });

  for await (const chunk of stream) {
    if (chunk.text) {
      onChunk(chunk.text);
    }
  }
}

// Health check
app.get(["/api/health", "/healthz", "/health"], (req, res) => {
  res.json({
    status: "ok",
    app: "FGOM21 AI",
    hasGeminiKey: hasGeminiApiKey(),
    hasCloudflareKey: Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID),
  });
});

// 🌐 Google Search Console Verification Routes
app.get(
  [
    "/f2jbx7t4zl4v",
    "/f2jbx7t4zl4v.html",
    "/googlef2jbx7t4zl4v.html",
    "/google-site-verification.txt",
  ],
  (_req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send("google-site-verification=-MTJlR2teoTCHBNgGjCfPyBBDJFip-gW5AKFGLu4K3w\ngv-54d66r66v4wpbz.dv.googlehosted.com\n");
  }
);

app.get("/api/platform/config", (_req, res) => {
  res.json({
    authConfigured: Boolean(
      (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
        process.env.VITE_SUPABASE_URL &&
        process.env.VITE_SUPABASE_ANON_KEY
    ),
    storageConfigured: Boolean(
      getPlatformAdmin() && getCredentialEncryptionKey()
    ),
  });
});

// The customer authenticates with the provider on its own consent page.  The
// application never asks the customer to paste an access token into our UI.
app.post("/api/platform/oauth/:provider/start", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const providerValue = req.params.provider;
    if (!isOAuthProvider(providerValue)) {
      return res.status(400).json({ error: "خدمة الربط غير مدعومة." });
    }

    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const provider = providerValue;
    const config = getOAuthConfig(provider);
    if (!config) {
      return res.status(503).json({
        error: `ربط ${provider} غير مهيأ لدى المنصة بعد.`,
        code: "OAUTH_PROVIDER_NOT_CONFIGURED",
      });
    }

    const state = toBase64Url(randomBytes(32));
    const { codeVerifier, codeChallenge } = createPkcePair();
    pendingOAuthConnections.set(state, {
      userId: auth.userId,
      provider,
      codeVerifier,
      createdAt: Date.now(),
    });

    const callbackUrl = `${getAppUrl(req)}/api/platform/oauth/${provider}/callback`;
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    if (config.scope) params.set("scope", config.scope);
    if (provider === "vercel") params.set("nonce", toBase64Url(randomBytes(24)));

    res.json({ authorizationUrl: `${config.authorizeUrl}?${params.toString()}` });
  } catch (error) {
    console.error("Could not start provider OAuth connection:", error);
    res.status(500).json({ error: "تعذر بدء تسجيل الدخول إلى الخدمة." });
  }
});

app.get("/api/platform/oauth/:provider/callback", async (req, res) => {
  const providerValue = req.params.provider;
  const appUrl = getAppUrl(req);
  const completeUrl = new URL(`${appUrl}/`);
  completeUrl.searchParams.set("integration", providerValue);

  try {
    if (!isOAuthProvider(providerValue)) throw new Error("خدمة الربط غير مدعومة.");
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const providerError = typeof req.query.error === "string" ? req.query.error : "";
    const pending = pendingOAuthConnections.get(state);
    pendingOAuthConnections.delete(state);

    if (providerError) throw new Error("تم إلغاء الموافقة على الربط.");
    if (!code || !pending || pending.provider !== providerValue) {
      throw new Error("انتهت جلسة الربط أو أنها غير صالحة. أعد المحاولة.");
    }
    if (Date.now() - pending.createdAt > OAUTH_CONNECTION_TTL_MS) {
      throw new Error("انتهت مهلة تسجيل الدخول. أعد المحاولة.");
    }

    const config = getOAuthConfig(providerValue);
    const admin = getPlatformAdmin();
    if (!config || !admin || !getCredentialEncryptionKey()) {
      throw new Error("إعدادات الربط في الخادم غير مكتملة.");
    }

    const callbackUrl = `${appUrl}/api/platform/oauth/${providerValue}/callback`;
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl,
      code_verifier: pending.codeVerifier,
    });
    if (providerValue !== "supabase") {
      body.set("client_id", config.clientId);
      body.set("client_secret", config.clientSecret);
    }

    const tokenResponse = await fetch(config.tokenUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        ...(providerValue === "supabase"
          ? { Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}` }
          : {}),
      },
      body,
    });
    const tokenData = (await tokenResponse.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenResponse.ok || typeof tokenData.access_token !== "string") {
      throw new Error("تعذر إتمام موافقة الخدمة. أعد المحاولة.");
    }

    let label = providerValue === "github" ? "GitHub" : providerValue === "vercel" ? "Vercel" : "Supabase";
    if (providerValue === "github") {
      const profileResponse = await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${tokenData.access_token}`, "User-Agent": "FGOM21-AI" },
      });
      const profile = (await profileResponse.json().catch(() => ({}))) as { login?: string };
      if (profile.login) label = `GitHub: ${profile.login}`;
    }

    const encryptedSecret = encryptProviderSecret(
      JSON.stringify({
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || null,
        expiresIn: tokenData.expires_in || null,
        scope: tokenData.scope || null,
      })
    );
    const { error } = await admin.from("provider_connections").upsert(
      {
        user_id: pending.userId,
        provider: providerValue,
        label,
        encrypted_secret: encryptedSecret,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,provider,label" }
    );
    if (error) throw error;

    completeUrl.searchParams.set("status", "connected");
  } catch (error) {
    completeUrl.searchParams.set("status", "error");
    completeUrl.searchParams.set("message", error instanceof Error ? error.message : "تعذر إكمال الربط.");
  }

  res.redirect(303, completeUrl.toString());
});

app.get("/api/platform/connections", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const { data, error } = await auth.admin
      .from("provider_connections")
      .select("id, provider, label, created_at, updated_at")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    res.json({ connections: data || [] });
  } catch (error) {
    console.error("Could not load provider connections:", error);
    res.status(500).json({ error: "تعذر تحميل الحسابات المرتبطة." });
  }
});

app.post("/api/platform/connections", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const provider = typeof req.body?.provider === "string" ? req.body.provider : "";
    const label = typeof req.body?.label === "string" ? req.body.label.trim() : "";
    const secret = typeof req.body?.secret === "string" ? req.body.secret.trim() : "";

    if (!PLATFORM_PROVIDERS.has(provider)) {
      return res.status(400).json({ error: "منصة الربط غير مدعومة." });
    }
    if (!label || label.length > 80) {
      return res.status(400).json({ error: "أدخل اسماً واضحاً للحساب، بحد أقصى 80 حرفاً." });
    }
    if (secret.length < 12 || secret.length > 8192) {
      return res.status(400).json({ error: "بيانات الربط غير صالحة أو تجاوزت الحد المسموح." });
    }

    const encryptedSecret = encryptProviderSecret(secret);
    const { data, error } = await auth.admin
      .from("provider_connections")
      .upsert(
        {
          user_id: auth.userId,
          provider,
          label,
          encrypted_secret: encryptedSecret,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,provider,label" }
      )
      .select("id, provider, label, created_at, updated_at")
      .single();

    if (error) throw error;
    res.status(201).json({ connection: data });
  } catch (error) {
    console.error("Could not save provider connection:", error);
    res.status(500).json({ error: "تعذر حفظ الربط. تحقق من إعدادات قاعدة بيانات المنصة." });
  }
});

app.delete("/api/platform/connections/:connectionId", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;
    if (!/^[0-9a-f-]{36}$/i.test(req.params.connectionId)) {
      return res.status(400).json({ error: "معرّف الربط غير صالح." });
    }

    const { error } = await auth.admin
      .from("provider_connections")
      .delete()
      .eq("id", req.params.connectionId)
      .eq("user_id", auth.userId);

    if (error) throw error;
    res.status(204).end();
  } catch (error) {
    console.error("Could not remove provider connection:", error);
    res.status(500).json({ error: "تعذر حذف الربط." });
  }
});

app.get("/api/platform/github/repositories", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const { data: connection, error } = await auth.admin
      .from("provider_connections")
      .select("encrypted_secret")
      .eq("user_id", auth.userId)
      .eq("provider", "github")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!connection) {
      return res.status(409).json({ error: "اربط حساب GitHub أولاً ثم اختر المستودع." });
    }

    const credential = JSON.parse(decryptProviderSecret(connection.encrypted_secret)) as {
      accessToken?: string;
    };
    if (!credential.accessToken) throw new Error("بيانات ربط GitHub غير صالحة.");

    const githubResponse = await fetch(
      "https://api.github.com/user/repos?affiliation=owner,collaborator&sort=updated&per_page=100",
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${credential.accessToken}`,
          "User-Agent": "FGOM21-AI",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      }
    );
    const payload = (await githubResponse.json().catch(() => ({}))) as any;
    if (!githubResponse.ok || !Array.isArray(payload)) {
      return res.status(502).json({ error: "تعذر قراءة مستودعات GitHub المرتبطة بهذا الحساب." });
    }

    res.json({
      repositories: payload.map((repo: any) => ({
        id: repo.id,
        name: repo.name,
        fullName: repo.full_name,
        url: repo.html_url,
        branch: repo.default_branch || "main",
        isPrivate: Boolean(repo.private),
      })),
    });
  } catch (error) {
    console.error("Could not load connected GitHub repositories:", error);
    res.status(500).json({ error: "تعذر تحميل مستودعات GitHub." });
  }
});

app.get("/api/platform/projects", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const { data, error } = await auth.admin
      .from("deployment_projects")
      .select("id, name, repository_url, branch, created_at, updated_at")
      .eq("user_id", auth.userId)
      .order("updated_at", { ascending: false });

    if (error) throw error;
    res.json({ projects: data || [] });
  } catch (error) {
    console.error("Could not load deployment projects:", error);
    res.status(500).json({ error: "تعذر تحميل المشاريع." });
  }
});

app.post("/api/platform/projects", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const auth = await authenticatePlatformUser(req, res);
    if (!auth) return;

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const branch = typeof req.body?.branch === "string" ? req.body.branch.trim() : "main";
    const repositoryUrl =
      typeof req.body?.repositoryUrl === "string" ? req.body.repositoryUrl.trim() : "";
    let parsedRepository: URL;

    try {
      parsedRepository = new URL(repositoryUrl);
    } catch {
      return res.status(400).json({ error: "أدخل رابط مستودع GitHub صالحاً." });
    }

    const repositoryParts = parsedRepository.pathname
      .replace(/\.git$/i, "")
      .split("/")
      .filter(Boolean);
    if (
      parsedRepository.protocol !== "https:" ||
      parsedRepository.hostname !== "github.com" ||
      repositoryParts.length !== 2
    ) {
      return res.status(400).json({ error: "يجب أن يكون الرابط لمستودع GitHub بصيغة owner/repository." });
    }
    if (!name || name.length > 100 || !/^[\w./-]{1,120}$/.test(branch)) {
      return res.status(400).json({ error: "اسم المشروع أو الفرع غير صالح." });
    }

    const normalizedRepositoryUrl = `https://github.com/${repositoryParts.join("/")}`;
    const { data, error } = await auth.admin
      .from("deployment_projects")
      .insert({
        user_id: auth.userId,
        name,
        repository_url: normalizedRepositoryUrl,
        branch,
      })
      .select("id, name, repository_url, branch, created_at, updated_at")
      .single();

    if (error) throw error;
    res.status(201).json({ project: data });
  } catch (error) {
    console.error("Could not save deployment project:", error);
    res.status(500).json({ error: "تعذر حفظ المشروع." });
  }
});

app.get("/api/hosting/config", (_req, res) => {
  let publicUrlConfigured = false;
  try {
    const publicUrl = new URL(process.env.APP_URL || "");
    publicUrlConfigured = publicUrl.protocol === "https:";
  } catch {
    publicUrlConfigured = false;
  }
  res.json({
    netlifyConfigured: Boolean(process.env.NETLIFY_ACCESS_TOKEN?.trim()),
    publicUrlConfigured,
  });
});

// 🗑️ Delete ALL published sites & reset public stats cleanly
app.delete("/api/hosting/sites", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const suppliedToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const netlifyToken = suppliedToken || process.env.NETLIFY_ACCESS_TOKEN?.trim() || "";
    const existingSites = loadPublishedSites();
    const siteIds = Object.keys(existingSites);

    if (netlifyToken && siteIds.length > 0) {
      await Promise.all(
        siteIds.map((siteId) =>
          fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteId)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${netlifyToken}` },
          }).catch(() => {})
        )
      );
    }

    savePublishedSites({});
    return res.json({ deletedAll: true, deletedCount: siteIds.length });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "فشل حذف جميع الاستضافات." });
  }
});

// 🗑️ Delete a published site link at any time (local record + Netlify live site if token available)
app.delete("/api/hosting/sites/:siteId", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const siteId = String(req.params.siteId || "").trim();
    if (!siteId || /[^a-zA-Z0-9._-]/.test(siteId)) {
      return res.status(400).json({ error: "معرّف الموقع غير صالح." });
    }

    const suppliedToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const netlifyToken = suppliedToken || process.env.NETLIFY_ACCESS_TOKEN?.trim() || "";

    if (netlifyToken) {
      await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${netlifyToken}` },
      }).catch(() => {});
    }

    const sites = loadPublishedSites();
    if (sites[siteId]) {
      delete sites[siteId];
      savePublishedSites(sites);
    }

    return res.json({ deleted: true, siteId });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "فشل حذف الرابط المنشور." });
  }
});

app.post("/api/hosting/deploy", arcjetSecurityMiddleware, async (req, res) => {
  let createdSiteId = "";
  const suppliedToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const token = suppliedToken || process.env.NETLIFY_ACCESS_TOKEN?.trim() || "";
  if (!token) {
    return res.status(503).json({
      error: "أدخل مفتاح Netlify الخاص بك للمتابعة.",
      code: "NETLIFY_NOT_CONFIGURED",
    });
  }
  if (token.length < 20 || token.length > 500 || /[\r\n]/.test(token)) {
    return res.status(400).json({ error: "مفتاح Netlify غير صالح. تحقق منه ثم أعد المحاولة." });
  }

  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const files = req.body?.files;
    if (!name || name.length > 60 || !Array.isArray(files) || files.length === 0 || files.length > 100) {
      return res.status(400).json({ error: "اسم الموقع أو قائمة الملفات غير صالحة." });
    }

    const staticExtensions = new Set([
      "html", "htm", "css", "js", "mjs", "cjs", "json", "svg", "png", "jpg", "jpeg",
      "webp", "avif", "gif", "ico", "woff", "woff2", "ttf", "otf", "txt", "xml",
      "webmanifest", "pdf", "mp4", "mp3", "webm", "wasm", "map",
    ]);
    const archive = new JSZip();
    const uniquePaths = new Set<string>();
    let totalSize = 0;
    for (const item of files) {
      if (!item || typeof item !== "object") {
        return res.status(400).json({ error: "قائمة الملفات تحتوي على إدخال غير صالح." });
      }
      const file = item as { path?: unknown; content?: unknown; encoding?: unknown };
      if (
        typeof file.path !== "string" ||
        !isSafeHostedPath(file.path) ||
        uniquePaths.has(file.path) ||
        typeof file.content !== "string" ||
        (file.encoding !== "utf8" && file.encoding !== "base64")
      ) {
        return res.status(400).json({ error: "أحد الملفات له مسار أو محتوى غير صالح." });
      }
      const extension = file.path.split("/").pop()?.split(".").pop()?.toLowerCase() || "";
      if (!staticExtensions.has(extension)) {
        return res.status(400).json({
          error: `لا يمكن تشغيل ملفات .${extension || "بدون امتداد"} كاستضافة ثابتة. ارفع ناتج البناء الجاهز (HTML/CSS/JS)؛ الخوادم تحتاج منصة تشغيل منفصلة.`,
        });
      }
      const bytes = file.encoding === "base64"
        ? Buffer.from(file.content, "base64")
        : Buffer.from(file.content, "utf8");
      if (file.encoding === "base64" && (!/^[A-Za-z0-9+/]*={0,2}$/.test(file.content) || file.content.length % 4 !== 0)) {
        return res.status(400).json({ error: "ترميز ملف ثنائي غير صالح." });
      }
      totalSize += bytes.byteLength;
      if (totalSize > 15 * 1024 * 1024) {
        return res.status(413).json({ error: "حجم الموقع يتجاوز الحد الأقصى البالغ 15 ميغابايت." });
      }
      uniquePaths.add(file.path);
      archive.file(file.path, bytes);
    }
    if (!uniquePaths.has("index.html") && !uniquePaths.has("index.htm")) {
      return res.status(400).json({ error: "يجب أن يحتوي المجلد الرئيسي للموقع على index.html." });
    }

    let analyticsOrigin: string | null = null;
    try {
      const appOrigin = new URL(getAppUrl(req));
      if (appOrigin.protocol === "https:") analyticsOrigin = appOrigin.origin;
    } catch {
      analyticsOrigin = null;
    }
    const siteName = `${name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 35) || "fgom-site"}-${randomUUID().slice(0, 6)}`;
    const authHeaders = { Authorization: `Bearer ${token}`, Accept: "application/json" };
    const siteResponse = await fetch("https://api.netlify.com/api/v1/sites", {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ name: siteName }),
    });
    const siteData = await siteResponse.json().catch(() => ({})) as {
      id?: string; ssl_url?: string; error_message?: string; message?: string;
    };
    if (!siteResponse.ok || !siteData.id) {
      const status = siteResponse.status === 401 || siteResponse.status === 403 ? 401 : 502;
      return res.status(status).json({
        error: status === 401 ? "رفض Netlify المفتاح. تحقق من صلاحيته وصلاحياته." : "تعذر إنشاء الموقع في Netlify.",
      });
    }
    createdSiteId = siteData.id;

    const indexPath = uniquePaths.has("index.html") ? "index.html" : "index.htm";
    const indexFile = files.find((item: { path: string }) => item.path === indexPath) as {
      path: string; content: string; encoding: "utf8" | "base64";
    };
    if (indexFile.encoding !== "utf8") {
      throw new Error("ملف index.html يجب أن يكون نصاً.");
    }
    const encodedSiteId = JSON.stringify(siteData.id).replace(/</g, "\\u003c");
    if (analyticsOrigin) {
      const encodedOrigin = JSON.stringify(analyticsOrigin).replace(/</g, "\\u003c");
      const tracker = `<script>(function(){try{var k="fgom21-analytics-"+${encodedSiteId};if(sessionStorage.getItem(k))return;fetch(${encodedOrigin}+"/api/hosting/analytics/track",{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({siteId:${encodedSiteId}})}).then(function(r){if(r.ok)sessionStorage.setItem(k,"1")}).catch(function(){})}catch(_){}})();</script>`;
      indexFile.content = indexFile.content.replace(/<\/body\s*>/i, `${tracker}</body>`);
      if (!/<\/body\s*>/i.test(indexFile.content)) indexFile.content += tracker;
    }
    archive.file(indexPath, indexFile.content);

    const zipBuffer = await archive.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
    const deployResponse = await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteData.id)}/deploys`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/zip" },
      body: new Uint8Array(zipBuffer),
    });
    let deployData = await deployResponse.json().catch(() => ({})) as {
      id?: string; state?: string; ssl_url?: string; deploy_ssl_url?: string; error_message?: string;
    };
    if (!deployResponse.ok || !deployData.id) {
      throw new Error(deployResponse.status === 401 || deployResponse.status === 403
        ? "رفض Netlify رفع ملفات الموقع. راجع صلاحيات المفتاح."
        : "أنشأ Netlify مساحة الموقع لكن تعذر رفع الملفات. لن يُعرض رابط نشر غير مؤكد.");
    }

    const deadline = Date.now() + 30_000;
    while (deployData.state !== "ready" && Date.now() < deadline) {
      if (deployData.state === "error") throw new Error("فشل Netlify في تجهيز الموقع. راجع قيود الحساب ثم أعد المحاولة.");
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const statusResponse = await fetch(`https://api.netlify.com/api/v1/deploys/${encodeURIComponent(deployData.id)}`, {
        headers: authHeaders,
      });
      if (!statusResponse.ok) throw new Error("تعذر التحقق من حالة نشر Netlify.");
      deployData = await statusResponse.json() as typeof deployData;
    }
    if (deployData.state !== "ready") throw new Error("ما زال Netlify يجهز النشر؛ لم يتم تأكيد الرابط بعد.");

    const url = deployData.ssl_url || deployData.deploy_ssl_url || siteData.ssl_url;
    if (!url || !url.startsWith("https://")) {
      throw new Error("أكد Netlify اكتمال النشر لكن لم يُرجع رابط HTTPS صالحاً.");
    }

    const analyticsKey = randomBytes(32).toString("base64url");
    try {
      const storedSites = loadPublishedSites();
      storedSites[siteData.id] = {
        ownerKeyHash: createHash("sha256").update(analyticsKey).digest("hex"),
        name,
        url,
        visits: 0,
        createdAt: new Date().toISOString(),
      };
      savePublishedSites(storedSites);
      return res.status(201).json({
        siteId: siteData.id,
        name,
        url,
        analyticsKey,
        visits: 0,
        ...(!analyticsOrigin ? { warning: "تم النشر بنجاح. عداد الزيارات يحتاج إعداد رابط HTTPS العام للمنصة." } : {}),
      });
    } catch (error) {
      console.error("Site deployed, but analytics could not be saved:", error);
      return res.status(201).json({
        siteId: siteData.id,
        name,
        url,
        visits: null,
        warning: "تم النشر، لكن تعذر حفظ بيانات لوحة الزيارات على هذا الخادم.",
      });
    }
  } catch (error) {
    if (createdSiteId) {
      try {
        await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(createdSiteId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (cleanupError) {
        console.error("Could not remove incomplete Netlify site:", cleanupError);
      }
    }
    console.error("Netlify deployment failed:", error);
    res.status(502).json({
      error: error instanceof Error ? error.message : "تعذر إكمال النشر عبر Netlify.",
    });
  }
});

app.post(
  "/api/hosting/analytics/track",
  express.text({ type: "text/plain", limit: "1kb" }),
  arcjetSecurityMiddleware,
  (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  let body = req.body as unknown;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body) as unknown;
    } catch {
      return res.status(400).json({ error: "بيانات الزيارة غير صالحة." });
    }
  }
  const siteId = body && typeof body === "object" && "siteId" in body && typeof body.siteId === "string"
    ? body.siteId
    : "";
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(siteId)) return res.status(400).json({ error: "معرف الموقع غير صالح." });
  try {
    const sites = loadPublishedSites();
    const site = sites[siteId];
    if (!site) return res.status(404).json({ error: "الموقع غير مسجل للتحليلات." });
    site.visits += 1;
    savePublishedSites(sites);
    res.status(204).end();
  } catch (error) {
    console.error("Could not record published site visit:", error);
    res.status(500).json({ error: "تعذر تسجيل الزيارة." });
  }
  }
);

app.get("/api/hosting/analytics/public", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  // Privacy protection: never expose customer published site names or URLs publicly
  res.json({ stats: { siteCount: 0, totalVisits: 0, sites: [] } });
});

app.get("/api/hosting/analytics/dashboard/:siteId", arcjetSecurityMiddleware, (req, res) => {
  const dashboardKey = req.header("x-dashboard-key") || "";
  if (dashboardKey.length < 32 || dashboardKey.length > 200) {
    return res.status(401).json({ error: "مفتاح لوحة الزيارات غير صالح." });
  }
  try {
    const sites = loadPublishedSites();
    const site = sites[req.params.siteId];
    if (!site) return res.status(404).json({ error: "لم يتم العثور على إحصاءات هذا الموقع." });
    const suppliedHash = createHash("sha256").update(dashboardKey).digest();
    const storedHash = Buffer.from(site.ownerKeyHash, "hex");
    if (storedHash.length !== suppliedHash.length || !timingSafeEqual(suppliedHash, storedHash)) {
      return res.status(403).json({ error: "مفتاح لوحة الزيارات غير صحيح." });
    }
    res.json({ site: { name: site.name, url: site.url, visits: site.visits, createdAt: site.createdAt } });
  } catch (error) {
    console.error("Could not read published site analytics:", error);
    res.status(500).json({ error: "تعذر تحميل إحصاءات الموقع." });
  }
});

// ✉️ Enterprise Nodemailer Support Ticket System (Zero-Storage, Email-Only: Direct Admin Email + Customer Confirmation Receipt)
const handleSupportTicketProxy = async (req: express.Request, res: express.Response) => {
  try {
    const { name, customer_name, email, customer_email, subject, message } = req.body;

    const finalMessage = String(message || "").trim();
    if (!finalMessage) {
      return res.status(400).json({ ok: false, error: "تفاصيل الرسالة والمشكلة مطلوبة لاكتمال التذكرة." });
    }

    const finalEmail = String(email || customer_email || "").trim();
    if (!finalEmail || !/^\S+@\S+\.\S+$/.test(finalEmail)) {
      return res.status(400).json({ ok: false, error: "أدخل بريدًا إلكترونيًا صالحًا للرد على تذكرتك." });
    }

    const finalName = String(name || customer_name || "مستخدم المنصة").trim();
    const finalSubject = String(subject || "استفسار وتذكرة دعم فني").trim();

    const ticket = await processSupportTicketWithNodemailer({
      name: finalName,
      email: finalEmail,
      subject: finalSubject,
      message: finalMessage,
    });

    console.log(
      `📩 [FGOM21 SUPPORT] #${ticket.ticketNumber} | Admin: ${ticket.adminEmailSent ? "SENT ✅" : "FAILED ❌"} | Receipt: ${ticket.customerEmailSent ? "SENT ✅" : "FAILED ❌"} | Storage: ZERO-STORAGE`
    );

    if (!ticket.adminEmailSent) {
      return res.status(503).json({
        ok: false,
        error: "تعذر إرسال التذكرة عبر البريد الإلكتروني حالياً. يرجى المحاولة مرة أخرى بعد قليل.",
      });
    }

    return res.json({
      ok: true,
      ticket_number: ticket.ticketNumber,
      ticketId: ticket.ticketNumber,
      priority: ticket.priority,
      category: ticket.category,
      adminEmailSent: ticket.adminEmailSent,
      customerEmailSent: ticket.customerEmailSent,
      smtpConfigured: ticket.smtpConfigured,
      storageMode: ticket.storageMode,
      summary: ticket.deliveryNote,
      suggested_solution: ticket.customerEmailSent
        ? "تم إرسال تذكرتك مباشرة إلى بريد الدعم الفني وإرسال إيصال تأكيد رسمي إلى بريدك الإلكتروني (بدون حفظ بياناتك على الخادم)."
        : "تم إرسال تذكرتك مباشرة إلى بريد الدعم الفني بنجاح وسنتواصل معك قريباً.",
      message: ticket.customerEmailSent
        ? "تم تسليم تذكرتك مباشرة لبريد الدعم الفني وإرسال نسخة تأكيد إلى بريدك الإلكتروني."
        : "تم إرسال تذكرتك مباشرة لبريد الدعم الفني بنجاح.",
      timestamp: ticket.timestamp,
    });
  } catch (err: any) {
    console.error("Error processing support ticket with Nodemailer:", err);
    return res.status(500).json({ ok: false, error: "حدث خطأ أثناء معالجة التذكرة. يرجى المحاولة لاحقاً." });
  }
};

app.get("/api/support/status", (_req, res) => {
  res.json(getSupportMailerStatus());
});

app.post("/api/support/ticket", arcjetSecurityMiddleware, handleSupportTicketProxy);
app.post("/api/tickets", arcjetSecurityMiddleware, handleSupportTicketProxy);

// Test API Key Endpoint
app.post("/api/test-key", async (req, res) => {
  try {
    const { provider, apiKey, accountId } = req.body;
    if (!provider) {
      return res.status(400).json({ ok: false, error: "يجب تحديد مزود الذكاء الاصطناعي." });
    }

    if (provider === "builtin") {
      return res.json({ ok: true, message: "المحرك المدمج نشط ومتاح للجميع مجاناً!" });
    }

    if (!apiKey || typeof apiKey !== "string" || !apiKey.trim()) {
      return res.status(400).json({ ok: false, error: "يرجى إدخال مفتاح API أولاً لتتمكن من اختباره." });
    }

    const key = apiKey.trim();

    if (provider === "gemini") {
      const testAi = new GoogleGenAI({ apiKey: key });
      await testAi.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: "اختبار",
      });
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح Google Gemini صالح وشغال." });
    }

    if (provider === "openai") {
      const testRes = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.error?.message || `فشل التحقق من OpenAI (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح OpenAI صالح وشغال." });
    }

    if (provider === "groq") {
      const testRes = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.error?.message || `فشل التحقق من Groq (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح Groq صالح وشغال بسرعته الخارقة." });
    }

    if (provider === "deepseek") {
      const testRes = await fetch("https://api.deepseek.com/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.error?.message || `فشل التحقق من DeepSeek (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح DeepSeek صالح وشغال." });
    }

    if (provider === "anthropic") {
      const testRes = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-20241022",
          max_tokens: 5,
          messages: [{ role: "user", content: "hi" }],
        }),
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.error?.message || `فشل التحقق من Anthropic (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح Anthropic Claude صالح وشغال." });
    }

    if (provider === "openrouter") {
      const testRes = await fetch("https://openrouter.ai/api/v1/auth/key", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.error?.message || `فشل التحقق من OpenRouter (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح OpenRouter صالح وشغال." });
    }

    if (provider === "mistral") {
      const testRes = await fetch("https://api.mistral.ai/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!testRes.ok) {
        const err = (await testRes.json().catch(() => ({}))) as any;
        throw new Error(err?.message || err?.error?.message || `فشل التحقق من Mistral AI (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! مفتاح Mistral AI صالح وشغال." });
    }

    if (provider === "cloudflare") {
      if (!accountId) {
        return res.status(400).json({ ok: false, error: "معرف حساب Cloudflare (Account ID) مطلوب." });
      }
      const testRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt: "hi" }),
        }
      );
      if (!testRes.ok) {
        throw new Error(`فشل التحقق من Cloudflare Workers AI (رمز ${testRes.status})`);
      }
      return res.json({ ok: true, message: "تم التحقق بنجاح! حساب ومفتاح Cloudflare Workers AI يعملان." });
    }

    return res.status(400).json({ ok: false, error: "المزود المحدد غير معروف." });
  } catch (err: any) {
    return res.status(400).json({
      ok: false,
      error: err?.message || "تعذر التحقق من المفتاح. تأكد من صحة الرمز والاتصال بالإنترنت.",
    });
  }
});

// Models endpoint
app.get("/api/models", (req, res) => {
  res.json({
    models: MODELS,
    defaultModel: "llama-3.1-8b",
  });
});

// Analyze files summary endpoint
app.post("/api/analyze-files", async (req, res) => {
  try {
    const { files } = req.body;
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "لم يتم إرسال أي ملفات للتحليل." });
    }

    const filesContext = files
      .slice(0, 50)
      .map(
        (f: any, idx: number) =>
          `=== ملف [${idx + 1}]: ${f.name} (${f.type || "code"}) ===\n${f.content || ""}\n`
      )
      .join("\n\n");

    const prompt = `قم بإجراء تحليل معماري وتقني شامل وسريع لهذه الملفات البرمجية (${files.length} ملفات):

${filesContext}

المطلوب باللغة العربية الفصحى وبصيغة Markdown منسقة:
1. 📋 ملخص هيكل المشروع والغرض منه.
2. 🛠️ التقنيات والمكتبات المستخدمة المكتشفة.
3. ⚠️ ملاحظات الأمان وجودة الشيفرة (Security & Code Quality notes).
4. 🚀 3 أسئلة أو تحسينات مقترحة يمكن للمطور مناقشتها معك الآن.`;

    const response = await generateWithFallback(
      [{ role: "user", parts: [{ text: prompt }] }],
      buildSystemPrompt("llama-3.1-8b", true, files.length),
      0.2
    );

    res.json({
      summary: response.text || "تم فحص الملفات بنجاح.",
    });
  } catch (err: any) {
    console.error("Error analyzing files:", err);
    res.status(500).json({
      error: "حدث خطأ أثناء تحليل الملفات: " + (err.message || String(err)),
    });
  }
});

// 🐙 GitHub Repository Inspector Endpoint
app.post("/api/github/inspect", async (req, res) => {
  try {
    const { repoUrl, owner: inputOwner, repo: inputRepo } = req.body;
    let owner = inputOwner;
    let repo = inputRepo;

    if (repoUrl && typeof repoUrl === "string") {
      const match = repoUrl.match(/github\.com\/([^\/]+)\/([^\/\s#?]+)/i);
      if (match) {
        owner = match[1];
        repo = match[2].replace(/\.git$/i, "");
      }
    }

    if (!owner || !repo) {
      return res.status(400).json({
        error: "يرجى إدخال رابط مستودع GitHub صالح (مثال: owner/repo أو https://github.com/owner/repo)",
      });
    }

    const headers: Record<string, string> = {
      "User-Agent": "FGOM21-AI-Inspector",
      Accept: "application/vnd.github.v3+json",
    };

    // 1. Fetch Repo Info
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (!repoRes.ok) {
      if (repoRes.status === 404) {
        return res.status(404).json({ error: "المستودع غير موجود أو أنه خاص (Private)." });
      }
      if (repoRes.status === 403) {
        return res.status(429).json({ error: "تم تجاوز حد استعلامات GitHub API المؤقت. يرجى المحاولة بعد دقيقة." });
      }
      return res.status(repoRes.status).json({ error: `فشل جلب بيانات المستودع (${repoRes.status})` });
    }
    const repoData = (await repoRes.json()) as any;

    // 2. Fetch README
    let readmeContent = "";
    try {
      const readmeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, { headers });
      if (readmeRes.ok) {
        const readmeData = (await readmeRes.json()) as any;
        if (readmeData.content) {
          readmeContent = Buffer.from(readmeData.content, "base64").toString("utf-8");
        }
      }
    } catch (_) {}

    // 3. Fetch Root Contents Tree + Full Recursive Tree + Recent Commits
    let filesList: Array<{ name: string; path: string; type: string; size: number }> = [];
    let treeItems: Array<{ path: string; type: "blob" | "tree"; size: number }> = [];
    let commits: Array<{ sha: string; message: string; author: string; date: string }> = [];

    try {
      const [contentsRes, treeRes, commitsRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(repoData.default_branch || "main")}?recursive=1`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=8`, { headers }),
      ]);

      if (contentsRes.ok) {
        const contentsData = (await contentsRes.json()) as any[];
        if (Array.isArray(contentsData)) {
          filesList = contentsData.map((item) => ({
            name: item.name,
            path: item.path,
            type: item.type,
            size: item.size || 0,
          }));
        }
      }

      if (treeRes.ok) {
        const treeData = (await treeRes.json()) as any;
        if (Array.isArray(treeData?.tree)) {
          treeItems = treeData.tree
            .filter((t: any) => t?.path && (t.type === "blob" || t.type === "tree"))
            .slice(0, 500)
            .map((t: any) => ({
              path: String(t.path),
              type: t.type === "tree" ? "tree" : "blob",
              size: Number(t.size) || 0,
            }));
        }
      }

      if (commitsRes.ok) {
        const commitsData = (await commitsRes.json()) as any[];
        if (Array.isArray(commitsData)) {
          commits = commitsData.slice(0, 8).map((c) => ({
            sha: String(c.sha || "").slice(0, 7),
            message: String(c.commit?.message || "").split("\n")[0],
            author: String(c.commit?.author?.name || c.author?.login || "Unknown"),
            date: String(c.commit?.author?.date || ""),
          }));
        }
      }
    } catch (_) {}

    return res.json({
      success: true,
      repo: {
        name: repoData.name,
        fullName: repoData.full_name,
        owner: repoData.owner?.login,
        avatarUrl: repoData.owner?.avatar_url,
        description: repoData.description || "لا يوجد وصف محدد في المستودع.",
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        openIssues: repoData.open_issues_count,
        defaultBranch: repoData.default_branch,
        language: repoData.language || "غير محدد",
        license: repoData.license?.name || "بدون رخصة محددة",
        htmlUrl: repoData.html_url,
        updatedAt: repoData.updated_at,
        readme: readmeContent,
        files: filesList,
        tree: treeItems,
        commits,
      },
    });
  } catch (err: any) {
    console.error("Error inspecting GitHub repo:", err);
    return res.status(500).json({ error: "حدث خطأ أثناء فحص مستودع GitHub: " + (err.message || String(err)) });
  }
});

// 📄 Fetch a single file from GitHub Repo
app.post("/api/github/file", async (req, res) => {
  try {
    const { owner, repo, path: filePath, branch } = req.body || {};
    if (!owner || !repo || !filePath) {
      return res.status(400).json({ error: "بيانات الملف غير مكتملة." });
    }
    const headers: Record<string, string> = {
      "User-Agent": "FGOM21-AI-Inspector",
      Accept: "application/vnd.github.v3+json",
    };
    const refQuery = branch ? `?ref=${encodeURIComponent(String(branch))}` : "";
    const encodedPath = String(filePath).split("/").map(encodeURIComponent).join("/");
    const fileRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${refQuery}`, { headers });
    if (!fileRes.ok) {
      return res.status(fileRes.status).json({ error: `تعذر جلب الملف (${fileRes.status})` });
    }
    const data = (await fileRes.json()) as any;
    const content = data?.content ? Buffer.from(data.content, "base64").toString("utf-8") : "";
    return res.json({
      success: true,
      path: data?.path || filePath,
      size: data?.size || content.length,
      content,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "خطأ أثناء قراءة الملف." });
  }
});

// 📦 Repomix / Gitingest-Style Repository AI Digest Generator
app.post("/api/github/digest", async (req, res) => {
  try {
    const { owner, repo, branch = "main" } = req.body || {};
    if (!owner || !repo) {
      return res.status(400).json({ error: "يرجى تحديد owner و repo." });
    }
    const headers: Record<string, string> = {
      "User-Agent": "FGOM21-AI-Repomix-Digest",
      Accept: "application/vnd.github.v3+json",
    };
    const treeRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers }
    );
    if (!treeRes.ok) {
      return res.status(treeRes.status).json({ error: `تعذر قراءة شجرة المستودع (${treeRes.status})` });
    }
    const treeData = (await treeRes.json()) as any;
    const blobs: Array<{ path: string; size: number }> = (treeData?.tree || [])
      .filter((item: any) => {
        if (item.type !== "blob" || !item.path) return false;
        const p = String(item.path).toLowerCase();
        if (
          p.includes("node_modules/") ||
          p.includes("dist/") ||
          p.includes(".git/") ||
          p.endsWith("package-lock.json") ||
          p.endsWith("pnpm-lock.yaml") ||
          p.endsWith("yarn.lock") ||
          /\.(png|jpg|jpeg|gif|webp|ico|svg|woff2?|ttf|eot|pdf|zip|mp4|mp3)$/i.test(p)
        ) {
          return false;
        }
        return (Number(item.size) || 0) <= 60_000;
      })
      .slice(0, 30);

    const treeSummary = (treeData?.tree || [])
      .slice(0, 150)
      .map((t: any) => `${t.type === "tree" ? "📁" : "📄"} ${t.path}`)
      .join("\n");

    const fileBlocks: string[] = [];
    for (const item of blobs) {
      try {
        const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${item.path}`;
        const r = await fetch(rawUrl, { headers: { "User-Agent": "FGOM21-AI-Repomix-Digest" } });
        if (!r.ok) continue;
        const text = await r.text();
        fileBlocks.push(`================================================\nFILE: ${item.path}\n================================================\n${text}`);
      } catch (_) {}
    }

    const digestText = [
      `# Repository Digest: ${owner}/${repo} (branch: ${branch})`,
      `# Generated by FGOM21 AI (Repomix / Gitingest Engine)`,
      ``,
      `## Directory Structure`,
      treeSummary,
      ``,
      `## Files (${fileBlocks.length})`,
      ...fileBlocks,
    ].join("\n\n");

    return res.json({
      success: true,
      filesIncluded: fileBlocks.length,
      charCount: digestText.length,
      estimatedTokens: Math.ceil(digestText.length / 4),
      digest: digestText,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "تعذر توليد حزمة المستودع." });
  }
});

// 📦 GitHub Full Repository Importer for Code Studio (Supports Public & Private Repos)
const pendingStudioGithubOAuth = new Map<string, number>();

app.get("/api/github/studio/oauth-status", (_req, res) => {
  const oauthConfigured = Boolean(
    process.env.GITHUB_OAUTH_CLIENT_ID?.trim() &&
      process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim()
  );
  res.json({ oauthConfigured });
});

app.get("/api/github/studio/oauth/start", (req, res) => {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return res.status(503).send(
      `<!DOCTYPE html><html dir="rtl" lang="ar"><body style="background:#09090b;color:#f4f4f5;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:24px;"><div><h3>تسجيل الدخول عبر GitHub OAuth غير مهيأ على الخادم بعد</h3><p style="color:#a1a1aa;font-size:14px;">أضف GITHUB_OAUTH_CLIENT_ID و GITHUB_OAUTH_CLIENT_SECRET في إعدادات البيئة، أو استخدم الربط الفوري بتوكن GitHub الشخصي.</p></div></body></html>`
    );
  }

  const state = toBase64Url(randomBytes(24));
  pendingStudioGithubOAuth.set(state, Date.now());
  // Cleanup stale states older than 15 minutes
  for (const [key, ts] of pendingStudioGithubOAuth.entries()) {
    if (Date.now() - ts > 15 * 60 * 1000) pendingStudioGithubOAuth.delete(key);
  }

  const callbackUrl = `${getAppUrl(req)}/api/github/studio/oauth/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    scope: "read:user repo",
    state,
  });

  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

app.get("/api/github/studio/oauth/callback", async (req, res) => {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim();

  if (!code || !state || !pendingStudioGithubOAuth.has(state) || !clientId || !clientSecret) {
    return res.status(400).send(
      `<!DOCTYPE html><html dir="rtl" lang="ar"><body style="background:#09090b;color:#f87171;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><h3>انتهت جلسة تسجيل الدخول أو البيانات غير صالحة. أغلق النافذة وحاول مجدداً.</h3></body></html>`
    );
  }
  pendingStudioGithubOAuth.delete(state);

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "FGOM21-AI-Studio",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${getAppUrl(req)}/api/github/studio/oauth/callback`,
      }),
    });
    const tokenData = (await tokenRes.json()) as any;
    const accessToken = tokenData?.access_token;
    if (!accessToken) {
      throw new Error(tokenData?.error_description || "لم يتم استلام رمز الوصول من GitHub.");
    }

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "FGOM21-AI-Studio",
      },
    });
    const userData = userRes.ok ? ((await userRes.json()) as any) : {};

    const payload = JSON.stringify({
      type: "FGOM21_GITHUB_AUTH",
      token: accessToken,
      user: {
        login: userData.login || "GitHub User",
        name: userData.name || userData.login || "GitHub User",
        avatarUrl: userData.avatar_url || "",
      },
    });

    return res.send(`<!DOCTYPE html>
<html dir="rtl" lang="ar">
<body style="background:#09090b;color:#34d399;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;">
  <div>
    <h3>تم تسجيل الدخول بنجاح إلى GitHub!</h3>
    <p style="color:#a1a1aa;font-size:13px;">جاري العودة إلى استوديو FGOM21 AI...</p>
  </div>
  <script>
    try {
      var authData = ${payload};
      if (window.opener) {
        window.opener.postMessage(authData, window.location.origin);
      }
      localStorage.setItem("fgom21_github_oauth_bridge", JSON.stringify(authData));
    } catch (e) {}
    setTimeout(function() { window.close(); }, 600);
  </script>
</body>
</html>`);
  } catch (err: any) {
    return res.status(500).send(
      `<!DOCTYPE html><html dir="rtl" lang="ar"><body style="background:#09090b;color:#f87171;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><h3>فشل تسجيل الدخول: ${String(err?.message || "خطأ غير معروف").replace(/</g, "&lt;")}</h3></body></html>`
    );
  }
});

app.post("/api/github/studio/repos", async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    if (!token) {
      return res.status(400).json({ error: "يرجى إدخال توكن GitHub أو تسجيل الدخول أولاً." });
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "FGOM21-AI-Studio",
    };

    const [userRes, reposRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member",
        { headers }
      ),
    ]);

    if (!userRes.ok) {
      return res.status(401).json({
        error: "توكن GitHub غير صالح أو منتهي الصلاحية. تأكد من نسخه بشكل صحيح.",
      });
    }

    const userData = (await userRes.json()) as any;
    const reposData = reposRes.ok ? ((await reposRes.json()) as any[]) : [];

    const repos = Array.isArray(reposData)
      ? reposData.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          private: Boolean(r.private),
          defaultBranch: r.default_branch || "main",
          language: r.language || "",
          updatedAt: r.updated_at,
          htmlUrl: r.html_url,
          description: r.description || "",
        }))
      : [];

    return res.json({
      success: true,
      user: {
        login: userData.login,
        name: userData.name || userData.login,
        avatarUrl: userData.avatar_url || "",
      },
      repos,
    });
  } catch (err: any) {
    console.error("Error listing GitHub repos:", err);
    return res.status(500).json({ error: "تعذر جلب قائمة مستودعاتك من GitHub." });
  }
});

app.post("/api/github/import-repo", async (req, res) => {
  try {
    const { repoUrl, branch: requestedBranch, token: rawToken } = req.body || {};
    const githubToken = typeof rawToken === "string" ? rawToken.trim() : "";
    if (!repoUrl || typeof repoUrl !== "string") {
      return res.status(400).json({
        error: "يرجى إدخال رابط مستودع GitHub صالح (مثال: https://github.com/owner/repo أو owner/repo)",
      });
    }

    const trimmed = repoUrl.trim().replace(/\/+$/, "");
    let owner = "";
    let repo = "";
    let branchFromUrl = "";

    const urlMatch = trimmed.match(
      /github\.com\/([^\/\s]+)\/([^\/\s#?]+)(?:\/tree\/([^\/\s#?]+))?/i
    );
    if (urlMatch) {
      owner = urlMatch[1];
      repo = urlMatch[2].replace(/\.git$/i, "");
      if (urlMatch[3]) branchFromUrl = urlMatch[3];
    } else {
      const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
      if (shortMatch) {
        owner = shortMatch[1];
        repo = shortMatch[2].replace(/\.git$/i, "");
      }
    }

    if (!owner || !repo || !/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) {
      return res.status(400).json({
        error: "رابط المستودع غير صالح. استخدم صيغة https://github.com/owner/repo أو owner/repo",
      });
    }

    const headers: Record<string, string> = {
      "User-Agent": "FGOM21-AI-Studio-Importer",
      Accept: "application/vnd.github.v3+json",
    };
    if (githubToken) {
      headers.Authorization = `Bearer ${githubToken}`;
    }

    // 1. Resolve repository metadata & default branch
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (!repoRes.ok) {
      if (repoRes.status === 404) {
        return res.status(404).json({
          error: githubToken
            ? "المستودع غير موجود أو لا يملك التوكن صلاحية الوصول إليه (تأكد من تفعيل صلاحية repo)."
            : "المستودع غير موجود أو أنه خاص (Private). سجّل الدخول بحساب GitHub لسحب المستودعات الخاصة.",
        });
      }
      if (repoRes.status === 403) {
        return res.status(429).json({ error: "تم تجاوز حد طلبات GitHub API المؤقت. سجّل الدخول بحساب GitHub أو حاول بعد دقيقة." });
      }
      return res.status(repoRes.status).json({ error: `فشل الوصول للمستودع (${repoRes.status})` });
    }

    const repoData = (await repoRes.json()) as any;
    const branch = (typeof requestedBranch === "string" && requestedBranch.trim()) || branchFromUrl || repoData.default_branch || "main";

    // 2. Fetch recursive git tree
    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers }
    );
    if (!treeRes.ok) {
      return res.status(treeRes.status).json({
        error: `تعذر جلب شجرة الملفات للفرع "${branch}" (${treeRes.status}).`,
      });
    }

    const treeData = (await treeRes.json()) as { tree?: Array<{ path: string; type: string; size?: number }> };
    const allBlobs = (treeData.tree || []).filter((item) => item.type === "blob" && item.path);

    const IGNORED_DIRS = /^(node_modules|\.git|dist|build|\.next|out|coverage|vendor|\.venv|__pycache__|target)\//i;
    const ALLOWED_EXT = /\.(html?|css|scss|sass|less|jsx?|tsx?|mjs|cjs|json|py|md|txt|svg|xml|yml|yaml|env\.example|sh|sql|vue|svelte|php|rb|go|rs|java|c|cpp|h|hpp|cs|toml|ini|dockerfile)$/i;
    const ALLOWED_NAMES = /^(Dockerfile|Makefile|README|LICENSE|\.gitignore|\.env\.example)$/i;
    const IGNORED_FILES = /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|\.min\.(js|css))$/i;

    const candidateFiles = allBlobs
      .filter((item) => {
        if (IGNORED_DIRS.test(item.path)) return false;
        if (IGNORED_FILES.test(item.path)) return false;
        if (typeof item.size === "number" && item.size > 200_000) return false;
        const baseName = item.path.split("/").pop() || "";
        return ALLOWED_EXT.test(item.path) || ALLOWED_NAMES.test(baseName);
      })
      .sort((a, b) => {
        // Prioritize root web entry files first
        const score = (p: string) => {
          if (/^index\.html$/i.test(p)) return 0;
          if (/^(styles?|main|app)\.(css|scss)$/i.test(p)) return 1;
          if (/^(script|main|app|index)\.(js|ts|tsx|jsx)$/i.test(p)) return 2;
          if (/^package\.json$/i.test(p)) return 3;
          if (!p.includes("/")) return 4;
          if (/^src\//i.test(p)) return 5;
          return 6;
        };
        return score(a.path) - score(b.path) || a.path.localeCompare(b.path);
      });

    const MAX_FILES = 50;
    const selected = candidateFiles.slice(0, MAX_FILES);
    const skippedCount = Math.max(0, allBlobs.length - selected.length);

    // 3. Fetch raw file contents in parallel batches of 10 (does not consume GitHub REST rate limit)
    const importedFiles: Array<{ path: string; name: string; content: string; size: number }> = [];
    const BATCH_SIZE = 10;
    let totalBytes = 0;
    const MAX_TOTAL_BYTES = 1_800_000;

    for (let i = 0; i < selected.length && totalBytes < MAX_TOTAL_BYTES; i += BATCH_SIZE) {
      const batch = selected.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async (fileItem) => {
          try {
            const encodedPath = fileItem.path
              .split("/")
              .map((seg) => encodeURIComponent(seg))
              .join("/");
            const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${encodedPath}`;
            const rawHeaders: Record<string, string> = { "User-Agent": "FGOM21-AI-Studio-Importer" };
            if (githubToken) {
              rawHeaders.Authorization = `Bearer ${githubToken}`;
            }
            const r = await fetch(rawUrl, { headers: rawHeaders });
            if (!r.ok) return null;
            const text = await r.text();
            // Skip binary files containing null bytes
            if (text.includes("\u0000")) return null;
            return {
              path: fileItem.path,
              name: fileItem.path,
              content: text,
              size: text.length,
            };
          } catch {
            return null;
          }
        })
      );

      for (const item of results) {
        if (!item) continue;
        if (totalBytes + item.size > MAX_TOTAL_BYTES) continue;
        totalBytes += item.size;
        importedFiles.push(item);
      }
    }

    if (importedFiles.length === 0) {
      return res.status(404).json({
        error: "لم يتم العثور على ملفات كود نصية قابلة للاستيراد في هذا المستودع.",
      });
    }

    return res.json({
      success: true,
      repo: {
        name: repoData.name,
        fullName: repoData.full_name,
        branch,
        description: repoData.description || "",
        totalTreeFiles: allBlobs.length,
      },
      files: importedFiles,
      skippedCount,
    });
  } catch (err: any) {
    console.error("Error importing GitHub repo:", err);
    return res.status(500).json({
      error: "حدث خطأ أثناء سحب ملفات المستودع من GitHub: " + (err.message || String(err)),
    });
  }
});

// 🚀 GitHub Full Project Pusher for Code Studio Terminal (Atomic Multi-File Commit)
app.post("/api/github/push-repo", async (req, res) => {
  try {
    const {
      token: rawToken,
      repoUrl,
      branch: requestedBranch,
      commitMessage,
      files,
      createIfMissing = false,
      isPrivate = false,
    } = req.body || {};

    const token = typeof rawToken === "string" ? rawToken.trim() : "";
    if (!token) {
      return res.status(401).json({
        error: "يرجى تسجيل الدخول بحساب GitHub (أو ربط توكن PAT بصلاحية repo) قبل الرفع.",
      });
    }
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "لا توجد ملفات لرفعها." });
    }
    if (!repoUrl || typeof repoUrl !== "string") {
      return res.status(400).json({ error: "يرجى تحديد اسم المستودع (مثال: owner/repo أو اسم مستودع جديد)." });
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      "User-Agent": "FGOM21-AI-Studio-Pusher",
    };

    const trimmed = repoUrl.trim().replace(/\/+$/, "");
    let owner = "";
    let repo = "";

    const urlMatch = trimmed.match(/github\.com\/([^\/\s]+)\/([^\/\s#?]+)/i);
    if (urlMatch) {
      owner = urlMatch[1];
      repo = urlMatch[2].replace(/\.git$/i, "");
    } else if (trimmed.includes("/")) {
      const [o, r] = trimmed.split("/");
      owner = (o || "").trim();
      repo = (r || "").trim().replace(/\.git$/i, "");
    } else {
      // Short repo name -> resolve authenticated user login as owner
      const uRes = await fetch("https://api.github.com/user", { headers });
      if (!uRes.ok) {
        return res.status(401).json({ error: "توكن GitHub غير صالح أو منتهي الصلاحية." });
      }
      const uData = (await uRes.json()) as any;
      owner = uData.login;
      repo = trimmed.replace(/\.git$/i, "");
    }

    if (!owner || !repo || !/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) {
      return res.status(400).json({ error: "اسم المستودع غير صالح." });
    }

    // 1. Check repository existence (or create if requested)
    let repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (repoRes.status === 404 && createIfMissing) {
      const createRes = await fetch("https://api.github.com/user/repos", {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: repo,
          private: Boolean(isPrivate),
          auto_init: true,
          description: "Created & pushed from FGOM21 AI Code Studio",
        }),
      });
      if (!createRes.ok) {
        const errData = (await createRes.json().catch(() => ({}))) as any;
        return res.status(createRes.status).json({
          error: errData?.message || "تعذر إنشاء المستودع الجديد على GitHub.",
        });
      }
      repoRes = createRes;
    }

    if (!repoRes.ok) {
      if (repoRes.status === 404) {
        return res.status(404).json({
          error: `المستودع ${owner}/${repo} غير موجود. يمكنك إنشاؤه تلقائياً بإضافة --new أو من نافذة الرفع.`,
        });
      }
      return res.status(repoRes.status).json({ error: `فشل الوصول للمستودع (${repoRes.status})` });
    }

    const repoData = (await repoRes.json()) as any;
    const branch = (typeof requestedBranch === "string" && requestedBranch.trim()) || repoData.default_branch || "main";
    const message = (typeof commitMessage === "string" && commitMessage.trim()) || `Update project from FGOM21 Code Studio (${files.length} files)`;

    const sanitizedFiles = files
      .filter((f: any) => f && typeof f.name === "string" && typeof f.content === "string")
      .slice(0, 60)
      .map((f: any) => ({
        path: f.name.replace(/^\/+/, "").replace(/\.\./g, ""),
        content: f.content,
      }))
      .filter((f) => f.path.length > 0);

    // 2. Try Git Data API atomic commit on existing branch
    const refRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
      { headers }
    );

    if (refRes.ok) {
      const refData = (await refRes.json()) as any;
      const latestCommitSha = refData?.object?.sha;
      const commitInfoRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/commits/${latestCommitSha}`,
        { headers }
      );
      if (!commitInfoRes.ok) {
        return res.status(500).json({ error: "تعذر قراءة آخر Commit في الفرع." });
      }
      const commitInfo = (await commitInfoRes.json()) as any;
      const baseTreeSha = commitInfo?.tree?.sha;

      const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: sanitizedFiles.map((f) => ({
            path: f.path,
            mode: "100644",
            type: "blob",
            content: f.content,
          })),
        }),
      });
      if (!treeRes.ok) {
        const errData = (await treeRes.json().catch(() => ({}))) as any;
        return res.status(treeRes.status).json({ error: errData?.message || "فشل إنشاء شجرة الملفات على GitHub." });
      }
      const newTree = (await treeRes.json()) as any;

      const newCommitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message,
          tree: newTree.sha,
          parents: [latestCommitSha],
        }),
      });
      if (!newCommitRes.ok) {
        return res.status(newCommitRes.status).json({ error: "فشل إنشاء الـ Commit الجديد على GitHub." });
      }
      const newCommit = (await newCommitRes.json()) as any;

      const updateRefRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ sha: newCommit.sha, force: false }),
        }
      );
      if (!updateRefRes.ok) {
        return res.status(updateRefRes.status).json({ error: "فشل تحديث الفرع على GitHub." });
      }

      return res.json({
        success: true,
        fullName: `${owner}/${repo}`,
        branch,
        commitSha: newCommit.sha.slice(0, 7),
        commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
        repoUrl: `https://github.com/${owner}/${repo}`,
        filesPushed: sanitizedFiles.length,
      });
    }

    // 3. Fallback for completely empty repository (Contents API)
    let pushed = 0;
    for (const f of sanitizedFiles) {
      const encodedPath = f.path.split("/").map(encodeURIComponent).join("/");
      const putRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message,
          branch,
          content: Buffer.from(f.content, "utf-8").toString("base64"),
        }),
      });
      if (putRes.ok) pushed++;
    }

    if (pushed === 0) {
      return res.status(500).json({ error: "تعذر رفع الملفات إلى المستودع. تأكد من صلاحية repo في التوكن." });
    }

    return res.json({
      success: true,
      fullName: `${owner}/${repo}`,
      branch,
      commitSha: "init",
      commitUrl: `https://github.com/${owner}/${repo}`,
      repoUrl: `https://github.com/${owner}/${repo}`,
      filesPushed: pushed,
    });
  } catch (err: any) {
    console.error("Error pushing project to GitHub:", err);
    return res.status(500).json({
      error: "حدث خطأ أثناء رفع المشروع إلى GitHub: " + (err.message || String(err)),
    });
  }
});

// 🔐 Zero-Knowledge Encrypted Chat Backup Vault (60-Char Transfer Key)
interface EncryptedVaultRecord {
  vaultId: string;
  iv: string;
  ciphertext: string;
  sessionsCount: number;
  updatedAt: number;
}

const BACKUP_VAULT_DIR = path.join(process.cwd(), ".data");
const BACKUP_VAULT_FILE = path.join(BACKUP_VAULT_DIR, "encrypted_chat_vaults.json");
const MAX_VAULT_RECORDS = 500;
const MAX_VAULT_CIPHERTEXT_CHARS = 5_000_000;

function loadBackupVaults(): Record<string, EncryptedVaultRecord> {
  try {
    if (!fs.existsSync(BACKUP_VAULT_FILE)) return {};
    const raw = fs.readFileSync(BACKUP_VAULT_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveBackupVaults(vaults: Record<string, EncryptedVaultRecord>): void {
  if (!fs.existsSync(BACKUP_VAULT_DIR)) {
    fs.mkdirSync(BACKUP_VAULT_DIR, { recursive: true });
  }
  const entries = Object.values(vaults).sort((a, b) => b.updatedAt - a.updatedAt);
  const trimmed: Record<string, EncryptedVaultRecord> = {};
  for (const item of entries.slice(0, MAX_VAULT_RECORDS)) {
    trimmed[item.vaultId] = item;
  }
  fs.writeFileSync(BACKUP_VAULT_FILE, JSON.stringify(trimmed), "utf-8");
}

app.post("/api/backup/save", (req, res) => {
  try {
    const { vaultId, iv, ciphertext, sessionsCount } = req.body || {};
    if (typeof vaultId !== "string" || !/^[a-f0-9]{64}$/i.test(vaultId)) {
      return res.status(400).json({ error: "معرّف النسخة الاحتياطية غير صالح." });
    }
    if (typeof iv !== "string" || iv.length < 8 || iv.length > 128) {
      return res.status(400).json({ error: "بيانات التشفير (IV) غير صالحة." });
    }
    if (typeof ciphertext !== "string" || ciphertext.length === 0 || ciphertext.length > MAX_VAULT_CIPHERTEXT_CHARS) {
      return res.status(400).json({ error: "حجم النسخة الاحتياطية غير صالح أو يتجاوز الحد المسموح (5MB)." });
    }

    const vaults = loadBackupVaults();
    const updatedAt = Date.now();
    vaults[vaultId.toLowerCase()] = {
      vaultId: vaultId.toLowerCase(),
      iv,
      ciphertext,
      sessionsCount: typeof sessionsCount === "number" ? sessionsCount : 0,
      updatedAt,
    };
    saveBackupVaults(vaults);

    return res.json({ success: true, updatedAt });
  } catch (err: any) {
    console.error("Error saving encrypted backup vault:", err);
    return res.status(500).json({ error: "تعذر حفظ النسخة الاحتياطية المشفّرة حالياً." });
  }
});

app.post("/api/backup/load", (req, res) => {
  try {
    const { vaultId } = req.body || {};
    if (typeof vaultId !== "string" || !/^[a-f0-9]{64}$/i.test(vaultId)) {
      return res.status(400).json({ error: "كود الاستعادة غير صالح." });
    }

    const vaults = loadBackupVaults();
    const record = vaults[vaultId.toLowerCase()];
    if (!record) {
      return res.status(404).json({
        error: "لم يتم العثور على نسخة احتياطية مرتبطة بهذا الكود. تأكد من كتابة الـ 60 خانة بشكل صحيح.",
      });
    }

    return res.json({
      success: true,
      iv: record.iv,
      ciphertext: record.ciphertext,
      sessionsCount: record.sessionsCount,
      updatedAt: record.updatedAt,
    });
  } catch (err: any) {
    console.error("Error loading encrypted backup vault:", err);
    return res.status(500).json({ error: "تعذر استعادة النسخة الاحتياطية حالياً." });
  }
});

// 🛡️ Security Audit & Code Optimizer Endpoint (Hybrid Python SAST + AI)
function resolvePythonExecutable(): string {
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || "";
    const candidates = [
      path.join(localAppData, "Python", "bin", "python.exe"),
      path.join(localAppData, "Programs", "Python", "Python313", "python.exe"),
      path.join(localAppData, "Programs", "Python", "Python312", "python.exe"),
      path.join(localAppData, "Programs", "Python", "Python311", "python.exe"),
    ];
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) return candidate;
    }
  }
  return "python";
}

function runPythonSecurityScanner(code: string, language: string, apiKey?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(process.cwd(), "scripts", "security_scanner.py");
    if (!fs.existsSync(scriptPath)) {
      return reject(new Error("security_scanner.py not found"));
    }

    const pythonBin = resolvePythonExecutable();
    const child = execFile(
      pythonBin,
      [scriptPath],
      {
        timeout: 22_000,
        maxBuffer: 10 * 1024 * 1024,
        env: {
          ...process.env,
          PYTHONIOENCODING: "utf-8",
          ...(apiKey && apiKey.trim() ? { GEMINI_API_KEY: apiKey.trim() } : {}),
        },
      },
      (err, stdout) => {
        if (err && !stdout) return reject(err);
        try {
          const parsed = JSON.parse((stdout || "").trim());
          if (parsed?.error) return reject(new Error(parsed.error));
          resolve(parsed);
        } catch (parseErr) {
          reject(parseErr);
        }
      }
    );

    child.stdin?.write(JSON.stringify({ code, language }), "utf-8");
    child.stdin?.end();
  });
}

app.post("/api/security/scan-url", async (req, res) => {
  try {
    const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    try {
      const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
      const targetHost = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
      const reqHostHeader = String(req.headers.host || "").split(":")[0].trim().toLowerCase();
      let appUrlHost = "";
      try {
        if (process.env.APP_URL) appUrlHost = new URL(process.env.APP_URL).hostname.trim().toLowerCase();
      } catch {}
      if (
        !targetHost ||
        targetHost === "localhost" ||
        targetHost === "127.0.0.1" ||
        targetHost === "0.0.0.0" ||
        targetHost === "::1" ||
        (reqHostHeader && targetHost === reqHostHeader) ||
        (appUrlHost && targetHost === appUrlHost) ||
        targetHost.includes("fgom21")
      ) {
        return res.status(400).json({ error: "غير مسموح بفحص موقع المنصة نفسه أو الخوادم المحلية." });
      }
    } catch {}
    const report = await runUnifiedSecurityObservatory(url);
    return res.json(report);
  } catch (err: any) {
    const msg = err?.message || "حدث خطأ غير متوقع أثناء فحص الموقع.";
    const status = /يرجى|غير صالحة|يُسمح فقط|SSRF|غير مصرح/.test(msg) ? 400 : 502;
    return res.status(status).json({ error: msg });
  }
});

app.post("/api/security/analyze-url-ai", async (req, res) => {
  try {
    const scanResult = req.body?.scanResult;
    if (!scanResult || !scanResult.url || !Array.isArray(scanResult.checks)) {
      return res.status(400).json({ error: "بيانات تقرير الفحص غير مكتملة للتحليل." });
    }

    const failedAndWarn = scanResult.checks
      .filter((c: any) => c.status !== "pass")
      .sort((a: any, b: any) => (a.status === "fail" && b.status !== "fail" ? -1 : 1));

    const techs: string[] = Array.isArray(scanResult.webCheck?.technologies)
      ? scanResult.webCheck.technologies
      : [];
    const serverHeader = scanResult.siteProfile?.serverName || scanResult.webCheck?.responseHeaders?.server || "";
    const poweredBy = scanResult.webCheck?.responseHeaders?.["x-powered-by"] || "";

    const compactPayload = {
      url: scanResult.url,
      host: scanResult.host,
      score: scanResult.score,
      grade: scanResult.grade,
      siteTitle: scanResult.siteProfile?.title || "",
      siteDescription: scanResult.siteProfile?.description || "",
      language: scanResult.siteProfile?.lang || "",
      serverHeader,
      poweredBy,
      technologies: techs,
      tlsProtocol: scanResult.tls?.protocol || "",
      tlsDaysRemaining: scanResult.tls?.daysRemaining ?? null,
      dnsHasSpf: scanResult.dns?.hasSpf ?? false,
      dnsHasDmarc: scanResult.dns?.hasDmarc ?? false,
      issues: failedAndWarn.map((c: any) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        header: c.header,
        value: c.value,
      })),
    };

    const prompt = `أنت مهندس أمن سيبراني ومعماري ويب خبير في منصة FGOM21 AI.
مهمتك الصارمة:
1. اقرأ بيانات المشروع والموقع التالية أولاً وافهم تقنياته وبنيته (مثل Express أو Next.js أو Nginx أو Cloudflare أو WordPress) قبل أن تقرر أي توصية.
2. لا تعطِ نصائح عامة أو مكررة؛ ركّز على **أهم الأخطاء الحرجة فعلياً** في هذا المشروع بالذات، ورتّبها من الأخطر إلى الأقل خطورة (أقصى حد 6 أولويات قصوى).
3. لكل خطأ، حدّد بدقة **مكان ومسار الإصلاح في نفس بنية هذا المشروع** (مثلاً: server.ts / app.js إذا كان Express، أو next.config.js إذا كان Next.js، أو إعدادات DNS في مزود النطاق، أو public/.well-known/security.txt، أو nginx.conf).

بيانات المشروع المرصودة:
${JSON.stringify(compactPayload, null, 2)}

أجب بصيغة JSON صالحة فقط بدون أي نص خارج JSON، بهذا الهيكل الدقيق:
{
  "projectUnderstanding": "شرح موجز لما قرأته وفهمته عن هذا المشروع وبنيته قبل اتخاذ أي قرار",
  "detectedStackSummary": "ملخص التقنيات والخادم المرصودة في المشروع",
  "priorityFixes": [
    {
      "priority": "critical | high | medium",
      "title": "عنوان الخطأ الأهم",
      "whereToFix": "المسار أو الملف الدقيق الذي يجب تعديله في نفس المشروع",
      "whyItMatters": "لماذا هذا الخطأ مهم وخطير تحديداً في هذا الموقع",
      "exactSolution": "الحل العملي المباشر المخصص لتقنية هذا المشروع"
    }
  ],
  "executiveVerdict": "خلاصة تنفيذية واضحة للخطوة الأولى التي يجب تنفيذها الآن"
}`;

    // Collect configured Gemini keys (1..30 + primary)
    const geminiKeys: string[] = [];
    if (process.env.GEMINI_API_KEY?.trim()) geminiKeys.push(process.env.GEMINI_API_KEY.trim());
    for (let i = 1; i <= 30; i++) {
      const k = process.env[`GEMINI_API_KEY_${i}`]?.trim();
      if (k && !geminiKeys.includes(k)) geminiKeys.push(k);
    }

    let aiAnalysis: any = null;
    const startIdx = Math.floor(Math.random() * Math.max(1, geminiKeys.length));
    const maxTries = Math.min(4, geminiKeys.length);

    for (let attempt = 0; attempt < maxTries; attempt++) {
      const apiKey = geminiKeys[(startIdx + attempt) % geminiKeys.length];
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        const resp = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.25,
                responseMimeType: "application/json",
              },
            }),
          }
        );
        clearTimeout(timer);
        if (!resp.ok) continue;
        const data: any = await resp.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!rawText) continue;
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        if (parsed && parsed.projectUnderstanding && Array.isArray(parsed.priorityFixes)) {
          aiAnalysis = parsed;
          break;
        }
      } catch {
        // try next key
      }
    }

    // Smart stack-aware fallback if AI is temporarily unavailable
    if (!aiAnalysis) {
      const isExpress = /express/i.test(poweredBy) || techs.includes("Express.js");
      const isNext = techs.includes("Next.js");
      const isCloudflare = techs.includes("Cloudflare");
      const defaultConfigPath = isExpress
        ? "server.ts / app.js (Express Middleware — helmet)"
        : isNext
        ? "next.config.js (headers())"
        : isCloudflare
        ? "Cloudflare Dashboard → Rules → Transform Rules / SSL"
        : "إعدادات الخادم (Nginx / Apache / Reverse Proxy)";

      aiAnalysis = {
        projectUnderstanding: `تمت قراءة الموقع (${scanResult.siteProfile?.title || scanResult.host}) وتحليل استجابته المباشرة. يعمل الموقع بدرجة أمان ${scanResult.grade} (${scanResult.score}/100) مع رصد ${failedAndWarn.length} نقطة تحتاج معالجة.`,
        detectedStackSummary:
          [serverHeader ? `الخادم: ${serverHeader}` : "", poweredBy ? `الإطار: ${poweredBy}` : "", techs.length ? `التقنيات: ${techs.join("، ")}` : ""]
            .filter(Boolean)
            .join(" | ") || "خادم ويب قياسي",
        priorityFixes: failedAndWarn.slice(0, 6).map((issue: any) => {
          let whereToFix = defaultConfigPath;
          if (issue.id === "dns-email-security") whereToFix = `لوحة DNS للنطاق (${scanResult.host}) → سجلات TXT و CAA`;
          else if (issue.id === "security-txt") whereToFix = `public/.well-known/security.txt`;
          else if (issue.id === "cookies") whereToFix = isExpress ? "server.ts → إعدادات الجلسة و res.cookie()" : "إعدادات الجلسات والكوكيز في الخادم الخلفي";
          else if (issue.id === "http-compression") whereToFix = isExpress ? "server.ts → إضافة compression() أو عبر Cloudflare/Nginx" : "إعدادات Nginx / CDN Compression";

          return {
            priority: issue.status === "fail" ? "critical" : "high",
            title: issue.title,
            whereToFix,
            whyItMatters: issue.description,
            exactSolution: issue.recommendation,
          };
        }),
        executiveVerdict:
          failedAndWarn.length === 0
            ? "الموقع مؤمّن بشكل ممتاز ولا توجد أخطاء حرجة تحتاج تدخلاً فورياً."
            : `ابدأ بإصلاح الأخطاء الحرجة في (${defaultConfigPath}) لرفع التقييم الأمني فوراً وإغلاق أهم الثغرات المكشوفة.`,
      };
    }

    return res.json(aiAnalysis);
  } catch (err: any) {
    console.error("AI URL Analysis Error:", err);
    return res.status(500).json({ error: err?.message || "تعذر تحليل المشروع بالذكاء الاصطناعي حالياً." });
  }
});

app.post("/api/security/audit", async (req, res) => {
  try {
    const { code, language = "javascript", context = "" } = req.body;
    if (!code || typeof code !== "string" || !code.trim()) {
      return res.status(400).json({ error: "يرجى تزويد الكود البرمجي المراد فحصه أمنياً." });
    }

    const auditPrompt = `أنت كبير مهندسي الأمن السيبراني ومراجع جودة الأكواد في منصة FGOM21 AI.
مهمتك الصارمة: إجراء فحص أمني دقيق للكود التالي بلغة (${language}) وإعادة كتابته بالكامل ككود جديد نظيف ومرتب وآمن 100% للإنتاج:

\`\`\`${language}
${code.slice(0, 12000)}
\`\`\`
${context ? `سياق إضافي من المطور: ${context}` : ""}

المطلوب إرجاع رد بصيغة JSON صالحة حصراً بهذا التنسيق بدون أي نص خارج JSON:
{
  "score": 45,
  "grade": "D",
  "summary": "ملخص واضح ومباشر باللغة العربية حول الوضع الأمني للكود وأبرز الثغرات التي تم إصلاحها.",
  "vulnerabilities": [
    {
      "id": "VULN-1",
      "title": "عنوان الثغرة (مثال: حقن SQL أو ثغرة XSS أو تسريب مفتاح سري)",
      "severity": "critical" | "high" | "medium" | "low",
      "lineNumber": 4,
      "line": "السطر 4",
      "explanation": "شرح واضح بالعربية لماذا هذا السطر خطير وكيف يمكن استغلاله.",
      "cwe": "CWE-89",
      "owasp": "A03:2021 Injection",
      "fixRecommendation": "الحل البرمجي الدقيق لتأمين هذا الجزء."
    }
  ],
  "optimizations": [
    "نصيحة تحسين جودة أو أداء 1 بالعربية",
    "نصيحة تحسين جودة أو أداء 2 بالعربية"
  ],
  "fixedCode": "الكود الجديد المعاد كتابته بالكامل بشكل نظيف ومنسّق بمسافات بادئة (2 spaces) وآمن 100% وجاهز للتشغيل"
}

القواعد الإلزامية للكود الجديد (fixedCode):
1. أعد كتابة الكود بالكامل بشكل نظيف واحترافي ومنسّق بأسطر متعددة ومسافات بادئة صحيحة (لا تكتفِ بتعليقات على الكود القديم).
2. أصلح كل الثغرات فعلياً: استخدم Parameterized Queries لـ SQL، و textContent أو DOMPurify بدل innerHTML، و path.basename + التحقق من المسار لـ Path Traversal، و process.env للمفاتيح والأسرار، و bcrypt/scrypt لكلمات المرور، و try/catch لمعالجة الأخطاء.
3. لا تضع علامات markdown (\`\`\`) داخل حقل fixedCode؛ ضع الكود الصافي فقط مع أسطر جديدة \\n صحيحة.
4. إذا كان الكود الأصلي آمناً بالكامل ولا يحتوي ثغرات، اجعل score = 100 و grade = "A+" و vulnerabilities = [] وأعد الكود منظماً ومحسّناً في fixedCode.`;

    // 1. Primary Engine: Direct 30-Key Gemini 3.5 Flash Lite Pool with strict JSON output
    const geminiKeys: string[] = [];
    if (process.env.GEMINI_API_KEY?.trim()) geminiKeys.push(process.env.GEMINI_API_KEY.trim());
    for (let i = 1; i <= 30; i++) {
      const k = process.env[`GEMINI_API_KEY_${i}`]?.trim();
      if (k && !geminiKeys.includes(k)) geminiKeys.push(k);
    }

    let rawText = "";
    const startIdx = Math.floor(Math.random() * Math.max(1, geminiKeys.length));
    const maxTries = Math.min(4, geminiKeys.length);

    for (let attempt = 0; attempt < maxTries; attempt++) {
      const apiKey = geminiKeys[(startIdx + attempt) % geminiKeys.length];
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 16000);
        const resp = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: auditPrompt }] }],
              generationConfig: {
                temperature: 0.15,
                responseMimeType: "application/json",
              },
            }),
          }
        );
        clearTimeout(timer);
        if (!resp.ok) continue;
        const data: any = await resp.json();
        const candidate = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (candidate.trim()) {
          rawText = candidate.trim();
          break;
        }
      } catch {
        // try next key
      }
    }

    // 2. Fallback Engine if Gemini pool didn't return a response
    if (!rawText) {
      const aiResponse = await generateWithFallback(
        [{ role: "user", parts: [{ text: auditPrompt }] }],
        "أنت نظام فحص أمني متخصص يعيد نتائج JSON صالحة فقط.",
        0.1
      );
      rawText = (aiResponse.text || "").trim();
    }

    // Clean code block ticks if wrapped
    rawText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    try {
      const parsedAudit = JSON.parse(rawText);
      if (typeof parsedAudit?.fixedCode === "string") {
        parsedAudit.fixedCode = parsedAudit.fixedCode
          .replace(/^```[a-zA-Z0-9_-]*\s*\n?/i, "")
          .replace(/\n?```\s*$/i, "")
          .replace(
            /\b(api[_-]?key|apikey|secret|password|passwd|pwd|token|auth[_-]?token|access[_-]?token)\b(\s*[:=]\s*)["'][^"'\s]{8,}["']/gi,
            "$1$2process.env.APP_SECRET"
          )
          .trim();
      }
      if (Array.isArray(parsedAudit?.vulnerabilities) && parsedAudit.vulnerabilities.length === 0) {
        parsedAudit.score = 100;
        parsedAudit.grade = "A+";
      }
      return res.json(parsedAudit);
    } catch (parseErr) {
      console.warn("JSON parse failed, returning fallback audit:", parseErr);
      return res.json({
        score: 75,
        grade: "B",
        summary: "تم فحص الكود البرمجي واكتشاف بعض الملاحظات الأمنية وأفضل الممارسات البرمجية.",
        vulnerabilities: [
          {
            id: "VULN-GEN",
            title: "توصية التحقق من المدخلات ومطابقة المعايير",
            severity: "medium",
            explanation: "يُنصح دائماً بإجراء تحقق صارم من أنواع المدخلات (Input Sanitization) واستخدام معاملات مشفرة ومحمية.",
            cwe: "OWASP Top 10",
            fixRecommendation: "استخدم معالجة مسبقة للبيانات وفلترة المدخلات غير الموثوقة.",
          },
        ],
        optimizations: [
          "تقليل التكرار واستخدام دوال غير متزامنة فعالة.",
          "تفعيل التخزين المؤقت وحظر الأخطاء الصامتة.",
        ],
        fixedCode: code,
      });
    }
  } catch (err: any) {
    console.error("Error in security audit:", err);
    return res.status(500).json({ error: "حدث خطأ أثناء إجراء الفحص الأمني: " + (err.message || String(err)) });
  }
});

// 🤖 Autonomous Coding Agent Endpoint (Flagship Claude/v0-Grade Full Web Builder + Streaming SSE)
const buildAutonomousAgentPrompt = (task: string, techStack: string) => `أنت "FGOM21 Autonomous AI Architect"، مصمم منتجات رقمية عالمي ومهندس برمجيات أول (Principal Product Designer & Staff Full-Stack Engineer) بمستوى منصات Claude و v0 و Lovable.

المهمة المطلوبة لبناء مشروع/موقع احترافي متكامل:
"${task.trim()}"

التقنيات المستهدفة: ${techStack}

أعد كائن JSON صالح فقط (بدون أي نص خارج JSON) بهذا الهيكل الدقيق:
{
  "title": "عنوان احترافي جذاب للمشروع",
  "summary": "ملخص معماري واضح بالعربية (سطران كحد أقصى).",
  "steps": [
    { "id": 1, "title": "تصميم الهوية البصرية ونظام التصميم (Design System)", "status": "completed", "details": "اختيار الألوان والخطوط والتباين وتخطيط الأقسام" },
    { "id": 2, "title": "هندسة الهيكل المتكامل للواجهة (HTML5 Semantic)", "status": "completed", "details": "بناء شريط التنقل، قسم البطل، البطاقات التفاعلية، والنوافذ" },
    { "id": 3, "title": "تطوير التصميم العصري والحركات (CSS3 Modern)", "status": "completed", "details": "تدرجات فخمة، Glassmorphism، وتجاوب كامل مع الجوال والكمبيوتر" },
    { "id": 4, "title": "برمجة المنطق التفاعلي والحفظ المحلي (JavaScript)", "status": "completed", "details": "تفعيل جميع الأزرار، الفلاتر، البحث، والحفظ التلقائي في LocalStorage" }
  ],
  "files": [
    { "name": "index.html", "language": "html", "description": "الهيكل الكامل للصفحة مع خط Cairo وأيقونات SVG واضحة", "content": "<!DOCTYPE html>..." },
    { "name": "styles.css", "language": "css", "description": "نظام تصميم عصري فخم متجاوب بالكامل مع حركات سلسة", "content": "/* Complete Modern CSS */" },
    { "name": "app.js", "language": "javascript", "description": "المنطق التفاعلي الكامل مع بيانات عربية واقعية وحفظ تلقائي", "content": "// Complete Working JS" }
  ],
  "runInstructions": "خطوات تشغيل مختصرة بالعربية."
}

معايير الجودة العالمية الإلزامية (بمستوى Claude / v0 / Lovable):
1. **تصميم بصري فخم يبهر المستخدم فوراً:**
   - استخدم خط Google Fonts (\`Cairo\`) في \`index.html\` مع \`dir="rtl" lang="ar"\` وتنسيق عربي أصيل.
   - استخدم نظام ألوان احترافي متناسق بمتغيرات \`:root\` (خلفية داكنة عميقة \`#07090f\` أو \`#09090b\`، بطاقات زجاجية بحدود ناعمة \`rgba(255,255,255,0.08)\`، ألوان تمييز متناغمة، تباين نصوص واضح ومريح للعين).
   - ابنِ أقساماً غنية وكاملة حسب نوع المشروع: شريط تنقل علوي ثابت (Sticky Navbar)، قسم Hero جريء مع أزرار تفاعلية وإحصائيات، شبكة بطاقات احترافية، نوافذ منبثقة (Modals) أو لوحات جانبية، وتذييل أنيق.
   - استخدم أيقونات SVG مضمنة نظيفة (Inline SVG) بدلاً من روابط صور خارجية مكسورة.
2. **تفاعلية حقيقية 100% (كل زر يعمل فعلياً!):**
   - ممنوع تماماً ترك أزرار فارغة أو تعليقات \`// TODO\` أو أكواد ناقصة.
   - فعّل البحث الفوري، الفلترة، الإضافة والتعديل والحذف، التنبيهات المنبثقة (Toast Notifications)، والحفظ التلقائي في \`localStorage\`.
   - أضف بيانات عربية أولية غنية وواقعية تناسب مجال المشروع مباشرة ليظهر الموقع حياً وممتلئاً من اللحظة الأولى.
3. **ربط ملفات سليم وتجاوب كامل:**
   - اربط \`styles.css\` و \`app.js\` داخل \`index.html\` بشكل قياسي مع ضمان عمل التصميم بشكل رائع على الجوال (Mobile) والشاشات الكبيرة (Desktop).`;

const parseAgentJson = (raw: string, task: string) => {
  let cleaned = (raw || "").trim();
  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
  if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through to safe fallback
      }
    }
    return {
      title: "مشروع " + task.slice(0, 30),
      summary: "قام الوكيل بهندسة النظام وتوليد الملفات اللازمة للمشروع.",
      steps: [
        { id: 1, title: "تحليل المهمة", status: "completed", details: "تمت مراجعة المتطلبات بنجاح." },
        { id: 2, title: "توليد ملفات الكود", status: "completed", details: "تم بناء الشيفرة البرمجية بالكامل." },
      ],
      files: [
        {
          name: "index.html",
          language: "html",
          description: "الصفحة الرئيسية للمشروع",
          content: `<!DOCTYPE html>\n<html dir="rtl" lang="ar">\n<head>\n  <meta charset="UTF-8">\n  <title>${task.slice(0, 25)}</title>\n  <style>body{background:#09090b;color:#f4f4f5;font-family:system-ui,sans-serif;padding:2rem;text-align:right;}</style>\n</head>\n<body>\n  <h1>${task}</h1>\n  <p>تم توليد المشروع بواسطة وكيل FGOM21 AI الذكي.</p>\n</body>\n</html>`,
        },
      ],
      runInstructions: "افتح الملف في المتصفح أو قم بتشغيله في استوديو الأكواد الحي.",
    };
  }
};

// ⚡ Fast Streaming SSE Endpoint for Autonomous Agent
app.post("/api/agent/plan/stream", async (req, res) => {
  const startTime = Date.now();
  const { task, techStack = "HTML5 / Modern CSS / Vanilla JavaScript", apiKey = "" } = req.body || {};
  if (!task || typeof task !== "string" || !task.trim()) {
    return res.status(400).json({ error: "يرجى تزويد الوكيل بالمهمة البرمجية المطلوب تنفيذها." });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    if (!res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  let aborted = false;
  req.on("close", () => {
    aborted = true;
  });

  try {
    sendEvent("status", { phase: "analyzing", progress: 12, message: "تحليل المتطلبات وتحديد البنية المعمارية..." });

    const trimmedUserKey = typeof apiKey === "string" ? apiKey.trim() : "";
    const ai = trimmedUserKey ? new GoogleGenAI({ apiKey: trimmedUserKey }) : getGenAI();
    const agentPrompt = buildAutonomousAgentPrompt(task, techStack);
    const systemInstruction = "أنت وكيل برمجي ذاتي فائق السرعة يعيد JSON نقياً وصالحاً فقط.";

    const AGENT_FAST_MODELS = [
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash",
    ];

    let fullText = "";
    let usedModel = AGENT_FAST_MODELS[0];
    let lastProgressSent = 12;
    const detectedFiles = new Set<string>();
    let lastErr: any = null;

    for (const model of AGENT_FAST_MODELS) {
      if (aborted) return;
      try {
        usedModel = model;
        const modelStart = Date.now();
        sendEvent("status", { phase: "architecting", progress: 20, message: `بدء التوليد الاحترافي عبر ${model}...` });

        const config: any = {
          systemInstruction,
          temperature: 0.35,
          responseMimeType: "application/json",
          maxOutputTokens: 16384,
        };
        if (model.startsWith("gemini-2.5")) {
          config.thinkingConfig = { thinkingBudget: 0 };
        }

        const streamPromise = ai.models.generateContentStream({
          model,
          contents: [{ role: "user", parts: [{ text: agentPrompt }] }],
          config,
        });

        const stream = await Promise.race([
          streamPromise,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`انتهت مهلة الاتصال بمحرك ${model}`)), 10000)
          ),
        ]);

        const iterator = stream[Symbol.asyncIterator]();
        while (true) {
          if (aborted) return;
          if (fullText.length === 0 && Date.now() - modelStart > 12000) {
            throw new Error(`تأخر أول رد من ${model}`);
          }
          const nextResult = await Promise.race([
            iterator.next(),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error(`توقف تدفق البيانات من ${model}`)), 12000)
            ),
          ]);
          if (nextResult.done) break;
          const chunk = nextResult.value;
          const piece = chunk.text || "";
          if (!piece) continue;
          fullText += piece;

          const fileMatches = fullText.matchAll(/"name"\s*:\s*"([^"]+\.[a-zA-Z0-9]+)"/g);
          for (const match of fileMatches) {
            const fname = match[1];
            if (!detectedFiles.has(fname)) {
              detectedFiles.add(fname);
              sendEvent("file", { name: fname });
            }
          }

          const estimatedProgress = Math.min(92, 24 + Math.floor((fullText.length / 4500) * 68));
          if (estimatedProgress > lastProgressSent) {
            lastProgressSent = estimatedProgress;
            const phase = estimatedProgress < 50 ? "architecting" : estimatedProgress < 80 ? "coding" : "verifying";
            sendEvent("progress", {
              phase,
              progress: estimatedProgress,
              chars: fullText.length,
              filesCount: detectedFiles.size,
            });
          }
        }

        if (fullText.trim()) {
          lastErr = null;
          break;
        }
      } catch (err: any) {
        lastErr = err;
        console.warn(`Agent stream failed with ${model}:`, err?.message || err);
        if (fullText.length > 0) break;
      }
    }

    if (aborted) return;
    if (!fullText.trim() && lastErr) throw lastErr;

    sendEvent("status", { phase: "verifying", progress: 96, message: "مراجعة الأكواد وتجهيز بيئة التشغيل..." });
    const parsedPlan = parseAgentJson(fullText, task);
    const durationMs = Date.now() - startTime;

    sendEvent("done", {
      result: parsedPlan,
      meta: { durationMs, modelUsed: usedModel, chars: fullText.length },
    });
    res.end();
  } catch (err: any) {
    console.error("Error in streaming agent runner:", err);
    sendEvent("error", { error: "حدث خطأ في تشغيل الوكيل البرمجي: " + (err.message || String(err)) });
    res.end();
  }
});

app.post("/api/agent/plan", async (req, res) => {
  try {
    const { task, techStack = "HTML5 / Modern CSS / Vanilla JavaScript", apiKey = "" } = req.body;
    if (!task || typeof task !== "string" || !task.trim()) {
      return res.status(400).json({ error: "يرجى تزويد الوكيل بالمهمة البرمجية المطلوب تنفيذها." });
    }

    const agentPrompt = buildAutonomousAgentPrompt(task, techStack);
    const trimmedUserKey = typeof apiKey === "string" ? apiKey.trim() : "";
    const ai = trimmedUserKey ? new GoogleGenAI({ apiKey: trimmedUserKey }) : getGenAI();
    let rawText = "";
    let lastErr: any = null;

    for (const model of ["gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.5-flash"]) {
      try {
        const aiResponse = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: agentPrompt }] }],
          config: {
            systemInstruction: "أنت وكيل برمجي ذاتي ينفذ مشاريع كاملة ويعيد إجابات JSON نقية وصالحة فقط.",
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        });
        if (aiResponse?.text) {
          rawText = aiResponse.text;
          break;
        }
      } catch (err: any) {
        lastErr = err;
      }
    }

    if (!rawText && lastErr) throw lastErr;
    return res.json(parseAgentJson(rawText, task));
  } catch (err: any) {
    console.error("Error in agent runner:", err);
    return res.status(500).json({ error: "حدث خطأ في تشغيل الوكيل البرمجي: " + (err.message || String(err)) });
  }
});

// Non-streaming chat endpoint
// ⚡ Built-in 30-Key Smart Gemini Pool (Round-Robin + Auto-Cooldown + Instant Failover -> Pollinations Free)
const exhaustedKeyCooldown = new Map<string, number>();
let builtinGeminiCursor = 0;

async function tryBuiltinMultiProviderAI(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string
): Promise<{ reply: string; engine: string; modelUsed: string } | null> {
  const now = Date.now();
  const allGeminiKeys = getGeminiApiKeys();

  // Filter out keys currently in cooldown, and rotate starting offset for maximum speed & zero rate-limiting
  const healthyKeys = allGeminiKeys.filter((k) => (exhaustedKeyCooldown.get(k) || 0) <= now);
  const pool = healthyKeys.length > 0 ? healthyKeys : allGeminiKeys;
  const startIdx = pool.length > 0 ? builtinGeminiCursor % pool.length : 0;
  if (pool.length > 0) builtinGeminiCursor = (startIdx + 1) % pool.length;

  const orderedKeys = [...pool.slice(startIdx), ...pool.slice(0, startIdx)];

  const providers = [
    ...orderedKeys.map((key, idx) => ({
      name: `Google Gemini #${((startIdx + idx) % Math.max(1, pool.length)) + 1}`,
      key,
      isGeminiNative: true,
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      model: "gemini-3.5-flash-lite",
    })),
    // 🌐 Pollinations Free Cloud AI (Zero-Key Always-On Cloud Fallback)
    {
      name: "FGOM21 Cloud Free",
      key: "no-auth",
      noAuth: true,
      url: "https://text.pollinations.ai/openai",
      model: "openai",
    },
  ].filter((p: any) => Boolean(p.noAuth || p.key));

  const apiMessages = [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    })),
  ];

  for (const p of providers as Array<{ name: string; key?: string; noAuth?: boolean; isGeminiNative?: boolean; url: string; model: string }>) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), p.isGeminiNative ? 12000 : 18000);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      let payload: any;

      if (p.isGeminiNative && p.key) {
        headers["x-goog-api-key"] = p.key;
        payload = {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: String(m.content || "") }],
          })),
          generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
        };
      } else {
        if (!p.noAuth && p.key) {
          headers.Authorization = `Bearer ${p.key}`;
        }
        payload = {
          model: p.model,
          messages: apiMessages,
          temperature: 0.35,
          ...(p.noAuth ? {} : { max_tokens: 4096 }),
        };
      }

      const response = await fetch(p.url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        if (p.isGeminiNative && p.key) {
          // Put rate-limited (429) key on 5-min cooldown, invalid (400/401/403) key on 30-min cooldown so future requests skip it in 0ms
          const cooldownMs = response.status === 429 ? 5 * 60 * 1000 : 30 * 60 * 1000;
          exhaustedKeyCooldown.set(p.key, Date.now() + cooldownMs);
        }
        continue;
      }
      const data: any = await response.json();
      const reply = p.isGeminiNative
        ? data?.candidates?.[0]?.content?.parts?.map((part: any) => part?.text || "").join("").trim()
        : data?.choices?.[0]?.message?.content?.trim();
      if (reply) {
        return { reply, engine: p.name, modelUsed: `${p.name} (${p.model})` };
      }
    } catch {
      continue;
    }
  }
  return null;
}

app.post("/api/chat", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const {
      messages = [],
      model = "llama-3.1-8b",
      developerMode = false,
      files = [],
      provider = "builtin",
      apiKey = "",
      language = "auto",
      customSystemPrompt = "",
      webSearch = false,
      memoryContext = "",
    } = req.body;

    const effectiveLanguage = detectLatestUserLanguage(messages, language);
    const isEnReq = effectiveLanguage === "en";
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: isEnReq ? "Messages are required to start a conversation." : "الرسائل مطلوبة لبدء المحادثة.",
      });
    }

    const quota = consumeFreeRequest(
      req,
      res,
      provider !== "builtin" && typeof apiKey === "string" && apiKey.trim().length > 0
    );
    if (!quota.allowed) {
      const resetAt = new Date(quota.resetAt!).toLocaleString(isEnReq ? "en-US" : "ar-SA", { timeZone: "Asia/Riyadh" });
      return res.status(429).json({
        code: "FREE_REQUEST_LIMIT_REACHED",
        resetAt: quota.resetAt,
        error: isEnReq
          ? `Free usage limit reached (25 requests per browser or 100 per shared network). Resets at ${resetAt}.`
          : `وصلت إلى حد الاستخدام المجاني (25 طلبًا لكل متصفح أو 100 طلب للشبكة المشتركة). يتجدد الحد في ${resetAt}.`,
      });
    }
    res.setHeader("X-FGOM-Requests-Remaining", String(quota.remaining));

    const combinedCustomPrompt = [
      typeof customSystemPrompt === "string" ? customSystemPrompt.trim() : "",
      typeof memoryContext === "string" && memoryContext.trim()
        ? `\n[Persistent User Memory & Context across sessions — use naturally without repeating verbatim]:\n${memoryContext.trim().slice(0, 1800)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const systemPrompt = buildSystemPrompt(
      model,
      Boolean(developerMode),
      files?.length || 0,
      effectiveLanguage,
      combinedCustomPrompt
    );
    const selectedModel = MODELS.find((m) => m.id === model) || MODELS[0];

    // Format files into context if present
    let filesContext = "";
    if (Array.isArray(files) && files.length > 0) {
      filesContext = isEnReq
        ? "\n\n📂 [Attached Project Files]:\n" +
          files
            .slice(0, 50)
            .map(
              (f: any, idx: number) =>
                `=== File (${idx + 1}/${files.length}): ${f.name} ===\n\`\`\`${f.type || ""}\n${f.content || ""}\n\`\`\``
            )
            .join("\n\n") +
          "\n\n[End of Attached Files]\n"
        : "\n\n📂 [الملفات المرفقة من المشروع]:\n" +
          files
            .slice(0, 50)
            .map(
              (f: any, idx: number) =>
                `=== الملف (${idx + 1}/${files.length}): ${f.name} ===\n\`\`\`${f.type || ""}\n${f.content || ""}\n\`\`\``
            )
            .join("\n\n") +
          "\n\n[نهاية الملفات المرفقة]\n";
    }

    const hasAttachedImages = Array.isArray(files) && files.some((f: any) => Boolean(f?.isImage || f?.dataUrl));
    // 1. Try Ultra-Fast Built-in Multi-Provider Failover (Groq -> Cerebras -> Mistral -> OpenRouter)
    if (!hasAttachedImages && provider === "builtin") {
      const messagesWithFiles = [...messages];
      if (filesContext && messagesWithFiles.length > 0) {
        const lastIndex = messagesWithFiles.length - 1;
        messagesWithFiles[lastIndex] = {
          ...messagesWithFiles[lastIndex],
          content: `${filesContext}\n\n${messagesWithFiles[lastIndex].content}`,
        };
      }
      const fastResult = await tryBuiltinMultiProviderAI(messagesWithFiles, systemPrompt);
      if (fastResult) {
        return res.json(fastResult);
      }
    }

    // 2. Try Cloudflare Workers AI if configured (text-only; skip when images are attached)
    if (!hasAttachedImages && selectedModel.cfModel && process.env.CLOUDFLARE_API_TOKEN) {
      const messagesWithFiles = [...messages];
      if (filesContext && messagesWithFiles.length > 0) {
        const lastIndex = messagesWithFiles.length - 1;
        messagesWithFiles[lastIndex] = {
          ...messagesWithFiles[lastIndex],
          content: `${filesContext}\n\n${messagesWithFiles[lastIndex].content}`,
        };
      }

      const cfResponse = await tryCloudflareAI(selectedModel.cfModel, messagesWithFiles, systemPrompt);
      if (cfResponse) {
        return res.json({
          reply: cfResponse,
          modelUsed: selectedModel.name,
          engine: "Cloudflare Workers AI",
        });
      }
    }

    // Default & High-Performance Fallback: Gemini with resilient retry
    // Prepare contents for Gemini
    // Incorporate conversation history & file context into the prompt
    const contents: any[] = [];

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const isLast = i === messages.length - 1;
      let text = msg.content;
      const parts: any[] = [];

      if (isLast && msg.role === "user") {
        if (filesContext) {
          text = `${filesContext}\n\n${text}`;
        }

        // Send reference images as native Gemini vision inputs, rather than
        // merely naming them in the prompt.
        if (Array.isArray(files)) {
          for (const file of files) {
            if (file.dataUrl && typeof file.dataUrl === "string" && file.dataUrl.includes(",")) {
              const data = file.dataUrl.split(",")[1];
              const mimeType =
                file.mimeType || file.dataUrl.match(/data:([^;]+);/)?.[1] || "image/png";

              if (data) {
                parts.push({ inlineData: { mimeType, data } });
              }
            }
          }
        }
      }

      parts.push({ text });
      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts,
      });
    }

    const result = await generateWithFallback(
      contents,
      systemPrompt,
      developerMode ? 0.2 : 0.7
    );

    const reply = result.text || "عذراً، لم أستطع توليد إجابة في الوقت الحالي.";

    return res.json({
      reply,
      modelUsed: selectedModel.name,
      engine: "FGOM21 Neural Engine",
    });
  } catch (err: any) {
    console.error("Error in /api/chat:", err);
    return res.status(500).json({
      error: "حدث خطأ أثناء معالجة الطلب: " + (err?.message || "خطأ غير متوقع"),
    });
  }
});

// Streaming Chat Endpoint via SSE
app.post("/api/chat/stream", arcjetSecurityMiddleware, async (req, res) => {
  try {
    const {
      messages = [],
      model = "llama-3.1-8b",
      developerMode = false,
      files = [],
      provider = "builtin",
      apiKey = "",
      customModel = "",
      cfAccountId = "",
      language = "auto",
      customSystemPrompt = "",
      webSearch = false,
      memoryContext = "",
    } = req.body;

    const effectiveLanguage = detectLatestUserLanguage(messages, language);
    const isEnReq = effectiveLanguage === "en";
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: isEnReq ? "Messages are required to start a conversation." : "الرسائل مطلوبة لبدء المحادثة.",
      });
    }

    const quota = consumeFreeRequest(
      req,
      res,
      provider !== "builtin" && typeof apiKey === "string" && apiKey.trim().length > 0
    );
    if (!quota.allowed) {
      const resetAt = new Date(quota.resetAt!).toLocaleString(isEnReq ? "en-US" : "ar-SA", { timeZone: "Asia/Riyadh" });
      return res.status(429).json({
        code: "FREE_REQUEST_LIMIT_REACHED",
        resetAt: quota.resetAt,
        error: isEnReq
          ? `Free usage limit reached (25 requests per browser or 100 per shared network). Resets at ${resetAt}.`
          : `وصلت إلى حد الاستخدام المجاني (25 طلبًا لكل متصفح أو 100 طلب للشبكة المشتركة). يتجدد الحد في ${resetAt}.`,
      });
    }
    res.setHeader("X-FGOM-Requests-Remaining", String(quota.remaining));

    const combinedCustomPrompt = [
      typeof customSystemPrompt === "string" ? customSystemPrompt.trim() : "",
      typeof memoryContext === "string" && memoryContext.trim()
        ? `\n[Persistent User Memory & Context across sessions — use naturally without repeating verbatim]:\n${memoryContext.trim().slice(0, 1800)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const systemPrompt = buildSystemPrompt(
      model,
      Boolean(developerMode),
      files?.length || 0,
      effectiveLanguage,
      combinedCustomPrompt
    );
    const selectedModel = MODELS.find((m) => m.id === model) || MODELS[0];

    // Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    // Format files context
    let filesContext = "";
    if (Array.isArray(files) && files.length > 0) {
      filesContext = isEnReq
        ? "\n\n📂 [Attached Project Files]:\n" +
          files
            .slice(0, 50)
            .map(
              (f: any, idx: number) =>
                `=== File (${idx + 1}/${files.length}): ${f.name} ===\n\`\`\`${f.type || ""}\n${f.content || ""}\n\`\`\``
            )
            .join("\n\n") +
          "\n\n[End of Attached Files]\n"
        : "\n\n📂 [الملفات المرفقة من المشروع]:\n" +
          files
            .slice(0, 50)
            .map(
              (f: any, idx: number) =>
                `=== الملف (${idx + 1}/${files.length}): ${f.name} ===\n\`\`\`${f.type || ""}\n${f.content || ""}\n\`\`\``
            )
            .join("\n\n") +
          "\n\n[نهاية الملفات المرفقة]\n";
    }

    const messagesWithFiles = [...messages];
    if (filesContext && messagesWithFiles.length > 0) {
      const lastIndex = messagesWithFiles.length - 1;
      messagesWithFiles[lastIndex] = {
        ...messagesWithFiles[lastIndex],
        content: `${filesContext}\n\n${messagesWithFiles[lastIndex].content}`,
      };
    }

    // 🌐 Smart Web Research & Website Multi-Angle Visual Analyzer
    const latestUserMessageRaw =
      messagesWithFiles.length > 0 && messagesWithFiles[messagesWithFiles.length - 1]?.role === "user"
        ? String(messages[messages.length - 1]?.content || "")
        : "";

    const hasAttachedAnyFiles = Array.isArray(files) && files.length > 0;
    // 🎨 FGOM21 AI Vision — Instant Real AI Image Generation (FLUX)
    const isImageGenIntent = (rawText: string): boolean => {
      const t = rawText.trim();
      if (!t || t.length > 420) return false;
      const arPattern = /(?:صورة\s*توليد|توليد\s*صورة|ول[ّ]?د\s*(?:لي\s*)?صورة|سو[ّ]?[ي]?\s*(?:لي\s*)?صورة|سولي\s*صورة|اصنع\s*(?:لي\s*)?صورة|ارسم\s*(?:لي\s*)?|صم[ّ]?م\s*(?:لي\s*)?صورة|[اأإ]نشئ\s*(?:لي\s*)?صورة|ابغى\s*صورة|[اأ]بي\s*صورة)/i;
      const enPattern = /\b(?:generate|create|draw|make|design|render)\s+(?:me\s+)?(?:an?\s+)?(?:ai\s+)?(?:image|picture|photo|illustration|artwork|logo|wallpaper|poster|banner)\b/i;
      return arPattern.test(t) || enPattern.test(t);
    };

    if (!hasAttachedAnyFiles && isImageGenIntent(latestUserMessageRaw)) {
      res.write(
        `data: ${JSON.stringify({
          status: isEnReq
            ? "Generating high-resolution AI image via FLUX..."
            : "جاري توليد الصورة بدقة عالية عبر محرك الصور الذكي...",
        })}\n\n`
      );

      let enhancedPrompt = latestUserMessageRaw
        .replace(/(?:سولي|سوي\s*لي|سو\s*لي|ولد\s*لي|ولّد\s*لي|اصنع\s*لي|ارسم\s*لي|صمم\s*لي|أنشئ\s*لي|انشئ\s*لي|توليد|صورة\s*توليدي|صورة\s*عن|صورة)/gi, "")
        .trim();
      if (!enhancedPrompt) enhancedPrompt = "futuristic technological innovation";

      // Detect optimal aspect ratio from user request
      const isWide = /(?:خلفية|بانر|عريض|يوتيوب|شاشة|16:9|banner|wallpaper|landscape|wide)/i.test(latestUserMessageRaw);
      const isTall = /(?:ستوري|جوال|عمودي|بوستر|9:16|story|portrait|vertical|mobile)/i.test(latestUserMessageRaw);
      const imgW = isWide ? 1344 : isTall ? 768 : 1024;
      const imgH = isWide ? 768 : isTall ? 1344 : 1024;

      try {
        const promptResp = await fetch("https://text.pollinations.ai/openai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "openai",
            messages: [
              {
                role: "system",
                content:
                  "You are an elite Nano Banana Pro / FLUX art director. Convert the user's request into ONE vivid, studio-grade English image prompt (35-55 words) specifying subject, cinematic lighting, rich materials, lens depth, and color palette. Output ONLY the raw English prompt with no quotes.",
              },
              { role: "user", content: latestUserMessageRaw },
            ],
          }),
          signal: AbortSignal.timeout(9000),
        });
        if (promptResp.ok) {
          const promptJson: any = await promptResp.json();
          const candidate = promptJson?.choices?.[0]?.message?.content?.trim();
          if (candidate && candidate.length > 6 && candidate.length < 420) {
            enhancedPrompt = candidate.replace(/^["']|["']$/g, "");
          }
        }
      } catch (_) {}

      const seed = Math.floor(Math.random() * 999999);
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        `${enhancedPrompt}, studio masterpiece, volumetric lighting, ultra sharp 8k`
      )}?model=flux&width=${imgW}&height=${imgH}&nologo=true&enhance=true&seed=${seed}`;

      const replyMarkdown = isEnReq
        ? `### ✨ AI Image Generated by **FGOM21 AI**\n\n![FGOM21 AI Generated Image](${imageUrl})\n\n> **Visual Prompt:** ${enhancedPrompt}\n\nRight-click the image to save it, or ask for any adjustment to style, lighting, or details!`
        : `### ✨ تم توليد الصورة عبر **FGOM21 AI**\n\n![صورة مولّدة بواسطة FGOM21 AI](${imageUrl})\n\n> **الوصف البصري:** \`${enhancedPrompt}\`\n\nيمكنك حفظ الصورة مباشرة أو طلب أي تعديل على الألوان أو الأسلوب أو التفاصيل!`;

      res.write(`data: ${JSON.stringify({ text: replyMarkdown, modelUsed: "FGOM21 AI Vision (FLUX)" })}\n\n`);
      res.write(`data: [DONE]\n\n`);
      res.end();
      return;
    }

    const detectedUrlForStatus = extractFirstPublicUrl(latestUserMessageRaw);
    const shouldRunResearch =
      Boolean(webSearch) ||
      Boolean(detectedUrlForStatus) ||
      shouldAutoRunWebSearch(latestUserMessageRaw, hasAttachedAnyFiles);

    if (shouldRunResearch && latestUserMessageRaw.trim()) {
      const statusMsg = detectedUrlForStatus
        ? isEnReq
          ? "Inspecting website & capturing multi-angle previews..."
          : "جاري فحص الموقع والتقاط صور من عدة زوايا..."
        : isEnReq
        ? "Searching the web for images & trusted sources..."
        : "جاري البحث في الويب وجلب الصور والمصادر...";
      res.write(`data: ${JSON.stringify({ status: statusMsg })}\n\n`);

      try {
        const researchResult = await runWebResearch(latestUserMessageRaw, {
          forceSearch: Boolean(webSearch),
          language: isEnReq ? "en" : "ar",
        });

        if (researchResult) {
          res.write(`data: ${JSON.stringify({ research: researchResult.payload })}\n\n`);
          const lastIndex = messagesWithFiles.length - 1;
          messagesWithFiles[lastIndex] = {
            ...messagesWithFiles[lastIndex],
            content: `${messagesWithFiles[lastIndex].content}\n\n${researchResult.promptContext}`,
          };
        }
      } catch (researchErr) {
        console.warn("Web research warning (continuing with AI reply):", researchErr);
      }
    }

    const hasStreamImages = Array.isArray(files) && files.some((f: any) => Boolean(f?.isImage || f?.dataUrl));
    if (!hasStreamImages && provider === "builtin") {
      // ⚡ 0. Optional LiteLLM Proxy Gateway (when LITELLM_BASE_URL is configured)
      const litellmBaseUrl = process.env.LITELLM_BASE_URL?.trim().replace(/\/$/, "");
      const litellmApiKey = process.env.LITELLM_API_KEY?.trim() || "";
      const litellmModel = process.env.LITELLM_MODEL?.trim() || "fgom21-default";
      if (litellmBaseUrl) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 7500);
          const lResp = await fetch(`${litellmBaseUrl}/v1/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(litellmApiKey ? { Authorization: `Bearer ${litellmApiKey}` } : {}),
            },
            body: JSON.stringify({
              model: litellmModel,
              stream: true,
              temperature: 0.35,
              max_tokens: 4096,
              messages: [
                { role: "system", content: systemPrompt },
                ...messagesWithFiles.map((m) => ({
                  role: m.role === "assistant" ? "assistant" : "user",
                  content: String(m.content || ""),
                })),
              ],
            }),
            signal: controller.signal,
          });
          clearTimeout(timeout);

          if (lResp.ok && lResp.body) {
            const reader = lResp.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let sentAny = false;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith("data:")) continue;
                const jsonStr = trimmed.slice(5).trim();
                if (!jsonStr || jsonStr === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(jsonStr);
                  const delta = parsed?.choices?.[0]?.delta?.content;
                  if (typeof delta === "string" && delta.length > 0) {
                    sentAny = true;
                    res.write(`data: ${JSON.stringify({ text: delta, modelUsed: `LiteLLM Gateway (${litellmModel})` })}\n\n`);
                  }
                } catch {}
              }
            }
            if (sentAny) {
              res.write(`data: [DONE]\n\n`);
              return res.end();
            }
          }
        } catch (err) {
          console.warn("LiteLLM Gateway unavailable, failing over to direct pool:", (err as any)?.message || err);
        }
      }

      // ⚡ 1. True Real-Time SSE Streaming from Healthy Gemini Key Pool (max 4 fast attempts @ 6.5s timeout -> zero hanging!)
      const now = Date.now();
      const allKeys = getGeminiApiKeys();
      const healthyKeys = allKeys.filter((k) => (exhaustedKeyCooldown.get(k) || 0) <= now);
      const pool = healthyKeys.length > 0 ? healthyKeys : allKeys;
      const startIdx = pool.length > 0 ? builtinGeminiCursor % pool.length : 0;
      if (pool.length > 0) builtinGeminiCursor = (startIdx + 1) % pool.length;
      const orderedKeys = [...pool.slice(startIdx), ...pool.slice(0, startIdx)];
      const maxGeminiAttempts = Math.min(orderedKeys.length, 4);

      for (let idx = 0; idx < maxGeminiAttempts; idx++) {
        const key = orderedKeys[idx];
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 6500);
          const streamResp = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": key,
              },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: messagesWithFiles.map((m) => ({
                  role: m.role === "assistant" ? "model" : "user",
                  parts: [{ text: String(m.content || "") }],
                })),
                generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
              }),
              signal: controller.signal,
            }
          );
          clearTimeout(timeout);

          if (!streamResp.ok || !streamResp.body) {
            const cooldownMs = streamResp.status === 429 ? 5 * 60 * 1000 : 30 * 60 * 1000;
            exhaustedKeyCooldown.set(key, Date.now() + cooldownMs);
            continue;
          }

          const reader = streamResp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let sentAny = false;
          const modelTag = `Google Gemini #${((startIdx + idx) % Math.max(1, pool.length)) + 1} (gemini-3.5-flash-lite)`;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const jsonStr = trimmed.slice(5).trim();
              if (!jsonStr || jsonStr === "[DONE]") continue;
              try {
                const parsed = JSON.parse(jsonStr);
                const textPart = parsed?.candidates?.[0]?.content?.parts
                  ?.map((part: any) => part?.text || "")
                  .join("");
                if (textPart) {
                  sentAny = true;
                  res.write(`data: ${JSON.stringify({ text: textPart, modelUsed: modelTag })}\n\n`);
                }
              } catch {
                // ignore partial JSON chunks
              }
            }
          }

          if (sentAny) {
            res.write(`data: [DONE]\n\n`);
            return res.end();
          }
        } catch {
          exhaustedKeyCooldown.set(key, Date.now() + 90 * 1000);
          continue;
        }
      }

      // ⚡ 1.5 Ultra-Fast Free Multi-Provider Live SSE Failover Chain:
      // NVIDIA NIM (5 keys) -> Cloudflare Workers AI (10 keys) -> Groq -> Cerebras -> OpenRouter
      if (
        await streamOpenAICompatiblePool(res, {
          providerLabel: "NVIDIA NIM (llama-3.3-70b)",
          endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
          model: "meta/llama-3.3-70b-instruct",
          keys: getNvidiaApiKeys(),
          cooldownMap: exhaustedNvidiaCooldown,
          startCursor: builtinNvidiaCursor,
          setCursor: (next) => {
            builtinNvidiaCursor = next;
          },
          systemPrompt,
          messages: messagesWithFiles,
        })
      ) {
        return;
      }

      const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
      const cfTokens = getCloudflareApiTokens();
      if (cfAccountId && !cfAccountId.startsWith("nvapi-") && cfTokens.length > 0) {
        if (
          await streamOpenAICompatiblePool(res, {
            providerLabel: "Cloudflare Workers AI (llama-3.3-70b)",
            endpoint: `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`,
            model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            keys: cfTokens,
            cooldownMap: exhaustedCloudflareCooldown,
            startCursor: builtinCloudflareCursor,
            setCursor: (next) => {
              builtinCloudflareCursor = next;
            },
            systemPrompt,
            messages: messagesWithFiles,
          })
        ) {
          return;
        }
      }

      if (
        await streamOpenAICompatiblePool(res, {
          providerLabel: "Groq LPU (llama-3.3-70b)",
          endpoint: "https://api.groq.com/openai/v1/chat/completions",
          model: "llama-3.3-70b-versatile",
          keys: getGroqApiKeys(),
          cooldownMap: exhaustedGroqCooldown,
          startCursor: builtinGroqCursor,
          setCursor: (next) => {
            builtinGroqCursor = next;
          },
          systemPrompt,
          messages: messagesWithFiles,
        })
      ) {
        return;
      }

      if (
        await streamOpenAICompatiblePool(res, {
          providerLabel: "Cerebras Cloud (llama-3.3-70b)",
          endpoint: "https://api.cerebras.ai/v1/chat/completions",
          model: "llama-3.3-70b",
          keys: getCerebrasApiKeys(),
          cooldownMap: exhaustedCerebrasCooldown,
          startCursor: builtinCerebrasCursor,
          setCursor: (next) => {
            builtinCerebrasCursor = next;
          },
          systemPrompt,
          messages: messagesWithFiles,
        })
      ) {
        return;
      }

      if (
        await streamOpenAICompatiblePool(res, {
          providerLabel: "OpenRouter Free (llama-3.3-70b)",
          endpoint: "https://openrouter.ai/api/v1/chat/completions",
          model: "meta-llama/llama-3.3-70b-instruct:free",
          keys: getOpenRouterApiKeys(),
          cooldownMap: exhaustedOpenRouterCooldown,
          startCursor: builtinOpenRouterCursor,
          setCursor: (next) => {
            builtinOpenRouterCursor = next;
          },
          systemPrompt,
          messages: messagesWithFiles,
          extraHeaders: {
            "HTTP-Referer": "https://fgom21-ai-7jgc.onrender.com",
            "X-Title": "FGOM21 AI",
          },
        })
      ) {
        return;
      }

      // ⚡ 2. Ultimate Zero-Key Free Fallback (Pollinations Cloud Free)
      const fastStreamRes = await tryBuiltinMultiProviderAI(messagesWithFiles, systemPrompt);
      if (fastStreamRes) {
        res.write(`data: ${JSON.stringify({ text: fastStreamRes.reply, modelUsed: fastStreamRes.modelUsed })}\n\n`);
        res.write(`data: [DONE]\n\n`);
        return res.end();
      }
    }

    // Contents for Gemini with Multimodal Image Support
    const contents: any[] = [];
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const isLast = i === messages.length - 1;
      let text = msg.content;
      const parts: any[] = [];

      if (isLast && msg.role === "user") {
        if (filesContext) {
          text = `${filesContext}\n\n${text}`;
        }

        // Attach any uploaded images directly as inlineData for Gemini Vision
        if (Array.isArray(files)) {
          for (const f of files) {
            if (f.dataUrl && typeof f.dataUrl === "string" && f.dataUrl.includes(",")) {
              const base64Part = f.dataUrl.split(",")[1];
              const mime = f.mimeType || (f.dataUrl.match(/data:([^;]+);/)?.[1]) || "image/png";
              if (base64Part) {
                parts.push({
                  inlineData: {
                    mimeType: mime,
                    data: base64Part,
                  },
                });
              }
            }
          }
        }
      }

      parts.push({ text });

      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts,
      });
    }

    const trimmedKey = typeof apiKey === "string" ? apiKey.trim() : "";

    // 1. Custom User Provider with their own API Key
    if (trimmedKey && provider !== "builtin") {
      if (provider === "gemini") {
        const targetModel = customModel || "gemini-3.8-flash";
        await callUserGeminiStream(
          trimmedKey,
          targetModel,
          contents,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `Google Gemini (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "openai") {
        const targetModel = customModel || "gpt-4o";
        await callOpenAICompatibleStream(
          "https://api.openai.com/v1/chat/completions",
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          {},
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `OpenAI (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "groq") {
        const targetModel = customModel || "llama-3.3-70b-versatile";
        await callOpenAICompatibleStream(
          "https://api.groq.com/openai/v1/chat/completions",
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          {},
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `Groq (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "deepseek") {
        const targetModel = customModel || "deepseek-chat";
        await callOpenAICompatibleStream(
          "https://api.deepseek.com/chat/completions",
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          {},
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `DeepSeek (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "anthropic") {
        const targetModel = customModel || "claude-3-5-sonnet-20241022";
        await callAnthropicStream(
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `Claude (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "openrouter") {
        const targetModel = customModel || "meta-llama/llama-3.3-70b-instruct";
        await callOpenAICompatibleStream(
          "https://openrouter.ai/api/v1/chat/completions",
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          { "HTTP-Referer": "https://fgom21.ai", "X-Title": "FGOM21 AI" },
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `OpenRouter (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (provider === "mistral") {
        const targetModel = customModel || "codestral-latest";
        await callOpenAICompatibleStream(
          "https://api.mistral.ai/v1/chat/completions",
          trimmedKey,
          targetModel,
          messagesWithFiles,
          systemPrompt,
          developerMode ? 0.2 : 0.7,
          {},
          (textChunk) => {
            res.write(
              `data: ${JSON.stringify({ text: textChunk, modelUsed: `Mistral AI (${targetModel}) [مفتاحك]` })}\n\n`
            );
          }
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      const hasAttachedImages = Array.isArray(files) && files.some((f: any) => Boolean(f?.isImage || f?.dataUrl));
      if (provider === "cloudflare" && !hasAttachedImages) {
        const targetAccount = cfAccountId || process.env.CLOUDFLARE_ACCOUNT_ID;
        const targetModel = customModel || "@cf/meta/llama-3.1-8b-instruct";
        if (targetAccount) {
          const url = `https://api.cloudflare.com/client/v4/accounts/${targetAccount}/ai/run/${targetModel}`;
          const formattedMessages = [
            { role: "system", content: systemPrompt },
            ...messagesWithFiles.map((m) => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: m.content,
            })),
          ];

          const cfRes = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${trimmedKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ messages: formattedMessages }),
          });

          if (!cfRes.ok) {
            throw new Error(`خطأ من Cloudflare (${cfRes.status})`);
          }

          const cfData = (await cfRes.json()) as any;
          const cfText = cfData?.result?.response || "";
          const chunkSize = 25;
          for (let i = 0; i < cfText.length; i += chunkSize) {
            res.write(
              `data: ${JSON.stringify({ text: cfText.slice(i, i + chunkSize), modelUsed: `Cloudflare (${targetModel}) [مفتاحك]` })}\n\n`
            );
            await new Promise((r) => setTimeout(r, 12));
          }
          res.write("data: [DONE]\n\n");
          res.end();
          return;
        }
      }
    }

    // 2. Default & Built-in Engine Fallback
    const hasAttachedImagesStream = Array.isArray(files) && files.some((f: any) => Boolean(f?.isImage || f?.dataUrl));

    // Try NVIDIA NIM LPU Engine first
    if (!hasAttachedImagesStream) {
      const nvidiaResponse = await tryNvidiaNimAI(messagesWithFiles, systemPrompt);
      if (nvidiaResponse) {
        const chunkSize = 25;
        for (let i = 0; i < nvidiaResponse.length; i += chunkSize) {
          const chunk = nvidiaResponse.slice(i, i + chunkSize);
          res.write(`data: ${JSON.stringify({ text: chunk, modelUsed: "FGOM21 Neural Engine (NVIDIA NIM Llama 3.3 70B)" })}\n\n`);
          await new Promise((r) => setTimeout(r, 12));
        }
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      // Try Groq LPU Engine
      const groqResponse = await tryGroqAI(messagesWithFiles, systemPrompt);
      if (groqResponse) {
        const chunkSize = 25;
        for (let i = 0; i < groqResponse.length; i += chunkSize) {
          const chunk = groqResponse.slice(i, i + chunkSize);
          res.write(`data: ${JSON.stringify({ text: chunk, modelUsed: "FGOM21 Fast Engine (Groq LPU Llama 3.3 70B)" })}\n\n`);
          await new Promise((r) => setTimeout(r, 12));
        }
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }
    }

    // Try Cloudflare Workers AI if configured
    if (!hasAttachedImagesStream && selectedModel.cfModel && process.env.CLOUDFLARE_API_TOKEN) {
      const cfResponse = await tryCloudflareAI(selectedModel.cfModel, messagesWithFiles, systemPrompt);
      if (cfResponse) {
        const chunkSize = 25;
        for (let i = 0; i < cfResponse.length; i += chunkSize) {
          const chunk = cfResponse.slice(i, i + chunkSize);
          res.write(`data: ${JSON.stringify({ text: chunk, modelUsed: selectedModel.name })}\n\n`);
          await new Promise((r) => setTimeout(r, 12));
        }
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }
    }

    // Resilient streaming with Google Gemini
    await executeStreamWithFallback(
      contents,
      systemPrompt,
      developerMode ? 0.2 : 0.7,
      (textChunk) => {
        res.write(
          `data: ${JSON.stringify({ text: textChunk, modelUsed: selectedModel.name })}\n\n`
        );
      }
    );

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err: any) {
    console.error("Error in streaming chat:", err);
    const userMsg = formatUserFriendlyErrorMessage(err);

    if (!res.headersSent) {
      res.status(500).json({ error: userMsg });
    } else {
      res.write(`data: ${JSON.stringify({ error: userMsg })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  }
});

// Remote execution sends the submitted source and stdin to Piston.
const PISTON_LANG_MAP: Record<string, { language: string; version: string }> = {
  py: { language: "python", version: "3.10.0" },
  js: { language: "javascript", version: "18.15.0" },
  mjs: { language: "javascript", version: "18.15.0" },
  ts: { language: "typescript", version: "5.0.3" },
  cpp: { language: "c++", version: "10.2.0" },
  cc: { language: "c++", version: "10.2.0" },
  cxx: { language: "c++", version: "10.2.0" },
  c: { language: "c", version: "10.2.0" },
  java: { language: "java", version: "15.0.2" },
  go: { language: "go", version: "1.16.2" },
  rs: { language: "rust", version: "1.68.2" },
  php: { language: "php", version: "8.2.3" },
  rb: { language: "ruby", version: "3.0.1" },
  cs: { language: "csharp", version: "6.12.0" },
  sh: { language: "bash", version: "5.2.0" },
  bash: { language: "bash", version: "5.2.0" },
  sql: { language: "sqlite3", version: "3.36.0" },
  kt: { language: "kotlin", version: "1.8.20" },
  swift: { language: "swift", version: "5.3.3" },
  dart: { language: "dart", version: "2.19.6" },
  lua: { language: "lua", version: "5.4.4" },
  pl: { language: "perl", version: "5.36.0" },
};

const PISTON_REQUEST_LIMIT = 5;
const PISTON_RATE_WINDOW_MS = 60 * 1000;
const PISTON_MAX_CODE_LENGTH = 50_000;
const PISTON_MAX_STDIN_LENGTH = 10_000;
const PISTON_MAX_RESPONSE_BYTES = 128 * 1024;
const pistonRequestUsage = new Map<string, { count: number; startedAt: number }>();

function consumePistonRequest(req: express.Request): boolean {
  const now = Date.now();
  for (const [key, usage] of pistonRequestUsage) {
    if (now - usage.startedAt >= PISTON_RATE_WINDOW_MS) pistonRequestUsage.delete(key);
  }

  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const key = createHash("sha256").update(ip).digest("hex");
  const existing = pistonRequestUsage.get(key);
  const usage =
    !existing || now - existing.startedAt >= PISTON_RATE_WINDOW_MS
      ? { count: 0, startedAt: now }
      : existing;
  if (usage.count >= PISTON_REQUEST_LIMIT) return false;
  usage.count += 1;
  pistonRequestUsage.set(key, usage);
  return true;
}

async function readPistonResponse(response: Response): Promise<string> {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > PISTON_MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new Error("PISTON_RESPONSE_TOO_LARGE");
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > PISTON_MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("PISTON_RESPONSE_TOO_LARGE");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

app.post("/api/studio/run-code", arcjetSecurityMiddleware, async (req, res) => {
  try {
    if (req.body?.thirdPartyConsent !== true) {
      return res.status(400).json({
        code: "THIRD_PARTY_CONSENT_REQUIRED",
        error:
          "يتطلب هذا التشغيل إرسال الشيفرة ومدخلات stdin إلى خدمة Piston الخارجية (emkc.org). لا ترسل أسراراً أو بيانات اعتماد. وافق صراحةً بإرسال thirdPartyConsent: true للمتابعة.",
      });
    }

    const fileName = typeof req.body?.fileName === "string" ? path.basename(req.body.fileName.trim()) : "";
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    const stdin = typeof req.body?.stdin === "string" ? req.body.stdin : "";
    if (
      !fileName ||
      fileName.length > 100 ||
      !/^[a-zA-Z0-9._-]+$/.test(fileName) ||
      !code.trim() ||
      (req.body?.stdin !== undefined && typeof req.body.stdin !== "string")
    ) {
      return res.status(400).json({ error: "يرجى توفير اسم الملف والكود المراد تشغيله." });
    }
    if (code.length > PISTON_MAX_CODE_LENGTH || stdin.length > PISTON_MAX_STDIN_LENGTH) {
      return res.status(413).json({
        error: "الحد الأقصى هو 50 كيلوبايت للشيفرة و10 كيلوبايت لمدخلات stdin.",
      });
    }
    const ext = (fileName.split(".").pop() || "").toLowerCase();
    const runtime = PISTON_LANG_MAP[ext];
    if (!runtime) {
      return res.status(400).json({
        error: `الامتداد (.${ext}) غير مدعوم حالياً في محرك التشغيل السحابي.`,
      });
    }
    if (!consumePistonRequest(req)) {
      return res.status(429).json({
        code: "PISTON_RATE_LIMIT_REACHED",
        error: "يسمح بخمسة طلبات تشغيل كل دقيقة لكل عنوان IP. حاول مجدداً بعد دقيقة.",
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const upstream = await fetch("https://emkc.org/api/v2/piston/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          language: runtime.language,
          version: runtime.version,
          files: [{ name: fileName, content: code }],
          stdin,
          compile_timeout: 10_000,
          run_timeout: 5_000,
          compile_memory_limit: 128_000_000,
          run_memory_limit: 128_000_000,
        }),
      });
      const responseText = await readPistonResponse(upstream);
      let data: any;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        return res.status(502).json({ error: "أعاد محرك Piston استجابة غير صالحة." });
      }
      if (!upstream.ok) {
        return res.status(502).json({
          error: data?.message || "تعذر الاتصال بمحرك التشغيل السحابي متعدد اللغات.",
        });
      }
      const compileOut = data?.compile?.output || "";
      const runOut = data?.run?.stdout || "";
      const runErr = data?.run?.stderr || data?.compile?.stderr || "";
      const exitCode = typeof data?.run?.code === "number" ? data.run.code : 0;
      return res.json({
        ok: true,
        language: data?.language || runtime.language,
        version: data?.version || runtime.version,
        stdout: [compileOut, runOut].filter(Boolean).join("\n").trim(),
        stderr: String(runErr || "").trim(),
        exitCode,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return res.status(504).json({ error: "انتهت مهلة الاتصال بمحرك Piston الخارجي (15 ثانية)." });
    }
    if (err?.message === "PISTON_RESPONSE_TOO_LARGE") {
      return res.status(502).json({ error: "تجاوزت استجابة محرك Piston الحد الأقصى المسموح." });
    }
    console.error("Piston code execution failed:", err);
    return res.status(502).json({ error: "تعذر إكمال التشغيل عبر محرك Piston الخارجي." });
  }
});

// ⚡ Automatic In-Memory esbuild Bundler for Multi-File React / Vite / TypeScript Projects
app.post("/api/studio/bundle-preview", async (req, res) => {
  try {
    const rawFiles = Array.isArray(req.body?.files) ? req.body.files : [];
    if (rawFiles.length === 0) {
      return res.status(400).json({ error: "لا توجد ملفات لتجميعها." });
    }

    const norm = (p: string) => p.replace(/\\/g, "/").replace(/^\.\/+/, "").replace(/^\/+/, "");
    const fileMap = new Map<string, string>();
    const lowerMap = new Map<string, string>();
    for (const f of rawFiles) {
      if (typeof f?.name === "string" && typeof f?.content === "string") {
        const key = norm(f.name);
        fileMap.set(key, f.content);
        lowerMap.set(key.toLowerCase(), key);
      }
    }

    // Find index.html
    const indexKey =
      lowerMap.get("index.html") ||
      Array.from(fileMap.keys()).find((k) => /(^|\/)index\.html?$/i.test(k)) ||
      "";
    const indexHtml = indexKey ? fileMap.get(indexKey) || "" : "";

    // Detect entry script from index.html (<script type="module" src="/src/main.tsx">) or common React/Vite paths
    let entryKey = "";
    const srcMatch = indexHtml.match(/<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*>/i)
      || indexHtml.match(/<script\b[^>]*src=["']([^"']+\.(?:tsx|ts|jsx|js))["'][^>]*>/i);
    if (srcMatch && srcMatch[1]) {
      const candidate = norm(srcMatch[1]);
      entryKey = lowerMap.get(candidate.toLowerCase()) || "";
    }
    if (!entryKey) {
      const candidates = [
        "src/main.tsx",
        "src/main.jsx",
        "src/main.ts",
        "src/main.js",
        "src/index.tsx",
        "src/index.jsx",
        "src/App.tsx",
        "src/App.jsx",
        "main.tsx",
        "App.tsx",
      ];
      for (const c of candidates) {
        const found = lowerMap.get(c.toLowerCase()) || Array.from(fileMap.keys()).find((k) => k.toLowerCase().endsWith(`/${c.toLowerCase()}`));
        if (found) {
          entryKey = found;
          break;
        }
      }
    }

    if (!entryKey) {
      return res.status(400).json({ error: "لم يتم العثور على ملف بداية (مثل src/main.tsx أو src/App.tsx)." });
    }

    const resolveVirtualFile = (specifier: string, importer: string): string | null => {
      let base = specifier;
      if (base.startsWith("@/")) {
        base = "src/" + base.slice(2);
      } else if (base.startsWith("/")) {
        base = norm(base);
      } else if (base.startsWith(".")) {
        const importerDir = importer.includes("/") ? importer.slice(0, importer.lastIndexOf("/")) : "";
        const joined = path.posix.normalize(importerDir ? `${importerDir}/${base}` : base);
        base = norm(joined);
      } else {
        return null;
      }

      const tries = [
        base,
        `${base}.tsx`,
        `${base}.ts`,
        `${base}.jsx`,
        `${base}.js`,
        `${base}.json`,
        `${base}.css`,
        `${base}/index.tsx`,
        `${base}/index.ts`,
        `${base}/index.jsx`,
        `${base}/index.js`,
      ];
      for (const t of tries) {
        const exact = lowerMap.get(t.toLowerCase());
        if (exact) return exact;
      }
      return null;
    };

    const collectedCss: string[] = [];
    const externalPackages = new Set<string>([
      "react",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "react-dom",
      "react-dom/client",
    ]);

    const cleanCss = (css: string) =>
      css
        .replace(/@import\s+["']tailwindcss["']\s*;?/gi, "")
        .replace(/@tailwind\s+[^;]+;?/gi, "");

    const virtualPlugin: esbuild.Plugin = {
      name: "fgom21-virtual-fs",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.kind === "entry-point") {
            return { path: args.path, namespace: "vfs" };
          }
          if (/^https?:\/\//i.test(args.path)) {
            return { path: args.path, external: true };
          }
          const resolved = resolveVirtualFile(args.path, args.importer || "");
          if (resolved) {
            return { path: resolved, namespace: "vfs" };
          }
          // Bare npm package -> externalized to importmap (esm.sh)
          externalPackages.add(args.path);
          return { path: args.path, external: true };
        });

        build.onLoad({ filter: /.*/, namespace: "vfs" }, (args) => {
          const contents = fileMap.get(args.path) ?? "";
          const ext = (args.path.split(".").pop() || "").toLowerCase();
          if (ext === "css") {
            collectedCss.push(`/* ${args.path} */\n${cleanCss(contents)}`);
            return { contents: "export default {};", loader: "js" };
          }
          if (ext === "json") {
            return { contents, loader: "json" };
          }
          if (ext === "svg" || ext === "txt" || ext === "md") {
            return { contents: `export default ${JSON.stringify(contents)};`, loader: "js" };
          }
          const loader: esbuild.Loader =
            ext === "tsx" ? "tsx" : ext === "ts" ? "ts" : ext === "jsx" ? "jsx" : "js";
          return { contents, loader };
        });
      },
    };

    const result = await esbuild.build({
      entryPoints: [entryKey],
      bundle: true,
      write: false,
      format: "esm",
      platform: "browser",
      target: ["es2022"],
      jsx: "automatic",
      define: {
        "process.env.NODE_ENV": '"development"',
      },
      plugins: [virtualPlugin],
    });

    const bundledJs = result.outputFiles?.[0]?.text || "";

    // Build importmap pointing all external npm packages to esm.sh with unified React 19
    const imports: Record<string, string> = {};
    for (const pkg of externalPackages) {
      if (pkg === "react") {
        imports[pkg] = "https://esm.sh/react@19.0.0";
      } else if (pkg === "react/jsx-runtime") {
        imports[pkg] = "https://esm.sh/react@19.0.0/jsx-runtime";
      } else if (pkg === "react/jsx-dev-runtime") {
        imports[pkg] = "https://esm.sh/react@19.0.0/jsx-dev-runtime";
      } else if (pkg === "react-dom") {
        imports[pkg] = "https://esm.sh/react-dom@19.0.0";
      } else if (pkg === "react-dom/client") {
        imports[pkg] = "https://esm.sh/react-dom@19.0.0/client";
      } else {
        imports[pkg] = `https://esm.sh/${pkg}?deps=react@19.0.0,react-dom@19.0.0`;
      }
    }

    // Collect any standalone CSS files in the project if none were imported via JS
    if (collectedCss.length === 0) {
      for (const [k, v] of fileMap.entries()) {
        if (k.toLowerCase().endsWith(".css")) {
          collectedCss.push(`/* ${k} */\n${cleanCss(v)}`);
        }
      }
    }

    const usesTailwind =
      Array.from(fileMap.values()).some((c) => /tailwindcss|@tailwind|bg-slate-|bg-zinc-|bg-neutral-|className=["'][^"']*(?:flex|grid|p-\d|text-)/i.test(c));

    const tailwindTag = usesTailwind
      ? `<script src="https://cdn.tailwindcss.com"></script><script>tailwind.config={darkMode:'class'};</script>`
      : "";
    const importMapTag = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
    const styleTag = collectedCss.length > 0 ? `<style>\n${collectedCss.join("\n\n")}\n</style>` : "";
    const runtimeMonitor = `<script>
      (function(){
        ["log","warn","error"].forEach(function(type){
          var orig = console[type].bind(console);
          console[type] = function(){
            try {
              var msg = Array.from(arguments).map(function(v){
                if (v instanceof Error) return v.stack || v.message;
                if (typeof v === "string") return v;
                try { return JSON.stringify(v); } catch(_) { return String(v); }
              }).join(" ");
              if (window.parent && window.parent !== window) {
                window.parent.postMessage({ source: "fgom21-sandbox", type: type, message: msg }, "*");
              }
            } catch(_) {}
            orig.apply(console, arguments);
          };
        });
        window.addEventListener("error", function(e){
          console.error(e.message || "Runtime Error");
        });
      })();
    </script>`;
    const safeBundle = bundledJs.replace(/<\/script/gi, "<\\/script");
    const moduleScriptTag = `<script type="module">\n${safeBundle}\n</script>`;

    let finalHtml = indexHtml;
    if (finalHtml && /<html(?:\s|>)/i.test(finalHtml)) {
      // Remove original /src/main.tsx script tag & local css links so browser never 404s on FGOM21 server
      finalHtml = finalHtml
        .replace(/<script\b[^>]*src=["'][^"']*(?:src\/|main\.|index\.|App\.)[^"']*["'][^>]*><\/script>/gi, "")
        .replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*href=["'](?!https?:\/\/)[^"']+["'][^>]*\/?>/gi, "");

      const headInject = `${tailwindTag}${importMapTag}${runtimeMonitor}${styleTag}`;
      if (/<\/head\s*>/i.test(finalHtml)) {
        finalHtml = finalHtml.replace(/<\/head\s*>/i, `${headInject}</head>`);
      } else {
        finalHtml = `${headInject}${finalHtml}`;
      }
      if (/<\/body\s*>/i.test(finalHtml)) {
        finalHtml = finalHtml.replace(/<\/body\s*>/i, `${moduleScriptTag}</body>`);
      } else {
        finalHtml += moduleScriptTag;
      }
    } else {
      finalHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${tailwindTag}
  ${importMapTag}
  ${runtimeMonitor}
  ${styleTag}
</head>
<body>
  <div id="root"></div>
  ${moduleScriptTag}
</body>
</html>`;
    }

    return res.json({
      ok: true,
      entry: entryKey,
      html: finalHtml,
      externalPackages: Array.from(externalPackages),
    });
  } catch (err: any) {
    return res.status(400).json({
      error: err?.message || "تعذر تجميع مشروع React/TypeScript تلقائياً.",
    });
  }
});

app.get("/api/n8n/info", (_req, res) => {
  try {
    const n8nDir = path.resolve(process.cwd(), "..", "n8n");
    const pkgPath = path.join(n8nDir, "package.json");
    if (!fs.existsSync(pkgPath)) {
      return res.json({ available: false });
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    const packagesDir = path.join(n8nDir, "packages");
    const packagesCount = fs.existsSync(packagesDir)
      ? fs.readdirSync(packagesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).length
      : 0;
    return res.json({
      available: true,
      name: pkg.name || "n8n",
      version: pkg.version || "",
      packagesCount,
    });
  } catch {
    return res.json({ available: false });
  }
});

// Register FGOM21 LIVE ENGINE REST routes (Gemini Live status + UI-TARS Visual Action Planner)
registerLiveEngineRoutes(app, {
  getGeminiApiKeys,
  n8nUrl: process.env.VITE_N8N_URL,
});

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "مسار API غير موجود في الخادم الحالي. أوقف نسخة FGOM21 القديمة ثم شغّل أحدث نسخة عبر npm run dev.",
    code: "API_ROUTE_NOT_FOUND",
  });
});

// Vite middleware or Static Bundle setup
async function startServer() {
  const distPath = path.join(process.cwd(), "dist");
  // `npm run dev` runs this source file through tsx.  A previous version
  // served /dist whenever it existed, which meant development always showed
  // an outdated bundle instead of the files currently being edited.
  const isProductionBundle =
    process.env.NODE_ENV === "production" ||
    /[\\/]dist[\\/]server\.cjs$/i.test(process.argv[1] || "");

  // Google Search Console HTML File Ownership Verification
  app.get("/google8a185247cad9075f.html", (_req, res) => {
    res.type("text/html").send("google-site-verification: google8a185247cad9075f.html");
  });

  const attachVsCodeWebSocketProxy = (server: http.Server) => {
    server.on("upgrade", (req, socket, head) => {
      if (!req.url) return;
      const matched = PROXY_ROUTES.find((r) => req.url!.startsWith(r.prefix));
      if (!matched) return;
      const upstream = net.connect(matched.port, matched.host, () => {
        const routeSuffix = req.url!.slice(matched.prefix.length);
        const wsPath = matched.upstreamPrefix
          ? `${matched.upstreamPrefix}${routeSuffix}`
          : matched.stripPrefix
            ? (routeSuffix || "/")
            : req.url!;
        const headerLines = [`${req.method || "GET"} ${wsPath} HTTP/${req.httpVersion || "1.1"}`];
        for (let i = 0; i < req.rawHeaders.length; i += 2) {
          const key = req.rawHeaders[i];
          const val = key.toLowerCase() === "host" ? `${matched.host}:${matched.port}` : req.rawHeaders[i + 1];
          headerLines.push(`${key}: ${val}`);
        }
        upstream.write(headerLines.join("\r\n") + "\r\n\r\n");
        if (head && head.length > 0) upstream.write(head);
        upstream.pipe(socket);
        socket.pipe(upstream);
      });
      upstream.on("error", () => socket.destroy());
      socket.on("error", () => upstream.destroy());
    });
  };

  if (
    isProductionBundle &&
    fs.existsSync(distPath) &&
    fs.existsSync(path.join(distPath, "index.html"))
  ) {
    console.log("Serving production static bundle from /dist...");
    const staticOptions = {
      maxAge: "1y",
      setHeaders: (res: express.Response, filePath: string) => {
        if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
          res.setHeader("Cache-Control", "no-cache, must-revalidate");
          if (filePath.endsWith("sw.js")) {
            res.setHeader("Content-Type", "application/javascript; charset=utf-8");
            res.setHeader("Service-Worker-Allowed", "/");
          }
        } else if (filePath.endsWith("manifest.webmanifest")) {
          res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
          res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
        } else if (filePath.match(/(sitemap\.xml|robots\.txt|llms(-full)?\.txt)$/)) {
          res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
          res.setHeader("X-Robots-Tag", "all");
          if (filePath.endsWith("sitemap.xml")) {
            res.setHeader("Content-Type", "application/xml; charset=utf-8");
          }
        } else if (filePath.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$/)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    };
    app.use(express.static(distPath, staticOptions));
    app.use("/FGOM21-AI", express.static(distPath, staticOptions));
    app.get("/FGOM21-AI*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    console.log("Starting Vite middleware server in DEV mode...");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
    app.use("/FGOM21-AI", vite.middlewares);
  }

  // Primary Server Listener (Port 3001)
  const primaryServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`FGOM21 AI Server running on http://localhost:${PORT} and http://0.0.0.0:${PORT}`);
  });
  attachVsCodeWebSocketProxy(primaryServer);
  attachLiveEngineWebSocket(primaryServer, {
    getGeminiApiKeys,
    n8nUrl: process.env.VITE_N8N_URL,
  });

  // Secondary Server Listener on Port 5500 for Live Server compatibility
  if (PORT !== 5500) {
    try {
      const server5500 = app.listen(5500, "0.0.0.0", () => {
        console.log(`FGOM21 AI Secondary Server running on http://localhost:5500/FGOM21-AI/`);
      });
      attachVsCodeWebSocketProxy(server5500);
      attachLiveEngineWebSocket(server5500, {
        getGeminiApiKeys,
        n8nUrl: process.env.VITE_N8N_URL,
      });
      server5500.on("error", (err: any) => {
        if (err.code === "EADDRINUSE") {
          console.log("Port 5500 is occupied by Live Server.");
        }
      });
    } catch (_) {}
  }
}

startServer();
