import type { Context, Model, Api } from "@earendil-works/pi-ai";

// Preserve real ESM dynamic import() inside esbuild CJS output (pi-ai is ESM-only via exports.import)
const esmImport = new Function("specifier", "return import(specifier)") as <T = any>(specifier: string) => Promise<T>;

export interface PiCatalogModel {
  id: string;
  name: string;
  provider: string;
  reasoning: boolean;
  contextWindow: number;
  maxTokens: number;
  tag: string;
  tagEn: string;
}

export interface PiCatalogProvider {
  id: string;
  piProviderId: string;
  name: string;
  modelCount: number;
  defaultModel: string;
  models: PiCatalogModel[];
}

// Map FGOM21 UI provider IDs -> @earendil-works/pi-ai canonical provider IDs
export const FGOM_TO_PI_PROVIDER: Record<string, string> = {
  gemini: "google",
  google: "google",
  openai: "openai",
  anthropic: "anthropic",
  deepseek: "deepseek",
  groq: "groq",
  mistral: "mistral",
  openrouter: "openrouter",
  cloudflare: "cloudflare-workers-ai",
  xai: "xai",
  cerebras: "cerebras",
  nvidia: "nvidia",
};

const CURATED_PROVIDER_ORDER = [
  "gemini",
  "openai",
  "anthropic",
  "deepseek",
  "groq",
  "openrouter",
  "mistral",
  "xai",
  "cerebras",
  "nvidia",
];

let cachedRuntime: { version: string; collection: any } | null = null;

async function loadPiRuntime() {
  if (!cachedRuntime) {
    const [coreMod, allMod] = await Promise.all([
      esmImport("@earendil-works/pi-ai"),
      esmImport("@earendil-works/pi-ai/providers/all"),
    ]);
    cachedRuntime = {
      version: String(coreMod.PI_AI_VERSION || "1.12.0"),
      collection: allMod.builtinModels(),
    };
  }
  return cachedRuntime;
}

function formatContextTag(ctx: number): string {
  if (!ctx || ctx <= 0) return "";
  if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(ctx % 1_000_000 === 0 ? 0 : 1)}M`;
  return `${Math.round(ctx / 1000)}K`;
}

function scoreModelPriority(m: Model<Api>): number {
  const id = m.id.toLowerCase();
  let score = 0;
  if (id.includes("latest")) score += 35;
  if (id.includes("2.5") || id.includes("3.") || id.includes("4.5") || id.includes("4.6") || id.includes("5")) score += 30;
  if (id.includes("flash") || id.includes("sonnet") || id.includes("gpt-4o") || id.includes("gpt-5") || id.includes("deepseek") || id.includes("llama-3.3") || id.includes("codestral")) score += 25;
  if (m.reasoning) score += 10;
  if (id.includes("preview") || id.includes("exp")) score -= 4;
  if (id.includes("audio") || id.includes("tts") || id.includes("realtime") || id.includes("transcribe")) score -= 50;
  return score;
}

export async function getPiAiCatalog(): Promise<{
  engine: string;
  version: string;
  providers: Record<string, PiCatalogProvider>;
  totalModels: number;
}> {
  const { version, collection } = await loadPiRuntime();
  const providers: Record<string, PiCatalogProvider> = {};
  let totalModels = 0;

  for (const fgomId of CURATED_PROVIDER_ORDER) {
    const piId = FGOM_TO_PI_PROVIDER[fgomId];
    if (!piId) continue;
    const providerObj = collection.getProvider(piId);
    if (!providerObj) continue;

    let rawModels: readonly Model<Api>[] = [];
    try {
      rawModels = providerObj.getModels() || [];
    } catch {
      rawModels = [];
    }
    if (!rawModels.length) continue;

    const sorted = [...rawModels]
      .filter((m) => m && m.id && !/tts|whisper|embed|moderation|realtime|audio-preview/i.test(m.id))
      .sort((a, b) => scoreModelPriority(b) - scoreModelPriority(a))
      .slice(0, 28);

    const models: PiCatalogModel[] = sorted.map((m) => {
      const ctxLabel = formatContextTag(m.contextWindow);
      const tagEn = m.reasoning ? `Reasoning${ctxLabel ? ` • ${ctxLabel}` : ""}` : ctxLabel || "Fast";
      const tag = m.reasoning ? `تفكير${ctxLabel ? ` • ${ctxLabel}` : ""}` : ctxLabel || "سريع";
      return {
        id: m.id,
        name: m.name || m.id,
        provider: fgomId,
        reasoning: Boolean(m.reasoning),
        contextWindow: m.contextWindow || 0,
        maxTokens: m.maxTokens || 0,
        tag,
        tagEn,
      };
    });

    totalModels += models.length;
    providers[fgomId] = {
      id: fgomId,
      piProviderId: piId,
      name: providerObj.name || fgomId,
      modelCount: rawModels.length,
      defaultModel: models[0]?.id || "",
      models,
    };
  }

  return {
    engine: "@earendil-works/pi-ai",
    version,
    providers,
    totalModels,
  };
}

export async function resolvePiModel(fgomProvider: string, requestedModelId?: string): Promise<Model<Api> | null> {
  const piId = FGOM_TO_PI_PROVIDER[fgomProvider] || fgomProvider;
  const { collection } = await loadPiRuntime();

  if (requestedModelId) {
    const exact = collection.getModel(piId, requestedModelId);
    if (exact) return exact;
  }

  const providerObj = collection.getProvider(piId);
  if (!providerObj) return null;
  const all: readonly Model<Api>[] = providerObj.getModels();
  if (!all || !all.length) return null;

  if (requestedModelId) {
    const needle = requestedModelId.toLowerCase();
    const partial = all.find((m) => m.id.toLowerCase().includes(needle));
    if (partial) return partial;
  }

  const sorted = [...all].sort((a, b) => scoreModelPriority(b) - scoreModelPriority(a));
  return sorted[0] || all[0] || null;
}

export interface PiStreamParams {
  provider: string;
  modelId?: string;
  apiKey: string;
  systemPrompt: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  signal?: AbortSignal;
  onText: (chunk: string, modelLabel: string) => void;
  onThinking?: (chunk: string) => void;
}

export async function streamWithPiAi(params: PiStreamParams): Promise<{
  ok: boolean;
  sentAny: boolean;
  modelLabel: string;
  error?: string;
}> {
  const model = await resolvePiModel(params.provider, params.modelId);
  if (!model) {
    return {
      ok: false,
      sentAny: false,
      modelLabel: params.modelId || params.provider,
      error: `Model not found in pi-ai registry for provider "${params.provider}".`,
    };
  }

  const { collection } = await loadPiRuntime();
  const now = Date.now();
  const contextMessages: Context["messages"] = [];

  for (let i = 0; i < params.messages.length; i++) {
    const m = params.messages[i];
    const text = String(m?.content || "").trim();
    if (!text) continue;
    if (m.role === "assistant") {
      contextMessages.push({
        role: "assistant",
        content: [{ type: "text", text }],
        api: model.api,
        provider: model.provider,
        model: model.id,
        usage: {
          input: 0,
          output: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: "stop",
        timestamp: now - (params.messages.length - i) * 1000,
      });
    } else {
      contextMessages.push({
        role: "user",
        content: text,
        timestamp: now - (params.messages.length - i) * 1000,
      });
    }
  }

  const context: Context = {
    systemPrompt: params.systemPrompt,
    messages: contextMessages,
  };

  const modelLabel = `${model.name || model.id} (pi-ai • ${params.provider})`;
  let sentAny = false;

  const eventStream = collection.streamSimple(model, context, {
    apiKey: params.apiKey,
    temperature: params.temperature,
    signal: params.signal,
    headers:
      params.provider === "openrouter"
        ? {
            "HTTP-Referer": "https://fgom21ai.com",
            "X-Title": "FGOM21 AI",
          }
        : undefined,
  });

  for await (const event of eventStream) {
    if (params.signal?.aborted) break;
    if (event.type === "text_delta" && event.delta) {
      sentAny = true;
      params.onText(event.delta, modelLabel);
    } else if (event.type === "thinking_delta" && event.delta && params.onThinking) {
      params.onThinking(event.delta);
    } else if (event.type === "error") {
      const msg = event.error?.errorMessage || "Provider stream returned an error.";
      if (!sentAny) {
        return { ok: false, sentAny: false, modelLabel, error: msg };
      }
      break;
    }
  }

  return { ok: sentAny, sentAny, modelLabel };
}
