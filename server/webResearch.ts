export interface ResearchSource {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  favicon?: string;
  image?: string;
}

export interface ResearchImage {
  url: string;
  title?: string;
  sourceUrl?: string;
  label?: string;
}

export interface WebsitePreviewData {
  url: string;
  domain: string;
  title: string;
  description: string;
  favicon?: string;
  screenshots: ResearchImage[];
  headings?: string[];
  techHints?: string[];
}

export interface YouTubeVideoResult {
  videoId: string;
  title: string;
  url: string;
  thumbnail: string;
  channel?: string;
  publishedTime?: string;
  frames?: string[];
}

export interface WebResearchPayload {
  mode: "url" | "search" | "youtube";
  query: string;
  sources: ResearchSource[];
  images: ResearchImage[];
  videos?: YouTubeVideoResult[];
  website?: WebsitePreviewData;
}

export interface WebResearchResult {
  payload: WebResearchPayload;
  promptContext: string;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".localhost")
  ) {
    return true;
  }
  // Block IPv4 private/link-local/loopback ranges
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(lower)) {
    return true;
  }
  // Block raw IPv6 literals
  if (lower.includes(":")) return true;
  return false;
}

function safeParsePublicUrl(raw: string): URL | null {
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (isPrivateOrBlockedHostname(parsed.hostname)) return null;
    if (!parsed.hostname.includes(".")) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractFirstPublicUrl(text: string): string | null {
  if (!text) return null;
  // 1. Explicit http(s):// URL
  const explicitMatch = text.match(/https?:\/\/[^\s<>"'`)\]]+/i);
  if (explicitMatch) {
    const cleaned = explicitMatch[0].replace(/[.,!?;:،؟]+$/, "");
    const parsed = safeParsePublicUrl(cleaned);
    if (parsed) return parsed.toString();
  }
  // 2. Bare domain like github.com/foo or openai.com (avoiding code file extensions like app.tsx, server.ts, index.html)
  const bareMatch = text.match(
    /(?:^|\s)((?:www\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|org|net|io|ai|dev|app|sa|ae|gov|edu|co|me|cloud|tech|store|shop|site|gg|tv)(?:\/[^\s<>"'`)\]]*)?)/i
  );
  if (bareMatch?.[1]) {
    const cleaned = bareMatch[1].replace(/[.,!?;:،؟]+$/, "");
    const parsed = safeParsePublicUrl(cleaned);
    if (parsed) return parsed.toString();
  }
  return null;
}

export function extractYouTubeVideoId(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const v = u.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") && parts[1]) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function analyzeYouTubeUrl(
  rawUrl: string,
  videoId: string,
  language: "ar" | "en"
): Promise<WebResearchResult> {
  const isEn = language === "en";
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
  const oembedRaw = await fetchTextWithTimeout(oembedUrl, 4500, 30_000);

  let title = isEn ? `YouTube Video (${videoId})` : `مقطع يوتيوب (${videoId})`;
  let channel = "YouTube";
  if (oembedRaw) {
    try {
      const parsed = JSON.parse(oembedRaw);
      if (typeof parsed.title === "string" && parsed.title.trim()) title = parsed.title.trim();
      if (typeof parsed.author_name === "string" && parsed.author_name.trim()) channel = parsed.author_name.trim();
    } catch {
      // ignore
    }
  }

  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const frames = [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hq1.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hq2.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hq3.jpg`,
  ];

  const video: YouTubeVideoResult = {
    videoId,
    title,
    url: canonicalUrl,
    thumbnail,
    channel,
    frames,
  };

  const payload: WebResearchPayload = {
    mode: "youtube",
    query: canonicalUrl,
    sources: [],
    images: frames.map((f, idx) => ({
      url: f,
      title: `${title} — ${idx === 0 ? (isEn ? "Main Thumbnail" : "الصورة المصغرة الرئيسية") : (isEn ? `Scene Frame #${idx}` : `لقطة من المقطع #${idx}`)}`,
      sourceUrl: canonicalUrl,
      label: idx === 0 ? (isEn ? "Main Thumbnail" : "الغلاف الرئيسي") : isEn ? `Scene #${idx}` : `لقطة #${idx}`,
    })),
    videos: [video],
  };

  const promptContext = isEn
    ? `\n\n🎬 [YouTube Video Metadata]:\n- Title: ${title}\n- Channel: ${channel}\n- URL: ${canonicalUrl}\n\n[Instruction]: The YouTube video card, main thumbnail, embedded player, and scene frames are already displayed above your response. Provide a helpful, clear breakdown of this video's topic, who it's useful for, and key things to learn from it.\n`
    : `\n\n🎬 [بيانات مقطع يوتيوب]:\n- عنوان المقطع: ${title}\n- القناة: ${channel}\n- الرابط: ${canonicalUrl}\n\n[توجيه مهم]: تم بالفعل عرض بطاقة مقطع اليوتيوب مع الصورة المصغرة ولقطات المقطع ومشغل التشغيل فوق ردك. قدّم شرحاً احترافياً ومفيداً حول موضوع هذا المقطع، ما الفائدة منه، ولمن يُنصح بمشاهدته.\n`;

  return { payload, promptContext };
}

function detectSingleLatestVideoIntent(query: string): boolean {
  return /(آخر\s*(مقطع|فيديو)|اخر\s*(مقطع|فيديو)|المقطع\s*(الأخير|الاخير)|الفيديو\s*(الأخير|الاخير)|أحدث\s*(مقطع|فيديو)|احدث\s*(مقطع|فيديو)|مقطع\s*الأخير|مقطع\s*الاخير|مقطع\s*واحد|فيديو\s*واحد|شيء\s*واحد\s*فقط|latest\s*video|newest\s*video|most\s*recent\s*video|last\s*video)/i.test(
    query
  );
}

function cleanArabicAndEnglishQuery(query: string): string {
  // Note: JS \b does not work on Arabic letters, so we use explicit whitespace/boundary lookarounds.
  let cleaned = query;
  for (let pass = 0; pass < 3; pass++) {
    cleaned = cleaned
      .replace(
        /(?:^|\s)(ابي|أبي|ابغى|أبغى|اريد|أريد|عطني|اعطني|أعطني|جيب|جيبلي|لي|ورني|ابحث|بحث|مقطع|المقطع|فيديو|الفيديو|الأخير|الاخير|اخر|آخر|أحدث|احدث|جديد|الي|اللي|الذي|التي|نزلها|نزله|نزلته|نزل|حق|حقت|حقه|تبع|عن|من|على|قناة|يوتيوب|واحد|فقط|شيء|شي|show\s+me|latest|newest|last|recent|video|youtube|channel|only\s+one|find|search|for|of|the)(?=\s|$)/gi,
        " "
      )
      .replace(/\s+/g, " ")
      .trim();
  }
  return cleaned || query.trim();
}

function formatRelativePublishedDate(isoDate: string, language: "ar" | "en"): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return isoDate;
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (language === "en") {
    if (hours < 1) return `${Math.max(1, mins)}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days === 1) return "1 day ago";
    if (days < 30) return `${days} days ago`;
    return isoDate.slice(0, 10);
  }
  if (hours < 1) return `قبل ${Math.max(1, mins)} دقيقة`;
  if (hours < 24) return `قبل ${hours} ساعة`;
  if (days === 1) return "قبل يوم واحد";
  if (days === 2) return "قبل يومين";
  if (days < 11) return `قبل ${days} أيام`;
  if (days < 30) return `قبل ${days} يوماً`;
  return isoDate.slice(0, 10);
}

async function fetchLatestFromChannelRss(
  channelId: string,
  maxResults: number,
  language: "ar" | "en"
): Promise<YouTubeVideoResult[]> {
  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const xml = await fetchTextWithTimeout(rssUrl, 4500, 180_000);
  if (!xml) return [];

  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const results: YouTubeVideoResult[] = [];
  for (const entry of entries) {
    if (results.length >= maxResults) break;
    const vid = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    const pub = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
    const author = entry.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1];
    if (!vid || !title) continue;
    results.push({
      videoId: vid,
      title: decodeHtmlEntities(title),
      url: `https://www.youtube.com/watch?v=${vid}`,
      thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      channel: author ? decodeHtmlEntities(author) : "YouTube",
      publishedTime: pub ? formatRelativePublishedDate(pub, language) : undefined,
      frames: [
        `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        `https://i.ytimg.com/vi/${vid}/hq1.jpg`,
        `https://i.ytimg.com/vi/${vid}/hq2.jpg`,
        `https://i.ytimg.com/vi/${vid}/hq3.jpg`,
      ],
    });
  }
  return results;
}

async function fetchYouTubeVideos(
  query: string,
  options: { sortByLatest?: boolean; maxResults?: number; language?: "ar" | "en" } = {}
): Promise<YouTubeVideoResult[]> {
  const { sortByLatest = false, maxResults = 6, language = "ar" } = options;
  const videos: YouTubeVideoResult[] = [];
  const seen = new Set<string>();

  // Properly strip Arabic + English filler words (fixes "حق", "ابي", "اخر", etc.)
  const ytQuery = cleanArabicAndEnglishQuery(query);

  // Strategy 0 (Gold Standard for "latest video of channel X"):
  // Find the official YouTube Channel ID and read YouTube's exact chronological RSS XML feed!
  if (sortByLatest) {
    const channelSearchHtml = await fetchTextWithTimeout(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery)}`,
      5000,
      2_200_000
    );
    if (channelSearchHtml) {
      const chMatch = channelSearchHtml.match(/"channelRenderer":\{"channelId":"(UC[A-Za-z0-9_-]{22})"/);
      if (chMatch?.[1]) {
        const rssVideos = await fetchLatestFromChannelRss(chMatch[1], maxResults, language);
        if (rssVideos.length > 0) {
          return rssVideos;
        }
      }
    }
  }

  // Strategy 1: YouTube search page ytInitialData (sorted by Upload Date when sortByLatest=true)
  const sortParam = sortByLatest ? "&sp=CAI%253D" : "";
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery)}${sortParam}`;
  const ytHtml = await fetchTextWithTimeout(ytSearchUrl, 5500, 2_200_000);
  if (ytHtml) {
    const rendererRegex =
      /"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"[\s\S]{0,2600}?"title":\{"runs":\[\{"text":"([^"]{2,180})"\}(?:[\s\S]{0,1200}?"publishedTimeText":\{"simpleText":"([^"]{2,60})"\})?/g;
    let m: RegExpExecArray | null;
    while ((m = rendererRegex.exec(ytHtml)) !== null && videos.length < maxResults) {
      const videoId = m[1];
      if (seen.has(videoId)) continue;
      seen.add(videoId);
      const rawTitle = m[2]
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");
      const publishedTime = m[3]
        ? m[3].replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
        : undefined;
      videos.push({
        videoId,
        title: rawTitle,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        channel: "YouTube",
        publishedTime,
        frames: [
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/hq1.jpg`,
          `https://i.ytimg.com/vi/${videoId}/hq2.jpg`,
          `https://i.ytimg.com/vi/${videoId}/hq3.jpg`,
        ],
      });
    }
  }

  // Strategy 2: Fallback via DuckDuckGo site:youtube.com/watch if Strategy 1 yielded nothing
  if (videos.length === 0) {
    const ddgYt = await fetchDuckDuckGoSources(`site:youtube.com/watch ${ytQuery}`);
    for (const src of ddgYt) {
      if (videos.length >= maxResults) break;
      const vid = extractYouTubeVideoId(src.url);
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        videos.push({
          videoId: vid,
          title: src.title.replace(/\s*-\s*YouTube$/i, ""),
          url: `https://www.youtube.com/watch?v=${vid}`,
          thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          channel: "YouTube",
          frames: [
            `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            `https://i.ytimg.com/vi/${vid}/1.jpg`,
            `https://i.ytimg.com/vi/${vid}/2.jpg`,
            `https://i.ytimg.com/vi/${vid}/3.jpg`,
          ],
        });
      }
    }
  }

  return videos;
}

export function shouldAutoRunWebSearch(text: string, hasAttachedFiles = false): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length < 3) return false;

  // Skip trivial greetings / conversational fillers
  const greetingOnlyRegex =
    /^(هلا|اهلا|أهلا|مرحبا|مرحباً|السلام عليكم|وعليكم السلام|صباح الخير|مساء الخير|كيف حالك|كيفك|اخبارك|شكراً|شكرا|يعطيك العافية|ممتاز|تمام|اوكي|طيب|نعم|لا|hi|hello|hey|thanks|thank you|ok|okay|yes|no|good morning|good evening)[!؟?.\s]*$/i;
  if (greetingOnlyRegex.test(trimmed)) return false;

  // Don't auto-search if the user pasted a large code block or uploaded an exam/image/file unless explicitly asking to search
  if (trimmed.includes("```") && trimmed.length > 250) return false;

  const explicitSearchRegex =
    /(ابحث|بحث\s+عن|دور\s+لي|جيب\s+لي|عطني\s+(صور|صورة|مصادر|روابط|مواقع|معلومات|مقطع|فيديو|أداة|اداة|برنامج|تطبيق|تقرير|مقال|تحليل|خريطة|مقارنة)|صورة|صور\s|مصادر|روابط|رابط\s|مواقع\s|موقع\s|يوتيوب|مقطع|فيديو|أداة|اداة|برنامج|تطبيق|شرح\s|دورة\s|كورس\s|أفضل\s|افضل\s|ما\s+هو\s|ما\s+هي\s|من\s+هو\s|أحدث\s|أخبار\s|سعر\s|مقارنة|تقييم\s|تحميل\s|تنزيل\s|تقرير|مقال|مقالة|تحليل|خريطة|خارطة|مخطط|دليل\s|إثبات|اثبات|أدلة|ادلة|بيانات|إحصائيات|احصائيات|تاريخ\s|معلومات\s+عن|سولف\s+عن|حدثني\s+عن|\bsearch\b|\bfind\b|\byoutube\b|\bvideo\b|\btool\b|\bapp\b|\btutorial\b|\bcourse\b|\bdownload\b|\bimages?\b|\bphotos?\b|\bpictures?\b|\bsources?\b|\blinks?\b|\blatest\b|\bnews\b|\bwebsite\b|\bwhat is\b|\bwho is\b|\bhow to\b|\bcompare\b|\bbest\b|\breport\b|\barticle\b|\banalysis\b|\broadmap\b|\bguide\b|\bstatistics\b|\bevidence\b|\bproof\b|\bexplain\b)/i;

  if (hasAttachedFiles) {
    // When user uploads an exam/image/file, focus directly on solving/analyzing it unless they explicitly ask to search
    return /(ابحث|بحث\s+عن|جيب\s+لي\s+روابط|يوتيوب|مقطع|\bsearch\b|\byoutube\b)/i.test(trimmed);
  }

  return explicitSearchRegex.test(trimmed);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  );
}

function getFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

function resolveHttpsImageUrl(rawUrl: string | undefined, baseUrl: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== "https:" && resolved.protocol !== "http:") return null;
    if (isPrivateOrBlockedHostname(resolved.hostname)) return null;
    const lowerPath = resolved.pathname.toLowerCase();
    // Skip tiny icons/trackers/SVGs that rarely look good in a visual gallery
    if (
      lowerPath.endsWith(".svg") ||
      lowerPath.endsWith(".ico") ||
      lowerPath.includes("pixel") ||
      lowerPath.includes("spacer") ||
      lowerPath.includes("1x1")
    ) {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5500, maxBytes = 400_000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
      },
    });
    if (!resp.ok) return null;
    const text = await resp.text();
    return text.slice(0, maxBytes);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractMetaContent(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"),
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m?.[1]) return decodeHtmlEntities(m[1]);
    }
  }
  return "";
}

function detectTechHints(html: string): string[] {
  const hints = new Set<string>();
  const lower = html.toLowerCase();
  if (lower.includes("__next_data__") || lower.includes("/_next/")) hints.add("Next.js");
  if (lower.includes("react") || lower.includes("data-reactroot")) hints.add("React");
  if (lower.includes("tailwind") || lower.includes("tw-")) hints.add("Tailwind CSS");
  if (lower.includes("vite") || lower.includes("/@vite")) hints.add("Vite");
  if (lower.includes("wp-content") || lower.includes("wordpress")) hints.add("WordPress");
  if (lower.includes("shopify")) hints.add("Shopify");
  if (lower.includes("cloudflare")) hints.add("Cloudflare");
  if (lower.includes("vue") || lower.includes("__nuxt__")) hints.add("Vue / Nuxt");
  if (lower.includes("svelte")) hints.add("Svelte");
  if (lower.includes("bootstrap")) hints.add("Bootstrap");
  return Array.from(hints).slice(0, 6);
}

export async function analyzeWebsiteUrl(
  rawUrl: string,
  language: "ar" | "en"
): Promise<WebResearchResult | null> {
  const parsed = safeParsePublicUrl(rawUrl);
  if (!parsed) return null;

  const url = parsed.toString();
  const domain = parsed.hostname.replace(/^www\./, "");
  const favicon = getFaviconUrl(domain);
  const isEn = language === "en";

  const html = await fetchTextWithTimeout(url, 6000, 450_000);

  let title = domain;
  let description = "";
  const headings: string[] = [];
  const extractedImages: ResearchImage[] = [];
  let techHints: string[] = [];
  let bodyExcerpt = "";

  if (html) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const ogTitle = extractMetaContent(html, ["og:title", "twitter:title"]);
    title = ogTitle || (titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]) : domain) || domain;

    description = extractMetaContent(html, ["og:description", "description", "twitter:description"]);
    techHints = detectTechHints(html);

    // Extract headings (h1, h2)
    const headingRegex = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi;
    let hm: RegExpExecArray | null;
    while ((hm = headingRegex.exec(html)) !== null && headings.length < 8) {
      const cleaned = stripHtml(hm[1]).slice(0, 110);
      if (cleaned.length >= 3 && !headings.includes(cleaned)) {
        headings.push(cleaned);
      }
    }

    // Extract OG / Twitter preview images
    const ogImg = resolveHttpsImageUrl(extractMetaContent(html, ["og:image", "twitter:image"]), url);
    if (ogImg) {
      extractedImages.push({
        url: ogImg,
        title,
        sourceUrl: url,
        label: isEn ? "Featured Preview" : "الصورة الرئيسية للموقع",
      });
    }

    // Extract up to 14 notable in-page images (src, data-src, srcset)
    const imgRegex = /<img[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>/gi;
    let im: RegExpExecArray | null;
    const seenUrls = new Set<string>(extractedImages.map((i) => i.url));
    while ((im = imgRegex.exec(html)) !== null && extractedImages.length < 14) {
      const candidate = resolveHttpsImageUrl(im[1], url);
      if (candidate && !seenUrls.has(candidate)) {
        seenUrls.add(candidate);
        const altMatch = im[0].match(/alt=["']([^"']+)["']/i);
        extractedImages.push({
          url: candidate,
          title: altMatch?.[1] ? decodeHtmlEntities(altMatch[1]).slice(0, 80) : domain,
          sourceUrl: url,
          label: altMatch?.[1]
            ? decodeHtmlEntities(altMatch[1]).slice(0, 38)
            : isEn
            ? `Page Visual #${extractedImages.length + 1}`
            : `لقطة من الموقع #${extractedImages.length + 1}`,
        });
      }
    }

    // Also discover up to 5 internal subpage links on the same domain for extra real-page screenshots
    const internalSubpages: Array<{ url: string; label: string }> = [];
    const seenSubpages = new Set<string>([url.replace(/\/$/, "")]);
    const anchorRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am: RegExpExecArray | null;
    while ((am = anchorRegex.exec(html)) !== null && internalSubpages.length < 6) {
      try {
        const resolved = new URL(am[1].trim(), url);
        const norm = resolved.toString().replace(/\/$/, "");
        if (
          resolved.hostname === parsed.hostname &&
          (resolved.protocol === "https:" || resolved.protocol === "http:") &&
          !seenSubpages.has(norm) &&
          !/\.(pdf|zip|png|jpg|jpeg|gif|svg|css|js|xml|json|ico|mp4|mp3)$/i.test(resolved.pathname) &&
          resolved.pathname !== "/" &&
          resolved.pathname.length <= 60
        ) {
          seenSubpages.add(norm);
          const linkText = stripHtml(am[2]).slice(0, 32) || resolved.pathname;
          internalSubpages.push({ url: resolved.toString(), label: linkText });
        }
      } catch {
        // ignore invalid href
      }
    }

    // Clean body text for LLM understanding
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    bodyExcerpt = stripHtml(bodyMatch ? bodyMatch[1] : html).slice(0, 2600);

    // Attach internal subpage live screenshots after extracting them
    for (const sub of internalSubpages) {
      const encSub = encodeURIComponent(sub.url);
      extractedImages.push({
        url: `https://api.microlink.io/?url=${encSub}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=800`,
        title: `${title} — ${sub.label}`,
        sourceUrl: sub.url,
        label: isEn ? `Page: ${sub.label}` : `صفحة: ${sub.label}`,
      });
    }
  }

  // Multi-angle live headless-Chrome PNG screenshots via Microlink (up to 20 total views/images)
  const encodedUrl = encodeURIComponent(url);
  const baseAngles: ResearchImage[] = [
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1440&viewport.height=900`,
      title: `${title} — ${isEn ? "Desktop Widescreen View" : "الواجهة الرئيسية (شاشة عريضة)"}`,
      sourceUrl: url,
      label: isEn ? "Desktop Widescreen" : "الواجهة الرئيسية (كمبيوتر)",
    },
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&screenshot.fullPage=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=800`,
      title: `${title} — ${isEn ? "Full Page Screenshot" : "صورة كاملة للموقع"}`,
      sourceUrl: url,
      label: isEn ? "Full Page Screenshot" : "صورة كاملة للموقع",
    },
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=390&viewport.height=844&viewport.isMobile=true`,
      title: `${title} — ${isEn ? "Mobile View" : "زاوية عرض الجوال"}`,
      sourceUrl: url,
      label: isEn ? "Mobile View" : "زاوية عرض الجوال",
    },
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=768&viewport.height=1024`,
      title: `${title} — ${isEn ? "Tablet / iPad View" : "زاوية التابلت والآيباد"}`,
      sourceUrl: url,
      label: isEn ? "Tablet View" : "زاوية التابلت والآيباد",
    },
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=720`,
      title: `${title} — ${isEn ? "Laptop HD View" : "عرض اللابتوب HD"}`,
      sourceUrl: url,
      label: isEn ? "Laptop HD View" : "عرض اللابتوب HD",
    },
    {
      url: `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&screenshot.fullPage=true&meta=false&embed=screenshot.url&viewport.width=390&viewport.height=844&viewport.isMobile=true`,
      title: `${title} — ${isEn ? "Full Mobile Page" : "صورة كاملة للجوال"}`,
      sourceUrl: url,
      label: isEn ? "Full Mobile Page" : "صورة كاملة للجوال",
    },
  ];

  const allVisuals: ResearchImage[] = [];
  const seenFinal = new Set<string>();
  for (const item of [...baseAngles, ...extractedImages]) {
    if (!seenFinal.has(item.url) && allVisuals.length < 20) {
      seenFinal.add(item.url);
      allVisuals.push(item);
    }
  }

  const source: ResearchSource = {
    title,
    url,
    domain,
    snippet: description || bodyExcerpt.slice(0, 220) || url,
    favicon,
    image: extractedImages[0]?.url || allVisuals[0]?.url,
  };

  const payload: WebResearchPayload = {
    mode: "url",
    query: url,
    sources: [source],
    images: allVisuals,
    website: {
      url,
      domain,
      title,
      description,
      favicon,
      screenshots: allVisuals,
      headings,
      techHints,
    },
  };

  const promptContext = isEn
    ? `\n\n🌐 [Live Website Inspection Data for ${url}]:\n- Title: ${title}\n- Domain: ${domain}\n- Description: ${description || "N/A"}\n- Detected Tech: ${techHints.length ? techHints.join(", ") : "Standard Web"}\n- Main Headings: ${headings.length ? headings.join(" | ") : "N/A"}\n- Page Content Excerpt: ${bodyExcerpt || "Unable to fetch full HTML; analyze based on domain and metadata."}\n\n[Instruction]: Live visual screenshots (Desktop, Extended Sections, Mobile) and site images are already displayed above your response. Provide a well-structured, professional breakdown covering: (1) What this website is & its core purpose/benefit, (2) Key features & target audience, (3) UI/UX & technical highlights, and (4) Practical takeaways.\n`
    : `\n\n🌐 [بيانات الفحص المباشر للموقع ${url}]:\n- عنوان الموقع: ${title}\n- النطاق (Domain): ${domain}\n- الوصف: ${description || "غير متوفر"}\n- التقنيات المكتشفة: ${techHints.length ? techHints.join("، ") : "ويب قياسي"}\n- أبرز العناوين داخل الصفحة: ${headings.length ? headings.join(" | ") : "غير متوفر"}\n- مقتطف من محتوى الصفحة: ${bodyExcerpt || "تعذّر سحب النص الكامل؛ قدّم تحليلاً احترافياً بناءً على الرابط والمعلومات المتاحة."}\n\n[توجيه مهم]: تم بالفعل عرض صور حقيقية للموقع من عدة زوايا (واجهة الكمبيوتر، نظرة موسّعة للأقسام، زاوية الجوال، وصور الصفحة) فوق ردك. قدّم تحليلاً احترافياً ومنظماً يشمل: (1) ما هو هذا الموقع وما فائدته الأساسية؟ (2) أهم المميزات والخدمات التي يقدمها، (3) لمن يُنصح به ونقاط قوته، (4) خلاصة عملية مفيدة.\n`;

  return { payload, promptContext };
}

async function fetchDuckDuckGoSources(query: string): Promise<ResearchSource[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const html = await fetchTextWithTimeout(url, 5000, 300_000);
  if (!html) return [];

  const sources: ResearchSource[] = [];
  const blockRegex = /<div class="result results_links[\s\S]*?<div class="clear"><\/div>/gi;
  const blocks = html.match(blockRegex) || [];

  for (const block of blocks) {
    if (sources.length >= 6) break;
    const linkMatch = block.match(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    let rawHref = decodeHtmlEntities(linkMatch[1]);
    // DuckDuckGo wraps external links in //duckduckgo.com/l/?uddg=<encoded>
    if (rawHref.includes("uddg=")) {
      try {
        const wrapped = new URL(rawHref.startsWith("//") ? `https:${rawHref}` : rawHref);
        const uddg = wrapped.searchParams.get("uddg");
        if (uddg) rawHref = uddg;
      } catch {
        // ignore
      }
    }

    const parsed = safeParsePublicUrl(rawHref);
    if (!parsed) continue;

    const title = stripHtml(linkMatch[2]).slice(0, 120);
    const snippetMatch = block.match(/<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i);
    const snippet = snippetMatch ? stripHtml(snippetMatch[1]).slice(0, 240) : "";
    const domain = parsed.hostname.replace(/^www\./, "");

    if (!title || sources.some((s) => s.url === parsed.toString())) continue;

    sources.push({
      title,
      url: parsed.toString(),
      domain,
      snippet,
      favicon: getFaviconUrl(domain),
    });
  }

  return sources;
}

async function fetchWikimediaVisualsAndSummary(
  query: string,
  language: "ar" | "en"
): Promise<{ images: ResearchImage[]; sources: ResearchSource[] }> {
  const images: ResearchImage[] = [];
  const sources: ResearchSource[] = [];
  const wikiHosts = language === "ar" ? ["ar.wikipedia.org", "en.wikipedia.org"] : ["en.wikipedia.org"];

  const tasks = wikiHosts.map(async (host) => {
    const apiUrl = `https://${host}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=8&prop=pageimages|extracts|info&inprop=url&pithumbsize=640&exintro=1&explaintext=1&exsentences=5&format=json&origin=*`;
    const raw = await fetchTextWithTimeout(apiUrl, 4500, 120_000);
    if (!raw) return;
    try {
      const json = JSON.parse(raw);
      const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
      for (const p of pages as any[]) {
        const pageUrl = typeof p.fullurl === "string" ? p.fullurl : "";
        const thumbUrl = typeof p.thumbnail?.source === "string" ? p.thumbnail.source : "";
        const title = typeof p.title === "string" ? p.title : "";
        const extract = typeof p.extract === "string" ? p.extract.slice(0, 220) : "";

        if (thumbUrl && !images.some((img) => img.url === thumbUrl)) {
          images.push({
            url: thumbUrl,
            title,
            sourceUrl: pageUrl || `https://${host}`,
            label: host.startsWith("ar.") ? "ويكيبيديا" : "Wikipedia",
          });
        }
        if (pageUrl && title && sources.length < 3 && !sources.some((s) => s.url === pageUrl)) {
          sources.push({
            title,
            url: pageUrl,
            domain: host,
            snippet: extract || title,
            favicon: getFaviconUrl(host),
            image: thumbUrl || undefined,
          });
        }
      }
    } catch {
      // ignore parse error
    }
  });

  // Also query Wikimedia Commons for high-resolution photos matching the query
  const commonsTask = (async () => {
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=14&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json&origin=*`;
    const raw = await fetchTextWithTimeout(commonsUrl, 4500, 120_000);
    if (!raw) return;
    try {
      const json = JSON.parse(raw);
      const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
      for (const p of pages as any[]) {
        const info = Array.isArray(p.imageinfo) ? p.imageinfo[0] : null;
        const mime = String(info?.mime || "");
        if (!mime.startsWith("image/") || mime.includes("svg") || mime.includes("tiff")) continue;
        const imgUrl = info?.thumburl || info?.url;
        if (typeof imgUrl === "string" && !images.some((img) => img.url === imgUrl)) {
          const cleanTitle = String(p.title || "")
            .replace(/^File:/i, "")
            .replace(/\.[a-z0-9]+$/i, "")
            .replace(/_/g, " ")
            .slice(0, 70);
          images.push({
            url: imgUrl,
            title: cleanTitle,
            sourceUrl: info?.descriptionurl || "https://commons.wikimedia.org",
            label: "Wikimedia",
          });
        }
      }
    } catch {
      // ignore
    }
  })();

  await Promise.allSettled([...tasks, commonsTask]);
  return { images: images.slice(0, 20), sources };
}

async function enrichSourcesWithOgImages(sources: ResearchSource[]): Promise<void> {
  const targets = sources.filter((s) => !s.image).slice(0, 6);
  await Promise.allSettled(
    targets.map(async (source) => {
      // 1. Instant crisp YouTube thumbnail if source is a YouTube video
      const ytId = extractYouTubeVideoId(source.url);
      if (ytId) {
        source.image = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        return;
      }

      // 2. Official TikTok oEmbed thumbnail if source is a TikTok video
      if (/tiktok\.com\/.+\/video\//i.test(source.url)) {
        const oembedRaw = await fetchTextWithTimeout(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(source.url)}`,
          2800,
          30_000
        );
        if (oembedRaw) {
          try {
            const parsed = JSON.parse(oembedRaw);
            if (typeof parsed.thumbnail_url === "string" && parsed.thumbnail_url.startsWith("https://")) {
              source.image = parsed.thumbnail_url;
              return;
            }
          } catch {
            // ignore
          }
        }
      }

      // 3. Direct OpenGraph / Twitter image extraction
      const html = await fetchTextWithTimeout(source.url, 2600, 80_000);
      if (html) {
        const ogImg = resolveHttpsImageUrl(
          extractMetaContent(html, ["og:image", "twitter:image"]),
          source.url
        );
        if (ogImg) {
          source.image = ogImg;
          return;
        }
      }

      // 4. Guarantee crisp live visual preview thumbnail via Microlink
      source.image = `https://api.microlink.io/?url=${encodeURIComponent(
        source.url
      )}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=960&viewport.height=540`;
    })
  );
}

async function fetchBingImages(query: string, maxImages = 12): Promise<ResearchImage[]> {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`;
  const html = await fetchTextWithTimeout(url, 4500, 450_000);
  if (!html) return [];

  const images: ResearchImage[] = [];
  const seen = new Set<string>();
  const mRegex = /m="([^"]*murl[^"]*)"/gi;
  let m: RegExpExecArray | null;
  while ((m = mRegex.exec(html)) !== null && images.length < maxImages) {
    try {
      const decoded = decodeHtmlEntities(m[1]);
      const parsed = JSON.parse(decoded);
      const imgUrl = typeof parsed?.murl === "string" ? parsed.murl.trim() : "";
      const pageUrl = typeof parsed?.purl === "string" ? parsed.purl.trim() : "";
      const title = typeof parsed?.t === "string" ? parsed.t.trim().slice(0, 90) : query;
      if (
        !imgUrl ||
        !imgUrl.startsWith("https://") ||
        seen.has(imgUrl) ||
        /\.(svg|ico|gif)(\?|$)/i.test(imgUrl)
      ) {
        continue;
      }
      seen.add(imgUrl);
      let domainLabel = "Web";
      try {
        domainLabel = new URL(pageUrl || imgUrl).hostname.replace(/^www\./, "");
      } catch {}
      images.push({
        url: imgUrl,
        title: title || query,
        sourceUrl: pageUrl || imgUrl,
        label: domainLabel,
      });
    } catch {
      // ignore malformed attribute
    }
  }
  return images;
}

export async function performWebSearch(
  rawQuery: string,
  language: "ar" | "en"
): Promise<WebResearchResult | null> {
  const cleanedQuery = rawQuery
    .replace(/^(ابحث عن|بحث عن|دور لي على|جيب لي صور|عطني صور|عطني مصادر|عطني مقطع|فيديو عن|search for|find images of|search)\s+/i, "")
    .trim()
    .slice(0, 180);

  if (!cleanedQuery) return null;

  const isEn = language === "en";
  const wantsSingleLatestVideo = detectSingleLatestVideoIntent(rawQuery);

  // 🎯 Precision Mode: User specifically asked for ONE latest/newest video -> return ONLY the #1 newest video cleanly!
  if (wantsSingleLatestVideo) {
    const latestVideos = await fetchYouTubeVideos(cleanedQuery, {
      sortByLatest: true,
      maxResults: 1,
      language,
    });
    if (latestVideos.length > 0) {
      const top = latestVideos[0];
      const payload: WebResearchPayload = {
        mode: "youtube",
        query: top.url,
        sources: [],
        images: (top.frames || [top.thumbnail]).map((f, idx) => ({
          url: f,
          title: top.title,
          sourceUrl: top.url,
          label: idx === 0 ? (isEn ? "Main Thumbnail" : "الغلاف الرئيسي") : isEn ? `Scene #${idx}` : `لقطة #${idx}`,
        })),
        videos: [top],
      };

      const promptContext = isEn
        ? `\n\n🎬 [Exact Latest YouTube Video Found]:\n- Title: ${top.title}\n- Uploaded: ${top.publishedTime || "Latest upload"}\n- URL: ${top.url}\n\n[Strict Focus Instruction]: The user asked specifically for ONE latest video. Its full player card, thumbnail, and scene frames are already displayed above. Reply concisely and directly about THIS EXACT video only — state its title, upload time, and link cleanly without listing unrelated items.\n`
        : `\n\n🎬 [أحدث مقطع يوتيوب تم العثور عليه بدقة]:\n- العنوان: ${top.title}\n- وقت النشر: ${top.publishedTime || "أحدث مقطع"}\n- الرابط: ${top.url}\n\n[توجيه تركيز صارم]: المستخدم طلب آخر مقطع واحد فقط بدقة. تم بالفعل عرض بطاقة هذا المقطع مع صورته ولقطاته ومشغل التشغيل فوق ردك. ركّز في ردك مباشرة وباختصار احترافي على هذا المقطع الواحد فقط (عنوانه، وقت نزوله، وملخص سريع له) بدون إضافة نتائج جانبية غير مطلوبة.\n`;

      return { payload, promptContext };
    }
  }

  const [ddgSources, wikiData, bingImages, primaryYtVideos] = await Promise.all([
    fetchDuckDuckGoSources(cleanedQuery),
    fetchWikimediaVisualsAndSummary(cleanedQuery, language),
    fetchBingImages(cleanedQuery, 12),
    fetchYouTubeVideos(cleanedQuery, { sortByLatest: false, maxResults: 6, language }),
  ]);

  // Guarantee explanatory/tutorial YouTube videos on EVERY search!
  let ytVideos = [...primaryYtVideos];
  if (ytVideos.length < 3) {
    const explainerQuery = isEn ? `${cleanedQuery} explained tutorial` : `${cleanedQuery} شرح توضيحي`;
    const extraVideos = await fetchYouTubeVideos(explainerQuery, {
      sortByLatest: false,
      maxResults: 6,
      language,
    });
    for (const v of extraVideos) {
      if (!ytVideos.some((x) => x.videoId === v.videoId) && ytVideos.length < 6) {
        ytVideos.push(v);
      }
    }
  }

  const combinedSources: ResearchSource[] = [];
  for (const src of [...ddgSources, ...wikiData.sources]) {
    if (!combinedSources.some((s) => s.url === src.url) && combinedSources.length < 6) {
      combinedSources.push(src);
    }
  }

  // Enrich all sources with real og:image or live screenshot preview thumbnails
  await enrichSourcesWithOgImages(combinedSources);

  // Merge images from Bing + Wikimedia + source OG images + YouTube HD thumbnails (up to 20)
  const combinedImages: ResearchImage[] = [];
  const seenImg = new Set<string>();
  for (const img of [...bingImages, ...wikiData.images]) {
    if (!seenImg.has(img.url) && combinedImages.length < 20) {
      seenImg.add(img.url);
      combinedImages.push(img);
    }
  }
  for (const src of combinedSources) {
    if (src.image && !src.image.includes("api.microlink.io") && !seenImg.has(src.image) && combinedImages.length < 20) {
      seenImg.add(src.image);
      combinedImages.push({
        url: src.image,
        title: src.title,
        sourceUrl: src.url,
        label: src.domain,
      });
    }
  }
  if (combinedImages.length < 4) {
    for (const vid of ytVideos) {
      if (vid.thumbnail && !seenImg.has(vid.thumbnail) && combinedImages.length < 12) {
        seenImg.add(vid.thumbnail);
        combinedImages.push({
          url: vid.thumbnail,
          title: vid.title,
          sourceUrl: vid.url,
          label: "YouTube",
        });
      }
    }
  }

  if (combinedSources.length === 0 && combinedImages.length === 0 && ytVideos.length === 0) {
    return null;
  }

  const sourcesText = combinedSources
    .map(
      (s, i) =>
        `[${i + 1}] ${s.title} (${s.domain})\nURL: ${s.url}\nSnippet: ${s.snippet || "N/A"}`
    )
    .join("\n\n");

  const videosText = ytVideos.length
    ? "\n\n🎬 [Related YouTube Videos]:\n" +
      ytVideos.map((v, i) => `YT-${i + 1}: ${v.title} (${v.url})`).join("\n")
    : "";

  const payload: WebResearchPayload = {
    mode: "search",
    query: cleanedQuery,
    sources: combinedSources,
    images: combinedImages,
    videos: ytVideos,
  };

  const promptContext = isEn
    ? `\n\n🔎 [Live Web Search & Knowledge Results for "${cleanedQuery}"]:\n${sourcesText}${videosText}\n\n[Instruction]: Visual images, YouTube video cards, and interactive source cards with links are already displayed above your response. Synthesize a deep, accurate, encyclopedic answer using these live sources, and reference source numbers like [1], [2] where helpful.\n`
    : `\n\n🔎 [نتائج البحث والمعرفة المباشرة من الويب حول "${cleanedQuery}"]:\n${sourcesText}${videosText}\n\n[توجيه مهم]: تم بالفعل عرض الصور ومقاطع اليوتيوب وبطاقات المصادر والروابط التفاعلية فوق ردك. قدّم إجابة غنية، دقيقة، وموسوعية ومنظمة اعتماداً على هذه المصادر الحية مع الإشارة لأرقام المصادر مثل [1] و [2] عند الحاجة.\n`;

  return { payload, promptContext };
}

export async function runWebResearch(
  userText: string,
  options: { forceSearch?: boolean; language: "ar" | "en" }
): Promise<WebResearchResult | null> {
  const detectedUrl = extractFirstPublicUrl(userText);
  if (detectedUrl) {
    const ytId = extractYouTubeVideoId(detectedUrl);
    if (ytId) {
      return analyzeYouTubeUrl(detectedUrl, ytId, options.language);
    }
    return analyzeWebsiteUrl(detectedUrl, options.language);
  }

  if (options.forceSearch || shouldAutoRunWebSearch(userText)) {
    return performWebSearch(userText, options.language);
  }

  return null;
}
