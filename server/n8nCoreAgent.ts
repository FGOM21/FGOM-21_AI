const DEFAULT_N8N_CORE_AGENT_WEBHOOK =
  "https://fgom.app.n8n.cloud/webhook-test/fgom21-core-kill";

export interface N8nCoreAgentRequest {
  prompt: string;
  action?: string;
  source?: "live_brain" | "device_control" | "chat" | "api";
  language?: string;
  context?: Record<string, any>;
}

export interface N8nCoreAgentResult {
  ok: boolean;
  webhookUsed: string;
  statusCode: number;
  reply: string;
  data?: any;
  error?: string;
  usedFallbackProd?: boolean;
}

export function getN8nCoreAgentWebhookUrl(): string {
  return process.env.N8N_CORE_AGENT_WEBHOOK?.trim() || DEFAULT_N8N_CORE_AGENT_WEBHOOK;
}

function extractAgentReplyText(data: any, rawText: string): string {
  if (!data) return rawText.trim();
  if (typeof data === "string") return data.trim();
  const candidates = [
    data.output,
    data.reply,
    data.response,
    data.message,
    data.text,
    data.result,
    data.answer,
    data.summary,
    Array.isArray(data) && data[0]
      ? data[0].output || data[0].reply || data[0].response || data[0].message || data[0].text
      : null,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  try {
    return JSON.stringify(data);
  } catch {
    return rawText.trim();
  }
}

async function postToWebhook(url: string, bodyObj: Record<string, any>, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
        "User-Agent": "FGOM21-AI-Core-Brain/3.0",
      },
      body: JSON.stringify(bodyObj),
      signal: controller.signal,
    });
    const rawText = await res.text().catch(() => "");
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, rawText, parsed };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls the FGOM21 n8n Core AI Agent Webhook (server-side, URL hidden from client).
 * Automatically falls back from /webhook-test/ to /webhook/ if test mode returns 404.
 */
export async function callN8nCoreAgent(
  req: N8nCoreAgentRequest,
  timeoutMs = 12000
): Promise<N8nCoreAgentResult> {
  const primaryUrl = getN8nCoreAgentWebhookUrl();
  const payload = {
    agent: "fgom21-core-kill",
    prompt: req.prompt,
    goal: req.prompt,
    message: req.prompt,
    action: req.action || "execute",
    source: req.source || "live_brain",
    language: req.language || "ar",
    context: req.context || {},
    timestamp: new Date().toISOString(),
  };

  try {
    const first = await postToWebhook(primaryUrl, payload, timeoutMs);
    if (first.ok) {
      return {
        ok: true,
        webhookUsed: primaryUrl,
        statusCode: first.status,
        reply: extractAgentReplyText(first.parsed, first.rawText) || "تم التنفيذ عبر وكيل n8n بنجاح.",
        data: first.parsed ?? first.rawText,
      };
    }

    // If /webhook-test/ returned 404 (n8n editor not currently listening), seamlessly try production /webhook/
    if (first.status === 404 && primaryUrl.includes("/webhook-test/")) {
      const prodUrl = primaryUrl.replace("/webhook-test/", "/webhook/");
      try {
        const second = await postToWebhook(prodUrl, payload, timeoutMs);
        if (second.ok) {
          return {
            ok: true,
            webhookUsed: prodUrl,
            statusCode: second.status,
            reply:
              extractAgentReplyText(second.parsed, second.rawText) ||
              "تم التنفيذ عبر وكيل n8n بنجاح.",
            data: second.parsed ?? second.rawText,
            usedFallbackProd: true,
          };
        }
      } catch {
        // Return primary status below
      }
    }

    return {
      ok: false,
      webhookUsed: primaryUrl,
      statusCode: first.status,
      reply: "",
      data: first.parsed ?? first.rawText,
      error: `n8n HTTP ${first.status}: ${(first.parsed?.message || first.rawText || "Webhook not active").slice(0, 180)}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      webhookUsed: primaryUrl,
      statusCode: 0,
      reply: "",
      error: err?.message || "فشل الاتصال بوكيل n8n السحابي.",
    };
  }
}

/**
 * Non-blocking fire-and-forget telemetry/sync for autonomous device control tasks
 * so desktop execution stays ultra-fast while keeping the n8n Core Agent updated.
 */
export function notifyN8nCoreAgentAsync(req: N8nCoreAgentRequest): void {
  callN8nCoreAgent(req, 5000).catch(() => {});
}
