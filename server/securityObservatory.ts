import tls from "node:tls";
import dns from "node:dns/promises";

export interface ObservatoryCheck {
  id: string;
  engine: "mdn-observatory" | "sslyze-tls" | "web-check";
  title: string;
  header: string;
  status: "pass" | "warn" | "fail";
  scoreDelta: number;
  value: string;
  description: string;
  recommendation: string;
}

export interface TlsInspectionReport {
  supported: boolean;
  protocol: string;
  cipherName: string;
  cipherVersion: string;
  authorized: boolean;
  authorizationError: string;
  subjectCN: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number | null;
  sans: string[];
  fingerprint256: string;
  grade: string;
}

export interface DnsSecurityReport {
  ipv4: string[];
  ipv6: string[];
  ns: string[];
  mx: string[];
  caa: string[];
  hasSpf: boolean;
  spfRecord: string;
  hasDmarc: boolean;
  dmarcRecord: string;
}

export interface WebCheckStandardsReport {
  securityTxt: { exists: boolean; url: string; preview: string };
  robotsTxt: { exists: boolean; url: string; preview: string };
  sitemapXml: { exists: boolean; url: string };
  redirectChain: Array<{ url: string; status: number }>;
  technologies: string[];
  responseHeaders: Record<string, string>;
}

export interface SiteProfileMetadata {
  title: string;
  description: string;
  favicon: string;
  previewImage: string;
  lang: string;
  canonical: string;
  contentType: string;
  pageSizeKb: number;
  serverName: string;
  themeColor: string;
}

export interface UnifiedObservatoryResult {
  url: string;
  host: string;
  statusCode: number;
  elapsedMs: number;
  score: number;
  grade: string;
  passedCount: number;
  warnCount: number;
  failedCount: number;
  authorizedPassiveOnly: boolean;
  siteProfile: SiteProfileMetadata;
  enginesUsed: string[];
  checks: ObservatoryCheck[];
  tls: TlsInspectionReport;
  dns: DnsSecurityReport;
  webCheck: WebCheckStandardsReport;
  fixSnippet: string;
  scannedAt: string;
}

export function isBlockedHostForSsrf(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.startsWith("fe80:") ||
    h.startsWith("fc") ||
    h.startsWith("fd")
  ) {
    return true;
  }
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
};

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...BROWSER_HEADERS,
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function traceRedirects(
  startUrl: string,
  maxHops = 6
): Promise<{ chain: Array<{ url: string; status: number }>; finalResponse: Response }> {
  const chain: Array<{ url: string; status: number }> = [];
  let currentUrl = startUrl;

  for (let i = 0; i < maxHops; i++) {
    const res = await fetchWithTimeout(currentUrl, { method: "GET", redirect: "manual" }, 10000);
    chain.push({ url: currentUrl, status: res.status });

    const location = res.headers.get("location");
    if (location && res.status >= 300 && res.status < 400) {
      const nextUrl = new URL(location, currentUrl).toString();
      const nextParsed = new URL(nextUrl);
      if (isBlockedHostForSsrf(nextParsed.hostname)) {
        throw new Error("تم حظر إعادة التوجيه إلى عنوان داخلي غير مصرح به (SSRF Protection).");
      }
      currentUrl = nextUrl;
      continue;
    }

    return { chain, finalResponse: res };
  }

  const finalResponse = await fetchWithTimeout(currentUrl, { method: "GET", redirect: "follow" }, 10000);
  chain.push({ url: finalResponse.url || currentUrl, status: finalResponse.status });
  return { chain, finalResponse };
}

function inspectTlsDeep(hostname: string, port = 443): Promise<TlsInspectionReport> {
  return new Promise((resolve) => {
    const empty: TlsInspectionReport = {
      supported: false,
      protocol: "غير متاح",
      cipherName: "غير متاح",
      cipherVersion: "",
      authorized: false,
      authorizationError: "",
      subjectCN: "",
      issuer: "",
      validFrom: "",
      validTo: "",
      daysRemaining: null,
      sans: [],
      fingerprint256: "",
      grade: "F",
    };

    const socket = tls.connect(
      {
        host: hostname,
        port,
        servername: hostname,
        rejectUnauthorized: false,
        timeout: 6000,
      },
      () => {
        try {
          const protocol = socket.getProtocol() || "Unknown";
          const cipher = socket.getCipher();
          const cert = socket.getPeerCertificate(false);
          const authorized = socket.authorized;
          const authErr = socket.authorizationError ? String(socket.authorizationError) : "";

          const validFrom = cert?.valid_from || "";
          const validTo = cert?.valid_to || "";
          let daysRemaining: number | null = null;
          if (validTo) {
            const expiryMs = Date.parse(validTo);
            if (!Number.isNaN(expiryMs)) {
              daysRemaining = Math.floor((expiryMs - Date.now()) / (1000 * 60 * 60 * 24));
            }
          }

          const rawSan = typeof cert?.subjectaltname === "string" ? cert.subjectaltname : "";
          const sans = rawSan
            ? rawSan
                .split(",")
                .map((s) => s.trim().replace(/^DNS:/i, ""))
                .filter(Boolean)
                .slice(0, 12)
            : [];

          const issuerObj = cert?.issuer || {};
          const issuer = [issuerObj.O, issuerObj.CN].filter(Boolean).join(" — ") || "غير معروف";
          const subjectCN = cert?.subject?.CN || hostname;

          let grade = "A";
          if (!authorized || (daysRemaining !== null && daysRemaining <= 0)) {
            grade = "F";
          } else if (protocol === "TLSv1.3" && (daysRemaining === null || daysRemaining > 14)) {
            grade = "A+";
          } else if (protocol === "TLSv1.2") {
            grade = "A";
          } else {
            grade = "C";
          }

          socket.end();
          resolve({
            supported: true,
            protocol,
            cipherName: cipher?.name || "غير معروف",
            cipherVersion: cipher?.version || "",
            authorized,
            authorizationError: authErr,
            subjectCN: Array.isArray(subjectCN) ? subjectCN.join(", ") : String(subjectCN || hostname),
            issuer,
            validFrom,
            validTo,
            daysRemaining,
            sans,
            fingerprint256: cert?.fingerprint256 || "",
            grade,
          });
        } catch {
          socket.destroy();
          resolve(empty);
        }
      }
    );

    socket.setTimeout(6000, () => {
      socket.destroy();
      resolve(empty);
    });

    socket.on("error", () => {
      socket.destroy();
      resolve(empty);
    });
  });
}

async function inspectDnsSecurity(hostname: string): Promise<DnsSecurityReport> {
  const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };

  const apexHost = hostname.replace(/^www\./i, "");

  const [ipv4, ipv6, ns, mxRaw, caaRaw, txtRoot, txtDmarc] = await Promise.all([
    safe(() => dns.resolve4(hostname), [] as string[]),
    safe(() => dns.resolve6(hostname), [] as string[]),
    safe(() => dns.resolveNs(apexHost), [] as string[]),
    safe(() => dns.resolveMx(apexHost), [] as Array<{ exchange: string; priority: number }>),
    safe(() => dns.resolveCaa(apexHost), [] as Array<{ critical: number; issue?: string; issuewild?: string; iodef?: string }>),
    safe(() => dns.resolveTxt(apexHost), [] as string[][]),
    safe(() => dns.resolveTxt(`_dmarc.${apexHost}`), [] as string[][]),
  ]);

  const flatTxt = txtRoot.map((chunks) => chunks.join(""));
  const spfRecord = flatTxt.find((t) => /^v=spf1\b/i.test(t.trim())) || "";
  const flatDmarc = txtDmarc.map((chunks) => chunks.join(""));
  const dmarcRecord = flatDmarc.find((t) => /^v=DMARC1\b/i.test(t.trim())) || "";

  const mx = mxRaw
    .sort((a, b) => a.priority - b.priority)
    .map((m) => `${m.exchange} (priority ${m.priority})`)
    .slice(0, 6);

  const caa = caaRaw
    .map((c) => c.issue || c.issuewild || c.iodef || "")
    .filter(Boolean)
    .slice(0, 6);

  return {
    ipv4: ipv4.slice(0, 6),
    ipv6: ipv6.slice(0, 4),
    ns: ns.slice(0, 6),
    mx,
    caa,
    hasSpf: Boolean(spfRecord),
    spfRecord,
    hasDmarc: Boolean(dmarcRecord),
    dmarcRecord,
  };
}

async function probeTextEndpoint(
  url: string
): Promise<{ exists: boolean; url: string; preview: string }> {
  try {
    const res = await fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 5000);
    if (!res.ok) return { exists: false, url, preview: "" };
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("text/html")) {
      return { exists: false, url, preview: "" };
    }
    const text = (await res.text()).trim();
    if (!text) return { exists: false, url, preview: "" };
    return { exists: true, url, preview: text.slice(0, 400) };
  } catch {
    return { exists: false, url, preview: "" };
  }
}

async function probeExistsEndpoint(url: string): Promise<{ exists: boolean; url: string }> {
  try {
    const res = await fetchWithTimeout(url, { method: "HEAD", redirect: "follow" }, 5000);
    if (res.ok) return { exists: true, url };
    const getRes = await fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 5000);
    return { exists: getRes.ok, url };
  } catch {
    return { exists: false, url };
  }
}

function detectTechnologies(headers: Headers, html: string): string[] {
  const tech = new Set<string>();
  const server = (headers.get("server") || "").toLowerCase();
  const poweredBy = (headers.get("x-powered-by") || "").toLowerCase();
  const via = (headers.get("via") || "").toLowerCase();

  if (server.includes("cloudflare") || headers.get("cf-ray")) tech.add("Cloudflare");
  if (server.includes("vercel") || headers.get("x-vercel-id")) tech.add("Vercel");
  if (server.includes("netlify") || headers.get("x-nf-request-id")) tech.add("Netlify");
  if (via.includes("cloudfront") || headers.get("x-amz-cf-id")) tech.add("AWS CloudFront");
  if (headers.get("x-fastly-request-id") || via.includes("varnish")) tech.add("Fastly / Varnish");
  if (server.includes("nginx")) tech.add("Nginx");
  if (server.includes("apache")) tech.add("Apache");
  if (server.includes("gws") || server.includes("esf")) tech.add("Google Web Server");
  if (poweredBy.includes("express")) tech.add("Express.js");
  if (poweredBy.includes("next.js")) tech.add("Next.js");
  if (poweredBy.includes("php")) tech.add("PHP");
  if (poweredBy.includes("asp.net")) tech.add("ASP.NET");

  if (html) {
    if (/__NEXT_DATA__|_next\/static/i.test(html)) tech.add("Next.js");
    if (/__NUXT__|_nuxt\//i.test(html)) tech.add("Nuxt.js");
    if (/data-reactroot|react-dom|__REACT_DEVTOOLS/i.test(html)) tech.add("React");
    if (/data-v-[a-f0-9]+/i.test(html)) tech.add("Vue.js");
    if (/ng-version=/i.test(html)) tech.add("Angular");
    if (/wp-content\/|wp-includes\//i.test(html)) tech.add("WordPress");
    if (/cdn\.shopify\.com/i.test(html)) tech.add("Shopify");
    if (/tailwindcss|tw-/i.test(html)) tech.add("Tailwind CSS");
    if (/googletagmanager\.com|gtag\(/i.test(html)) tech.add("Google Tag Manager / Analytics");
    if (/fonts\.googleapis\.com/i.test(html)) tech.add("Google Fonts");
  }

  return Array.from(tech);
}

function resolveAssetUrl(raw: string, baseUrl: string): string {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("javascript:")) return "";
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return "";
    return resolved.toString();
  } catch {
    return "";
  }
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const r1 = new RegExp(
    `<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*>`,
    "i"
  );
  const m1 = html.match(r1);
  if (m1?.[1]) return m1[1].trim();
  const r2 = new RegExp(
    `<meta\\b[^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`,
    "i"
  );
  const m2 = html.match(r2);
  return m2?.[1]?.trim() || "";
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSiteProfile(
  html: string,
  finalParsed: URL,
  headers: Headers,
  htmlByteLength: number
): SiteProfileMetadata {
  const baseUrl = finalParsed.toString();
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitle = extractMetaContent(html, "property", "og:title");
  const title = decodeHtmlEntities(ogTitle || titleMatch?.[1] || finalParsed.hostname);

  const description = decodeHtmlEntities(
    extractMetaContent(html, "name", "description") ||
      extractMetaContent(html, "property", "og:description") ||
      extractMetaContent(html, "name", "twitter:description") ||
      ""
  ).slice(0, 260);

  const rawOgImage =
    extractMetaContent(html, "property", "og:image") ||
    extractMetaContent(html, "property", "og:image:secure_url") ||
    extractMetaContent(html, "name", "twitter:image") ||
    "";
  const previewImage = resolveAssetUrl(rawOgImage, baseUrl);

  const iconMatch = html.match(
    /<link\b[^>]*\brel\s*=\s*["'][^"']*icon[^"']*["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/i
  ) || html.match(
    /<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i
  );
  const favicon =
    resolveAssetUrl(iconMatch?.[1] || "", baseUrl) ||
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(finalParsed.hostname)}&sz=128`;

  const langMatch = html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i);
  const canonicalMatch =
    html.match(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*\bhref\s*=\s*["']([^"']+)["']/i) ||
    html.match(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel\s*=\s*["']canonical["']/i);
  const themeColor = extractMetaContent(html, "name", "theme-color");

  return {
    title,
    description,
    favicon,
    previewImage,
    lang: langMatch?.[1]?.trim() || "غير محدد",
    canonical: canonicalMatch?.[1] ? resolveAssetUrl(canonicalMatch[1], baseUrl) : "",
    contentType: (headers.get("content-type") || "text/html").split(";")[0].trim(),
    pageSizeKb: Math.max(1, Math.round((htmlByteLength / 1024) * 10) / 10),
    serverName: headers.get("server") || "مخفي (آمن)",
    themeColor,
  };
}

export async function runUnifiedSecurityObservatory(
  rawUrlInput: string
): Promise<UnifiedObservatoryResult> {
  const rawInput = rawUrlInput
    .trim()
    .replace(/^["'`<\s]+|["'`>\s]+$/g, "")
    .replace(/^(https?):\/([^/])/i, "$1://$2");
  if (!rawInput) {
    throw new Error("يرجى إدخال رابط الموقع المراد فحصه.");
  }

  const hadExplicitProtocol = /^https?:\/\//i.test(rawInput);
  const normalizedInput = hadExplicitProtocol
    ? rawInput.replace(/^https?:\/\//i, (m) => m.toLowerCase())
    : `https://${rawInput}`;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalizedInput);
  } catch {
    throw new Error("صيغة الرابط غير صالحة. مثال: example.com أو https://example.com");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("يُسمح فقط بفحص روابط HTTP و HTTPS.");
  }

  if (isBlockedHostForSsrf(parsedUrl.hostname)) {
    throw new Error("لا يمكن فحص العناوين المحلية أو الشبكات الداخلية (SSRF Protection).");
  }

  const startedAt = Date.now();
  let redirectChain: Array<{ url: string; status: number }> = [];
  let response: Response;

  try {
    const traced = await traceRedirects(parsedUrl.toString());
    redirectChain = traced.chain;
    response = traced.finalResponse;
  } catch (httpsErr: any) {
    if (!hadExplicitProtocol && parsedUrl.protocol === "https:") {
      try {
        const traced = await traceRedirects(`http://${rawInput}`);
        redirectChain = traced.chain;
        response = traced.finalResponse;
      } catch (httpErr: any) {
        const isAbort = httpErr?.name === "AbortError" || httpsErr?.name === "AbortError";
        throw new Error(
          isAbort
            ? "انتهت مهلة الاتصال بالموقع. تأكد من أن الموقع متاح حالياً."
            : `تعذر الاتصال بالموقع عبر HTTPS أو HTTP: ${httpsErr?.message || "خطأ في الشبكة"}`
        );
      }
    } else {
      const isAbort = httpsErr?.name === "AbortError";
      throw new Error(
        isAbort
          ? "انتهت مهلة الاتصال بالموقع. تأكد من أن الموقع متاح حالياً."
          : `تعذر الاتصال بالموقع: ${httpsErr?.message || "خطأ في الشبكة"}`
      );
    }
  }

  const finalUrl = response.url || redirectChain[redirectChain.length - 1]?.url || parsedUrl.toString();
  let finalParsed: URL;
  try {
    finalParsed = new URL(finalUrl);
  } catch {
    finalParsed = parsedUrl;
  }

  if (isBlockedHostForSsrf(finalParsed.hostname)) {
    throw new Error("تم حظر إعادة التوجيه إلى عنوان داخلي غير مصرح به.");
  }

  const headers = response.headers;
  const contentType = headers.get("content-type") || "";
  let htmlSnippet = "";
  let htmlByteLength = 0;
  if (contentType.toLowerCase().includes("text/html")) {
    try {
      const text = await response.text();
      htmlByteLength = Buffer.byteLength(text, "utf8");
      htmlSnippet = text.slice(0, 150000);
    } catch {
      htmlSnippet = "";
    }
  }
  const siteProfile = extractSiteProfile(htmlSnippet, finalParsed, headers, htmlByteLength);

  const origin = finalParsed.origin;
  const port = finalParsed.port ? Number(finalParsed.port) : 443;

  // Run SSLyze-grade TLS inspector + Web-Check DNS & Standards probes in parallel
  const [tlsReport, dnsReport, securityTxt, robotsTxt, sitemapXml] = await Promise.all([
    finalParsed.protocol === "https:"
      ? inspectTlsDeep(finalParsed.hostname, port)
      : inspectTlsDeep(finalParsed.hostname, 443),
    inspectDnsSecurity(finalParsed.hostname),
    probeTextEndpoint(`${origin}/.well-known/security.txt`),
    probeTextEndpoint(`${origin}/robots.txt`),
    probeExistsEndpoint(`${origin}/sitemap.xml`),
  ]);

  const elapsedMs = Date.now() - startedAt;
  const technologies = detectTechnologies(headers, htmlSnippet);

  const responseHeaders: Record<string, string> = {};
  headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });

  const checks: ObservatoryCheck[] = [];

  // --- ENGINE 1: MDN HTTP OBSERVATORY CHECKS ---

  // 1. HTTPS & Redirection
  const isHttps = finalParsed.protocol === "https:";
  checks.push({
    id: "https-redirection",
    engine: "mdn-observatory",
    title: "تشفير الاتصال وإعادة التوجيه (HTTPS)",
    header: "Protocol / Redirection",
    status: isHttps ? "pass" : "fail",
    scoreDelta: isHttps ? 0 : -20,
    value: isHttps ? `HTTPS (${finalParsed.origin})` : `HTTP غير مشفر (${finalParsed.origin})`,
    description: isHttps
      ? "الموقع يعمل عبر بروتوكول HTTPS المشفر لحماية البيانات أثناء النقل."
      : "الموقع لا يستخدم HTTPS مما يعرّض بيانات المستخدمين للتنصت (MITM).",
    recommendation: isHttps
      ? "ممتاز! تأكد من تحويل جميع طلبات HTTP تلقائياً إلى HTTPS برمز 301."
      : "فعّل شهادة SSL/TLS وأجبر إعادة التوجيه الدائم (301) من HTTP إلى HTTPS.",
  });

  // 2. Strict-Transport-Security (HSTS)
  const hsts = headers.get("strict-transport-security") || "";
  const hstsMaxAgeMatch = hsts.match(/max-age=(\d+)/i);
  const hstsMaxAge = hstsMaxAgeMatch ? Number(hstsMaxAgeMatch[1]) : 0;
  const hstsPass = isHttps && hstsMaxAge >= 15552000;
  const hstsWarn = isHttps && Boolean(hsts) && !hstsPass;
  checks.push({
    id: "hsts",
    engine: "mdn-observatory",
    title: "إلزام HTTPS الصارم (HSTS)",
    header: "Strict-Transport-Security",
    status: hstsPass ? "pass" : hstsWarn ? "warn" : "fail",
    scoreDelta: hstsPass ? 0 : hstsWarn ? -5 : -15,
    value: hsts || "غير موجود",
    description: hstsPass
      ? "ترويسة HSTS مفعّلة بمدة صالحة (6 أشهر فأكثر) لمنع هجمات خفض التشفير."
      : hstsWarn
      ? "ترويسة HSTS موجودة لكن مدة max-age أقل من الموصى به (15552000 ثانية / 6 أشهر)."
      : "ترويسة Strict-Transport-Security غير مفعّلة، مما يسمح بهجمات SSL Stripping.",
    recommendation:
      "أضف الترويسة: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
  });

  // 3. Content-Security-Policy (CSP)
  const csp = headers.get("content-security-policy") || "";
  const hasCsp = Boolean(csp);
  const cspWeak = hasCsp && /unsafe-inline|unsafe-eval|\*\s*;|default-src\s+\*/i.test(csp);
  checks.push({
    id: "csp",
    engine: "mdn-observatory",
    title: "سياسة أمان المحتوى (CSP)",
    header: "Content-Security-Policy",
    status: hasCsp && !cspWeak ? "pass" : hasCsp ? "warn" : "fail",
    scoreDelta: hasCsp && !cspWeak ? 5 : hasCsp ? -5 : -20,
    value: csp ? (csp.length > 180 ? `${csp.slice(0, 180)}...` : csp) : "غير موجود",
    description:
      hasCsp && !cspWeak
        ? "سياسة CSP قوية ومفعّلة للحد من هجمات حقن الأكواد (XSS)."
        : hasCsp
        ? "سياسة CSP موجودة لكنها تحتوي على توجيهات متساهلة مثل unsafe-inline أو unsafe-eval."
        : "لا توجد ترويسة Content-Security-Policy، وهي خط الدفاع الأقوى ضد XSS.",
    recommendation:
      "فعّل CSP صارمة تحدد مصادر السكربتات الموثوقة وتجنب unsafe-inline و unsafe-eval باستخدام nonce أو hash.",
  });

  // 4. X-Frame-Options / frame-ancestors
  const xfo = headers.get("x-frame-options") || "";
  const hasFrameAncestors = /frame-ancestors\s+[^;]+/i.test(csp);
  const xfoValid = /^(deny|sameorigin)$/i.test(xfo.trim()) || hasFrameAncestors;
  checks.push({
    id: "x-frame-options",
    engine: "mdn-observatory",
    title: "الحماية من اختطاف النقرات (Clickjacking)",
    header: "X-Frame-Options / CSP frame-ancestors",
    status: xfoValid ? "pass" : "fail",
    scoreDelta: xfoValid ? 0 : -15,
    value: xfo || (hasFrameAncestors ? "محمي عبر CSP frame-ancestors" : "غير موجود"),
    description: xfoValid
      ? "الموقع يمنع تضمينه داخل إطارات iframe خارجية غير مصرح بها."
      : "يمكن تضمين الموقع داخل iframe في مواقع خبيثة لتنفيذ هجمات Clickjacking.",
    recommendation: "أضف الترويسة: X-Frame-Options: SAMEORIGIN أو CSP frame-ancestors 'self'.",
  });

  // 5. X-Content-Type-Options
  const xcto = headers.get("x-content-type-options") || "";
  const xctoValid = xcto.toLowerCase().includes("nosniff");
  checks.push({
    id: "x-content-type-options",
    engine: "mdn-observatory",
    title: "منع تخمين نوع الملفات (MIME Sniffing)",
    header: "X-Content-Type-Options",
    status: xctoValid ? "pass" : "fail",
    scoreDelta: xctoValid ? 0 : -5,
    value: xcto || "غير موجود",
    description: xctoValid
      ? "الترويسة مضبوطة على nosniff لمنع المتصفح من تنفيذ ملفات غير مصرح بها كسكربتات."
      : "غياب nosniff قد يسمح للمتصفح بتفسير ملفات نصية أو صور كملفات JavaScript خطيرة.",
    recommendation: "أضف الترويسة: X-Content-Type-Options: nosniff",
  });

  // 6. Referrer-Policy
  const referrerPolicy = headers.get("referrer-policy") || "";
  const strongReferrer = /(no-referrer|same-origin|strict-origin|strict-origin-when-cross-origin)/i.test(
    referrerPolicy
  );
  checks.push({
    id: "referrer-policy",
    engine: "mdn-observatory",
    title: "سياسة المرجع (Referrer-Policy)",
    header: "Referrer-Policy",
    status: strongReferrer ? "pass" : referrerPolicy ? "warn" : "fail",
    scoreDelta: strongReferrer ? 0 : -5,
    value: referrerPolicy || "غير موجود",
    description: strongReferrer
      ? "سياسة المرجع تحمي الروابط الحساسة ومعاملات URL من التسرب للمواقع الخارجية."
      : "عدم ضبط Referrer-Policy قد يسرّب مسارات أو رموز حساسة في الروابط لمواقع خارجية.",
    recommendation: "أضف الترويسة: Referrer-Policy: strict-origin-when-cross-origin",
  });

  // 7. Permissions-Policy
  const permissionsPolicy = headers.get("permissions-policy") || headers.get("feature-policy") || "";
  checks.push({
    id: "permissions-policy",
    engine: "mdn-observatory",
    title: "سياسة أذونات المتصفح (Permissions-Policy)",
    header: "Permissions-Policy",
    status: permissionsPolicy ? "pass" : "warn",
    scoreDelta: permissionsPolicy ? 0 : -5,
    value: permissionsPolicy
      ? permissionsPolicy.length > 140
        ? `${permissionsPolicy.slice(0, 140)}...`
        : permissionsPolicy
      : "غير موجود",
    description: permissionsPolicy
      ? "الموقع يقيّد صلاحيات المتصفح الحساسة مثل الكاميرا والميكروفون والموقع الجغرافي."
      : "يُنصح بإضافة Permissions-Policy لتعطيل ميزات المتصفح غير المستخدمة وتقليل سطح الهجوم.",
    recommendation: "أضف الترويسة: Permissions-Policy: camera=(), microphone=(), geolocation=()",
  });

  // 8. Cross-Origin Isolation (COOP / CORP)
  const coop = headers.get("cross-origin-opener-policy") || "";
  const corp = headers.get("cross-origin-resource-policy") || "";
  const hasCoIsolation = Boolean(coop || corp);
  checks.push({
    id: "cross-origin-isolation",
    engine: "mdn-observatory",
    title: "عزل النطاقات (COOP / CORP)",
    header: "Cross-Origin-Opener-Policy / CORP",
    status: hasCoIsolation ? "pass" : "warn",
    scoreDelta: hasCoIsolation ? 0 : -3,
    value:
      [coop ? `COOP: ${coop}` : "", corp ? `CORP: ${corp}` : ""].filter(Boolean).join(" | ") ||
      "غير موجود",
    description: hasCoIsolation
      ? "ترويسات العزل مفعّلة للحماية من هجمات Spectre وتسريب النوافذ عبر النطاقات."
      : "إضافة Cross-Origin-Opener-Policy: same-origin يعزز عزل التصفح وحماية الجلسات.",
    recommendation: "أضف الترويسة: Cross-Origin-Opener-Policy: same-origin",
  });

  // 9. Subresource Integrity (SRI)
  const externalScripts: string[] = [];
  if (htmlSnippet) {
    const scriptTagRegex = /<script\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["'][^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = scriptTagRegex.exec(htmlSnippet)) !== null) {
      const tag = m[0];
      const srcUrl = m[1];
      try {
        const srcOrigin = new URL(srcUrl).origin;
        if (srcOrigin !== finalParsed.origin) {
          externalScripts.push(tag);
        }
      } catch {
        // ignore invalid URL
      }
    }
  }
  const missingSriCount = externalScripts.filter(
    (tag) => !/\bintegrity\s*=\s*["']sha(256|384|512)-/i.test(tag)
  ).length;
  if (externalScripts.length > 0) {
    const sriPass = missingSriCount === 0;
    checks.push({
      id: "sri",
      engine: "mdn-observatory",
      title: "سلامة الموارد الخارجية (Subresource Integrity)",
      header: "HTML <script integrity>",
      status: sriPass ? "pass" : "warn",
      scoreDelta: sriPass ? 0 : -5,
      value: sriPass
        ? `جميع السكربتات الخارجية (${externalScripts.length}) محمية بسمة integrity`
        : `${missingSriCount} من ${externalScripts.length} سكربت خارجي بدون سمة integrity`,
      description: sriPass
        ? "جميع السكربتات الخارجية محمية ضد التلاعب عبر سمة التكامل (SRI)."
        : "توجد سكربتات محمّلة من نطاقات خارجية (CDN) بدون سمة integrity مما يعرضها للتلاعب.",
      recommendation:
        'أضف سمة integrity="sha384-..." و crossorigin="anonymous" لكل سكربت يتم تحميله من CDN خارجي.',
    });
  }

  // 10. Server Banner & CORS Exposure
  const serverHeader = headers.get("server") || "";
  const poweredBy = headers.get("x-powered-by") || "";
  const acao = headers.get("access-control-allow-origin") || "";
  const acac = headers.get("access-control-allow-credentials") || "";
  const leakyBanner = Boolean(poweredBy) || /\d+\.\d+/.test(serverHeader);
  const riskyCors = acao.trim() === "*" && acac.toLowerCase() === "true";
  checks.push({
    id: "server-cors",
    engine: "mdn-observatory",
    title: "إخفاء بصمة الخادم وإعدادات CORS",
    header: "Server / X-Powered-By / CORS",
    status: riskyCors ? "fail" : leakyBanner ? "warn" : "pass",
    scoreDelta: riskyCors ? -15 : leakyBanner ? -5 : 0,
    value:
      [
        serverHeader ? `Server: ${serverHeader}` : "",
        poweredBy ? `X-Powered-By: ${poweredBy}` : "",
        acao ? `ACAO: ${acao}` : "",
      ]
        .filter(Boolean)
        .join(" | ") || "نظيف (لا يكشف إصدارات الخادم)",
    description: riskyCors
      ? "إعدادات CORS خطيرة: تسمح لأي نطاق (*) مع تمرير بيانات الاعتماد (Credentials)."
      : leakyBanner
      ? "الخادم يكشف معلومات التقنية أو الإصدار (مثل X-Powered-By أو رقم إصدار Server)."
      : "لا يوجد كشف غير ضروري لبصمة الخادم أو إعدادات CORS خطيرة.",
    recommendation:
      "أخفِ X-Powered-By (في Express: app.disable('x-powered-by')) وحدد نطاقات CORS الموثوقة فقط.",
  });

  // 11. Cookies Security
  const rawSetCookies: string[] =
    typeof (headers as any).getSetCookie === "function"
      ? (headers as any).getSetCookie()
      : headers.get("set-cookie")
      ? [headers.get("set-cookie") as string]
      : [];
  let weakCookies = 0;
  for (const c of rawSetCookies) {
    const hasSecure = /;\s*secure\b/i.test(c);
    const hasHttpOnly = /;\s*httponly\b/i.test(c);
    const hasSameSite = /;\s*samesite\s*=/i.test(c);
    if (!hasSecure || !hasHttpOnly || !hasSameSite) {
      weakCookies++;
    }
  }
  if (rawSetCookies.length > 0) {
    checks.push({
      id: "cookies",
      engine: "mdn-observatory",
      title: "أمان ملفات الارتباط (Cookies)",
      header: "Set-Cookie",
      status: weakCookies === 0 ? "pass" : "warn",
      scoreDelta: weakCookies === 0 ? 0 : -10,
      value:
        weakCookies === 0
          ? `${rawSetCookies.length} ملف ارتباط بسمات Secure و HttpOnly و SameSite`
          : `${weakCookies} من ${rawSetCookies.length} ملف ارتباط ينقصه Secure أو HttpOnly أو SameSite`,
      description:
        weakCookies === 0
          ? "ملفات الارتباط مؤمّنة ضد سرقة الجلسات وهجمات CSRF."
          : "بعض ملفات الارتباط تفتقر لسمات الأمان الأساسية مما قد يسهل سرقة الجلسة.",
      recommendation: "اضبط جميع ملفات الارتباط الحساسة بالسمات: Secure; HttpOnly; SameSite=Lax",
    });
  }

  // --- ENGINE 2: SSLYZE-GRADE TLS/SSL CHECKS ---
  const tlsStrong =
    tlsReport.supported &&
    tlsReport.authorized &&
    (tlsReport.protocol === "TLSv1.3" || tlsReport.protocol === "TLSv1.2") &&
    (tlsReport.daysRemaining === null || tlsReport.daysRemaining > 14);
  const tlsWarn =
    tlsReport.supported &&
    tlsReport.authorized &&
    tlsReport.daysRemaining !== null &&
    tlsReport.daysRemaining <= 14 &&
    tlsReport.daysRemaining > 0;

  checks.push({
    id: "tls-certificate",
    engine: "sslyze-tls",
    title: "شهادة SSL/TLS وقوة التشفير",
    header: "TLS Handshake & X.509 Certificate",
    status: tlsStrong ? "pass" : tlsWarn ? "warn" : "fail",
    scoreDelta: tlsStrong ? 0 : tlsWarn ? -5 : -15,
    value: tlsReport.supported
      ? `${tlsReport.protocol} | ${tlsReport.cipherName} (${tlsReport.issuer})`
      : "لا توجد شهادة TLS صالحة على المنفذ 443",
    description: tlsStrong
      ? `شهادة SSL موثوقة وسارية عبر بروتوكول ${tlsReport.protocol} الحديث وتشفير قوي.`
      : tlsWarn
      ? `الشهادة صالحة لكنها ستنتهي قريباً خلال ${tlsReport.daysRemaining} يوم — يجب تجديدها فوراً.`
      : `مشكلة في شهادة TLS/SSL: ${tlsReport.authorizationError || "الشهادة غير صالحة أو منتهية أو بروتوكول قديم"}.`,
    recommendation:
      "فعّل TLS 1.3 مع شهادة SSL موثوقة وتجديد تلقائي (مثل Let's Encrypt / Cloudflare Universal SSL).",
  });

  // --- ENGINE 3: WEB-CHECK DNS & SECURITY STANDARDS CHECKS ---
  const isSharedPlatformSubdomain = /\.(netlify\.app|vercel\.app|github\.io|pages\.dev|onrender\.com|railway\.app|web\.app|firebaseapp\.com|fly\.dev|herokuapp\.com)$/i.test(
    finalParsed.hostname
  );
  if (!isSharedPlatformSubdomain || dnsReport.mx.length > 0) {
    const emailAuthOk = dnsReport.hasSpf && dnsReport.hasDmarc;
    checks.push({
      id: "dns-email-security",
      engine: "web-check",
      title: "أمان النطاق والبريد (SPF / DMARC / CAA)",
      header: "DNS TXT & CAA Records",
      status: emailAuthOk ? "pass" : "warn",
      scoreDelta: emailAuthOk ? 0 : -5,
      value: `SPF: ${dnsReport.hasSpf ? "مفعّل" : "غير موجود"} | DMARC: ${dnsReport.hasDmarc ? "مفعّل" : "غير موجود"} | CAA: ${dnsReport.caa.length > 0 ? dnsReport.caa.join(", ") : "غير محدد"}`,
      description: emailAuthOk
        ? "النطاق محمي بسجلات SPF و DMARC ضد انتحال البريد الإلكتروني (Email Spoofing)."
        : "تفتقر سجلات DNS إلى SPF أو DMARC مما قد يسمح بانتحال اسم النطاق في رسائل البريد.",
      recommendation:
        "أضف سجلات TXT لـ SPF و DMARC (_dmarc) وسجل CAA لتحديد الجهات المصرح لها بإصدار شهادات SSL لنطاقك.",
    });
  }

  checks.push({
    id: "security-txt",
    engine: "web-check",
    title: "سياسة الإبلاغ الأمني (security.txt — RFC 9116)",
    header: "/.well-known/security.txt",
    status: securityTxt.exists ? "pass" : "warn",
    scoreDelta: securityTxt.exists ? 2 : 0,
    value: securityTxt.exists ? "موجود ومفعّل (/.well-known/security.txt)" : "غير موجود",
    description: securityTxt.exists
      ? "يوفر الموقع ملف security.txt الرسمي لتسهيل تواصل الباحثين الأمنيين بشكل مسؤول."
      : "إضافة ملف /.well-known/security.txt يساعد الباحثين الأمنيين على إبلاغك بأي ثغرة بشكل رسمي.",
    recommendation:
      "أنشئ ملف /.well-known/security.txt يحتوي على Contact: mailto:security@yourdomain.com وتاريخ Expires.",
  });

  // 15. Mixed Content Detection (HTTP resources inside HTTPS page)
  if (isHttps && htmlSnippet) {
    const mixedResources: string[] = [];
    const mixedRegex = /<(?:script|iframe|img|link|video|audio|source)\b[^>]*(?:src|href)\s*=\s*["'](http:\/\/[^"']+)["']/gi;
    let mm: RegExpExecArray | null;
    while ((mm = mixedRegex.exec(htmlSnippet)) !== null && mixedResources.length < 10) {
      mixedResources.push(mm[1]);
    }
    const hasMixed = mixedResources.length > 0;
    checks.push({
      id: "mixed-content",
      engine: "mdn-observatory",
      title: "خلو الصفحة من المحتوى المختلط (Mixed Content)",
      header: "HTTPS Assets",
      status: hasMixed ? "fail" : "pass",
      scoreDelta: hasMixed ? -10 : 0,
      value: hasMixed
        ? `تم رصد ${mixedResources.length} مورد غير مشفر عبر HTTP`
        : "جميع الموارد تُحمّل عبر HTTPS بشكل آمن",
      description: hasMixed
        ? "تحميل صور أو سكربتات عبر HTTP داخل صفحة HTTPS يُضعف التشفير ويظهر تحذيراً في المتصفح."
        : "جميع السكربتات والصور والملفات داخل الصفحة تُحمّل عبر روابط آمنة.",
      recommendation:
        "استبدل جميع روابط الموارد الداخلية بـ HTTPS وأضف upgrade-insecure-requests في CSP.",
    });
  }

  // 16. Cross-Origin-Embedder-Policy (COEP)
  const coep = headers.get("cross-origin-embedder-policy") || "";
  const coepStrong = /(require-corp|credentialless)/i.test(coep);
  checks.push({
    id: "coep",
    engine: "mdn-observatory",
    title: "سياسة تضمين الموارد العابرة للنطاق (COEP)",
    header: "Cross-Origin-Embedder-Policy",
    status: coepStrong ? "pass" : "warn",
    scoreDelta: coepStrong ? 0 : -2,
    value: coep || "غير موجود",
    description: coepStrong
      ? "ترويسة COEP مفعّلة لضمان عدم تحميل موارد خارجية بدون إذن صريح (Cross-Origin Isolation)."
      : "ترويسة COEP غير مفعّلة، وتُعد خياراً متقدماً لعزل عمليات المتصفح في التطبيقات الحساسة.",
    recommendation: "أضف الترويسة عند الحاجة: Cross-Origin-Embedder-Policy: credentialless أو require-corp",
  });

  // 17. Cache-Control & Sensitive Caching Policy
  const cacheControl = headers.get("cache-control") || "";
  const hasCacheHeader = Boolean(cacheControl);
  checks.push({
    id: "cache-control",
    engine: "web-check",
    title: "سياسة التخزين المؤقت الآمنة (Cache-Control)",
    header: "Cache-Control",
    status: hasCacheHeader ? "pass" : "warn",
    scoreDelta: hasCacheHeader ? 0 : -3,
    value: cacheControl || "غير محدد",
    description: hasCacheHeader
      ? "الموقع يحدد سياسة Cache-Control واضحة للتحكم في تخزين الاستجابات لدى المتصفح والـ CDN."
      : "عدم تحديد Cache-Control يترك سلوك التخزين لتقدير المتصفحات والوسطاء (Proxies).",
    recommendation:
      "للصفحات الحساسة استخدم: Cache-Control: no-store, max-age=0 وللملفات الثابتة حدد max-age مناسب.",
  });

  // 18. HTTP Transport Compression (Brotli / Gzip)
  const contentEncoding = headers.get("content-encoding") || "";
  const hasCompression = /(br|gzip|zstd|deflate)/i.test(contentEncoding);
  checks.push({
    id: "http-compression",
    engine: "web-check",
    title: "ضغط نقل البيانات والأداء (Brotli / Gzip)",
    header: "Content-Encoding",
    status: hasCompression ? "pass" : "warn",
    scoreDelta: 0,
    value: contentEncoding || "بدون ضغط (Uncompressed)",
    description: hasCompression
      ? `الخادم يدعم ضغط الاستجابة (${contentEncoding}) لتقليل حجم النقل وتسريع التحميل.`
      : "الاستجابة غير مضغوطة، تفعيل Brotli أو Gzip يحسّن سرعة الموقع وكفاءة الشبكة.",
    recommendation: "فعّل ضغط Brotli (br) أو Gzip على الخادم أو عبر Cloudflare/Nginx.",
  });

  // 19. HTML Forms & External Links Security (only when page has forms or _blank links)
  if (htmlSnippet) {
    const allForms = htmlSnippet.match(/<form\b[^>]*>/gi) || [];
    const insecureFormMatches = htmlSnippet.match(/<form\b[^>]*action\s*=\s*["']http:\/\/[^"']+["'][^>]*>/gi) || [];
    const blankLinks = htmlSnippet.match(/<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>/gi) || [];
    const unsafeBlankLinks = blankLinks.filter(
      (tag) => !/\brel\s*=\s*["'][^"']*noopener[^"']*["']/i.test(tag)
    ).length;

    if (allForms.length > 0 || blankLinks.length > 0) {
      checks.push({
        id: "forms-and-links",
        engine: "mdn-observatory",
        title: "أمان النماذج والروابط الخارجية",
        header: "HTML Forms & External Links",
        status: insecureFormMatches.length > 0 ? "fail" : unsafeBlankLinks > 0 ? "warn" : "pass",
        scoreDelta: insecureFormMatches.length > 0 ? -10 : unsafeBlankLinks > 0 ? -2 : 0,
        value:
          insecureFormMatches.length > 0
            ? `${insecureFormMatches.length} نموذج يرسل بيانات عبر HTTP غير مشفر`
            : unsafeBlankLinks > 0
            ? `${unsafeBlankLinks} رابط خارجي بدون سمة noopener`
            : "جميع النماذج والروابط الخارجية آمنة",
        description:
          insecureFormMatches.length > 0
            ? "إرسال بيانات النماذج عبر HTTP يعرّض مدخلات المستخدمين وكلمات المرور للاعتراض."
            : unsafeBlankLinks > 0
            ? "بعض الروابط التي تفتح في تبويب جديد تفتقر لسمة الحماية rel=\"noopener noreferrer\"."
            : "لا توجد نماذج غير مشفرة أو روابط خارجية معرضة لثغرات التصفح.",
        recommendation:
          'أرسل جميع النماذج عبر HTTPS وأضف rel="noopener noreferrer" لجميع الروابط الخارجية.',
      });
    }

    // 20. HTML Meta Hygiene & Secret Leak Check
    const hasCharset = /<meta\b[^>]*charset\s*=/i.test(htmlSnippet);
    const hasViewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(htmlSnippet);
    const htmlComments = htmlSnippet.match(/<!--[\s\S]*?-->/g) || [];
    const suspiciousCommentLeak = htmlComments.some((c) =>
      /(AIza[0-9A-Za-z\-_]{30,}|sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,}|password\s*[:=])/i.test(c)
    );
    checks.push({
      id: "html-meta-hygiene",
      engine: "web-check",
      title: "سلامة وسوم HTML وخلو التعليقات من الأسرار",
      header: "HTML Meta & Source Hygiene",
      status: suspiciousCommentLeak ? "fail" : hasCharset && hasViewport ? "pass" : "warn",
      scoreDelta: suspiciousCommentLeak ? -15 : hasCharset && hasViewport ? 0 : -2,
      value: suspiciousCommentLeak
        ? "تحذير: اشتباه بتسريب مفتاح أو كلمة مرور داخل تعليق HTML"
        : `الوسوم الأساسية: ${hasCharset && hasViewport ? "مكتملة" : "ناقصة"} | التعليقات: نظيفة`,
      description: suspiciousCommentLeak
        ? "تم رصد نمط يشبه مفتاح API أو كلمة مرور مكشوفة داخل تعليقات HTML العامة."
        : "وسوم الصفحة الأساسية مضبوطة ولا توجد مؤشرات على تسريب مفاتيح في تعليقات المصدر.",
      recommendation:
        "احذف أي مفاتيح أو ملاحظات حساسة من كود HTML العام وتأكد من وجود meta charset و viewport.",
    });
  }

  const rawScore = 100 + checks.reduce((sum, c) => sum + c.scoreDelta, 0);
  const score = Math.max(0, Math.min(100, rawScore));
  const grade =
    score >= 95
      ? "A+"
      : score >= 85
      ? "A"
      : score >= 70
      ? "B"
      : score >= 55
      ? "C"
      : score >= 40
      ? "D"
      : "F";

  const passedCount = checks.filter((c) => c.status === "pass").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const failedCount = checks.filter((c) => c.status === "fail").length;

  const fixSnippet = `// إعداد ترويسات الأمان الموصى بها (Express + Helmet — FGOM21 AI A+ Profile)
import express from "express";
import helmet from "helmet";

const app = express();
app.disable("x-powered-by");

app.use(
  helmet({
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    frameguard: { action: "sameorigin" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
      },
    },
  })
);

app.use((_req, res, next) => {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});`;

  return {
    url: finalUrl,
    host: finalParsed.hostname,
    statusCode: response.status,
    elapsedMs,
    score,
    grade,
    passedCount,
    warnCount,
    failedCount,
    authorizedPassiveOnly: true,
    siteProfile,
    enginesUsed: [
      "MDN HTTP Observatory Engine",
      "SSLyze-Grade TLS/SSL Inspector",
      "Web-Check DNS & Recon Engine",
    ],
    checks,
    tls: tlsReport,
    dns: dnsReport,
    webCheck: {
      securityTxt,
      robotsTxt,
      sitemapXml,
      redirectChain,
      technologies,
      responseHeaders,
    },
    fixSnippet,
    scannedAt: new Date().toISOString(),
  };
}
