// Ultra-Fast Parallel Full-Platform Live DOM Translator for FGOM21 AI (All 12 World Languages)
import { getSavedWorldLanguage } from "../data/languages";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "SVG", "NOSCRIPT", "TEXTAREA"]);
const originalTextMap = new WeakMap<Text, string>();
const translatedLangMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLElement, string>();

// Fast in-memory dictionary cache (0ms repeat switching!)
const memCache = new Map<string, Record<string, string>>();
const saveTimers = new Map<string, number>();

let activeTargetLang = "ar";
let generationId = 0;
let observer: MutationObserver | null = null;
let scheduleTimer: number | null = null;
let activeController: AbortController | null = null;
let inFlight = false;
let pendingRerun = false;

function getLocalCache(lang: string): Record<string, string> {
  const hit = memCache.get(lang);
  if (hit) return hit;
  try {
    const raw = localStorage.getItem(`fgom21_i18n_v2_${lang}`);
    const parsed = raw ? JSON.parse(raw) : {};
    memCache.set(lang, parsed);
    return parsed;
  } catch {
    const empty: Record<string, string> = {};
    memCache.set(lang, empty);
    return empty;
  }
}

function saveLocalCache(lang: string, cache: Record<string, string>) {
  memCache.set(lang, cache);
  const existing = saveTimers.get(lang);
  if (existing) window.clearTimeout(existing);
  const t = window.setTimeout(() => {
    saveTimers.delete(lang);
    try {
      const keys = Object.keys(cache);
      if (keys.length > 900) {
        const trimmed: Record<string, string> = {};
        for (const k of keys.slice(-700)) trimmed[k] = cache[k];
        memCache.set(lang, trimmed);
        localStorage.setItem(`fgom21_i18n_v2_${lang}`, JSON.stringify(trimmed));
        return;
      }
      localStorage.setItem(`fgom21_i18n_v2_${lang}`, JSON.stringify(cache));
    } catch {}
  }, 250);
  saveTimers.set(lang, t);
}

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.getAttribute("data-no-translate") === "true") return true;
    if (cur.classList.contains("notranslate")) return true;
    cur = cur.parentElement;
  }
  return false;
}

function isTranslatableString(str: string): boolean {
  const s = str.trim();
  if (s.length < 2 || s.length > 280) return false;
  if (/^[\d\s.%+\-:/()[\]@#&$*•·—–!?]+$/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return false;
  if (/^(FGOM21(\s*AI|\s*OS|\s*Studio)?|GitHub|Reddit|Hacker News|Polymarket|DEV\.to|arXiv|Stack Overflow|Wikipedia|VS Code|n8n|JSON|Markdown|PDF|API|URL|DNS|SSL|TLS|HTTP|HTML|CSS|React|TypeScript|Node\.js|Vite|Docker|Tailwind CSS v4)$/i.test(s)) {
    return false;
  }
  return true;
}

function restoreOriginals() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const t = node as Text;
    const orig = originalTextMap.get(t);
    if (orig !== undefined && t.nodeValue !== orig) {
      t.nodeValue = orig;
    }
    translatedLangMap.delete(t);
  }
  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[placeholder], textarea[placeholder]").forEach((el) => {
    const orig = originalPlaceholderMap.get(el);
    if (orig !== undefined && el.placeholder !== orig) {
      el.placeholder = orig;
    }
  });
}

async function runTranslationPass() {
  const myGen = generationId;
  const lang = activeTargetLang;

  if (lang === "ar" || lang === "en") {
    restoreOriginals();
    return;
  }

  if (inFlight) {
    pendingRerun = true;
    return;
  }

  inFlight = true;
  pendingRerun = false;
  const controller = new AbortController();
  activeController = controller;

  try {
    const cache = getLocalCache(lang);
    const textTargets: Array<{ node: Text; orig: string }> = [];
    const phTargets: Array<{ el: HTMLInputElement | HTMLTextAreaElement; orig: string }> = [];
    const toFetchSet = new Set<string>();

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const t = node as Text;
      if (shouldSkipElement(t.parentElement)) continue;

      const currentVal = t.nodeValue || "";
      let orig = originalTextMap.get(t);
      const prevLang = translatedLangMap.get(t);

      if (orig === undefined || (!prevLang && currentVal !== orig)) {
        if (!isTranslatableString(currentVal)) continue;
        orig = currentVal;
        originalTextMap.set(t, orig);
      }

      const trimmed = orig.trim();
      if (!isTranslatableString(trimmed)) continue;

      if (cache[trimmed]) {
        const leading = orig.match(/^\s*/)?.[0] || "";
        const trailing = orig.match(/\s*$/)?.[0] || "";
        const nextVal = `${leading}${cache[trimmed]}${trailing}`;
        if (t.nodeValue !== nextVal) t.nodeValue = nextVal;
        translatedLangMap.set(t, lang);
      } else {
        textTargets.push({ node: t, orig });
        toFetchSet.add(trimmed);
      }
    }

    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[placeholder], textarea[placeholder]").forEach((el) => {
      if (shouldSkipElement(el)) return;
      let orig = originalPlaceholderMap.get(el);
      if (orig === undefined) {
        if (!isTranslatableString(el.placeholder)) return;
        orig = el.placeholder;
        originalPlaceholderMap.set(el, orig);
      }
      const trimmed = orig.trim();
      if (!isTranslatableString(trimmed)) return;
      if (cache[trimmed]) {
        if (el.placeholder !== cache[trimmed]) el.placeholder = cache[trimmed];
      } else {
        phTargets.push({ el, orig });
        toFetchSet.add(trimmed);
      }
    });

    const missingAll = Array.from(toFetchSet);
    if (missingAll.length === 0) {
      return;
    }

    // Send ALL chunks (up to 120 strings per batch) in PARALLEL for instant switching!
    const batches: string[][] = [];
    for (let offset = 0; offset < missingAll.length; offset += 120) {
      batches.push(missingAll.slice(offset, offset + 120));
    }

    await Promise.all(
      batches.map(async (chunk) => {
        if (myGen !== generationId || lang !== activeTargetLang) return;
        const r = await fetch("/api/translate/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target: lang, texts: chunk }),
          signal: controller.signal,
        });
        if (!r.ok || myGen !== generationId || lang !== activeTargetLang) return;
        const data = await r.json().catch(() => ({}));
        const translated: string[] = Array.isArray(data?.translations) ? data.translations : [];
        chunk.forEach((src, i) => {
          if (translated[i]) cache[src] = translated[i];
        });
      })
    );

    if (myGen !== generationId || lang !== activeTargetLang) return;
    saveLocalCache(lang, cache);

    // Apply all translated nodes in a single paint frame
    textTargets.forEach(({ node: t, orig }) => {
      const tr = cache[orig.trim()];
      if (tr) {
        const leading = orig.match(/^\s*/)?.[0] || "";
        const trailing = orig.match(/\s*$/)?.[0] || "";
        t.nodeValue = `${leading}${tr}${trailing}`;
        translatedLangMap.set(t, lang);
      }
    });
    phTargets.forEach(({ el, orig }) => {
      const tr = cache[orig.trim()];
      if (tr) el.placeholder = tr;
    });
  } catch {
    // Aborted or network issue — silent
  } finally {
    if (activeController === controller) activeController = null;
    inFlight = false;
    if (pendingRerun && activeTargetLang !== "ar" && activeTargetLang !== "en") {
      pendingRerun = false;
      schedulePass(40);
    }
  }
}

function schedulePass(delayMs = 20) {
  if (scheduleTimer !== null) window.clearTimeout(scheduleTimer);
  scheduleTimer = window.setTimeout(() => {
    scheduleTimer = null;
    runTranslationPass();
  }, delayMs);
}

export function initAutoDomTranslator() {
  if (typeof window === "undefined" || observer) return;
  activeTargetLang = getSavedWorldLanguage() || "ar";

  window.addEventListener("fgom21:lang-changed", (e: Event) => {
    const next = String((e as CustomEvent).detail || getSavedWorldLanguage() || "ar").toLowerCase();
    generationId += 1;
    if (activeController) {
      activeController.abort();
      activeController = null;
      inFlight = false;
    }
    activeTargetLang = next;
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    restoreOriginals();
    if (next !== "ar" && next !== "en") {
      // Run on the very next animation frame after React renders (instant!)
      requestAnimationFrame(() => schedulePass(16));
    }
  });

  observer = new MutationObserver(() => {
    if (activeTargetLang !== "ar" && activeTargetLang !== "en") {
      if (inFlight) {
        pendingRerun = true;
      } else {
        schedulePass(50);
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  if (activeTargetLang !== "ar" && activeTargetLang !== "en") {
    requestAnimationFrame(() => schedulePass(30));
  }
}
