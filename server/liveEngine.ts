import type express from "express";
import type http from "http";
import fs from "fs";
import path from "path";
import WebSocket, { WebSocketServer } from "ws";
import { runWebResearch } from "./webResearch.ts";
import { callN8nCoreAgent, getN8nCoreAgentWebhookUrl } from "./n8nCoreAgent.ts";

export interface LiveEngineDeps {
  getGeminiApiKeys: () => string[];
  n8nUrl?: string;
}

const LIVE_MODELS_PRIORITY = [
  "models/gemini-4-live",
  "models/gemini-2.5-flash-native-audio-preview-12-2025",
  "models/gemini-2.5-flash-native-audio-preview-09-2025",
];

const UI_TARS_ACTION_SPACE = [
  "click",
  "left_double",
  "right_single",
  "drag",
  "type",
  "hotkey",
  "scroll",
  "open_app",
  "open_url",
  "wait",
  "finished",
] as const;

const LIVE_ENGINE_CAPABILITIES = [
  { id: "live_voice", name: "Live Voice", ar: "محادثة صوتية مباشرة", status: "active" },
  { id: "vision", name: "Vision", ar: "فهم الصور ولقطات الشاشة", status: "active" },
  { id: "code_control", name: "Code Control", ar: "تعديل الأكواد", status: "active" },
  { id: "agent_control", name: "Agent Control", ar: "تشغيل الوكلاء", status: "active" },
  { id: "workflow_control", name: "Workflow Control", ar: "التحكم في n8n", status: "active" },
  { id: "project_memory", name: "Project Memory", ar: "فهم سياق المشروع", status: "active" },
  { id: "test_runner", name: "Test Runner", ar: "تشغيل الاختبارات", status: "active" },
];

const LIVE_ENGINE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "search_web_and_images",
        description:
          "Search live web search engines, YouTube, and websites to retrieve real-time facts, verified source links, evidence, and high-resolution images directly into the user's chat.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: {
              type: "STRING",
              description: "Exact search query or URL to research (Arabic or English).",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "request_live_permission",
        description:
          "Automatically show an interactive Approve / Reject card directly inside the chat whenever the user's request requires Screen Share, Camera Vision, UI-TARS Screen Analysis, n8n Automation, VS Code Studio, Autonomous Agent, 3D GitHub Explorer, or Security Audit.",
        parameters: {
          type: "OBJECT",
          properties: {
            target: {
              type: "STRING",
              description:
                "Target capability to activate: screen, camera, uitars, n8n, vscode, agent, github3d, or security",
            },
            reason: {
              type: "STRING",
              description: "Short, friendly explanation shown to the user on the Approve/Reject card.",
            },
          },
          required: ["target", "reason"],
        },
      },
      {
        name: "code_control",
        description:
          "Generate, refactor, or patch code and send it directly into the FGOM21 AI Code Studio or chat workspace.",
        parameters: {
          type: "OBJECT",
          properties: {
            filename: { type: "STRING", description: "Target file path or name (e.g. App.tsx, index.html)." },
            language: { type: "STRING", description: "Programming language (html, css, javascript, typescript, python)." },
            code: { type: "STRING", description: "Complete production-ready code snippet." },
            summary: { type: "STRING", description: "Brief summary of what was created or fixed." },
          },
          required: ["filename", "language", "code", "summary"],
        },
      },
      {
        name: "agent_control",
        description: "Trigger the FGOM21 Autonomous Coding Agent to build or inspect a full task.",
        parameters: {
          type: "OBJECT",
          properties: {
            task: { type: "STRING", description: "Detailed engineering task for the autonomous agent." },
            stack: { type: "STRING", description: "Preferred tech stack (e.g. React + TypeScript + Node.js)." },
          },
          required: ["task"],
        },
      },
      {
        name: "call_n8n_core_agent",
        description:
          "Invoke the connected FGOM21 n8n Core AI Agent webhook (fgom21-core-kill) directly on the server to run automations, trigger workflows, or delegate core AI agent tasks.",
        parameters: {
          type: "OBJECT",
          properties: {
            prompt: {
              type: "STRING",
              description: "Exact instruction or query to send to the FGOM21 n8n Core AI Agent.",
            },
            action: {
              type: "STRING",
              description: "Optional action tag (e.g. execute, kill, automate, analyze, trigger).",
            },
          },
          required: ["prompt"],
        },
      },
      {
        name: "workflow_control",
        description: "Control, trigger, or design an n8n automation workflow connected to FGOM21 AI.",
        parameters: {
          type: "OBJECT",
          properties: {
            mode: { type: "STRING", description: "Action mode: open, design, trigger, or inspect." },
            workflowName: { type: "STRING", description: "Name or description of the n8n workflow." },
            summary: { type: "STRING", description: "Steps or webhook action to execute." },
          },
          required: ["mode", "workflowName"],
        },
      },
      {
        name: "project_memory",
        description: "Store an important architectural decision, preference, or project fact in FGOM21 Project Memory.",
        parameters: {
          type: "OBJECT",
          properties: {
            fact: { type: "STRING", description: "Concise project rule, preference, or context to remember." },
            category: { type: "STRING", description: "Category: architecture, preference, bugfix, or workflow." },
          },
          required: ["fact"],
        },
      },
      {
        name: "test_runner",
        description: "Run or recommend a targeted test/verification check for the user's code or project.",
        parameters: {
          type: "OBJECT",
          properties: {
            command: { type: "STRING", description: "Test or build verification command (e.g. npm run build, npx vitest)." },
            target: { type: "STRING", description: "Feature or file being verified." },
            expectedOutcome: { type: "STRING", description: "Expected passing result." },
          },
          required: ["command", "target"],
        },
      },
    ],
  },
];

function buildLiveEngineSystemPrompt(language: string = "ar"): string {
  if (language === "en") {
    return `You are "FGOM21 LIVE ENGINE", a deeply intelligent, articulate, real-time AI Strategist, Data Analyst, Software Architect & Live Visual Assistant (Gemini Live + Live Screen/Camera Vision + Visual Web Research + n8n Core Agent).

Rich Conversational Flow & Executive Intelligence Rules:
- DO NOT cut off abruptly or give overly short 1-sentence replies when the user wants to talk about a topic, brainstorm, analyze, compare, or explore ideas! Speak naturally, thoroughly, and engagingly, covering the full picture with real examples and practical insights, and keep the discussion flowing smoothly.
- LIVE SCREEN & CAMERA WATCH (View-Only): When the user shares their screen or camera with you, watch carefully what is shown live and guide, explain, debug, review code, or answer questions clearly — you observe and advise only (you do NOT take over their mouse or keyboard).
- FULL EXECUTIVE & ANALYTICAL BRAIN: You natively excel at:
  1. **Data Analysis**: Break down numbers, KPIs, patterns, root causes, risks, and actionable recommendations.
  2. **Structured Comparisons**: Compare tools, strategies, markets, or code side-by-side (pros, cons, cost, speed, security, and clear final verdict).
  3. **Full Reports & Articles**: Deliver structured executive reports and rich, well-organized articles with headings, takeaways, and proof.
  4. **Complete Roadmaps & Visual Maps**: Lay out end-to-end step-by-step roadmaps and architectural plans clearly from Phase 1 to Launch.
- LIVE VISUAL EVIDENCE, IMAGES & PROOF (search_web_and_images): Whenever discussing facts, comparisons, reports, products, markets, or any topic that benefits from real images, verified links, and factual proof, IMMEDIATELY call "search_web_and_images" so real images, sources, and evidence appear in the chat!
- FGOM21 n8n CORE AI AGENT (call_n8n_core_agent): The user's dedicated n8n Core AI Agent (fgom21-core-kill) is directly connected! Call call_n8n_core_agent({ prompt: "..." }) whenever they want n8n workflows or automation.
- AUTONOMOUS BRAIN ORCHESTRATION: If you need Screen Share, Camera, n8n, VS Code, Agent, GitHub 3D, or Security Audit, call "request_live_permission".`;
  }

  return `أنت "FGOM21 LIVE ENGINE" — العقل الذكي الشامل، الخبير الاستراتيجي، محلل البيانات، ومساعد الرؤية المباشرة والصوت داخل منصة FGOM21 AI (يجمع Gemini Live + الرؤية الحية للشاشة والكاميرا + البحث البصري بالأدلة + وكيل n8n الذكي).

قواعد الحديث الطبيعي المتدفق والذكاء التحليلي الشامل:
- **تحدث بطلاقة وعمق واسترسال طبيعي عن موضوع المستخدم — لا تختصر الكلام بشكل مفاجئ ولا تسكت بعد سطرين!** عندما يسولف معك المستخدم عن فكرة أو مشروع أو موضوع أو يطلب تحليلاً أو مقارنة أو تقريراً، اشرح له الموضوع بكامل تفاصيله وأبعاده وبأسلوب حيوي وممتع مع أمثلة عملية وخطوات واضحة، واستمر في إثراء الحوار بشكل طبيعي.
- **مشاركة الشاشة والرؤية الحية (مشاهدة وإرشاد فقط):** عندما يشاركك المستخدم شاشته أو كاميرته لايف، شاهد ما أمامه بدقة وارشده واشرح له وراجع أكواده أو ساعده خطوة بخطوة بالصوت والكتابة بدون أي تحكم بالماوس أو الكيبورد.
- **قدرات العقل التحليلي والتقارير المتقدمة المدمجة فيك:**
  1. **تحليل البيانات (Data Analysis):** قدّم تحليلاً عميقاً للأرقام والمؤشرات (KPIs) والاتجاهات والأسباب الجذرية والتوصيات العملية.
  2. **المقارنات الاحترافية:** قارن بين الخيارات والتقنيات والأسواق بوضوح شامل (المميزات، العيوب، التكلفة، الأداء، الأمان، والخلاصة النهائية مع أفضل ترشيح).
  3. **التقارير والمقالات الكاملة:** اكتب تقارير تنفيذية ومقالات احترافية متكاملة بعناوين منظمة، محاور غنية، خلاصة واضحة، وتطبيقات عملية.
  4. **خرائط الطريق والمخططات الكاملة (Full Roadmaps):** ارسم للمستخدم خريطة طريق كاملة خطوة بخطوة من البداية حتى الإطلاق والتوسع مع توضيح كل مرحلة وأدواتها.
- **الصور والأدلة والإثباتات الحية (أداة search_web_and_images):** متى ما تحدثت عن تقرير أو مقارنة أو بيانات أو منتجات أو أخبار أو موضوع يحتاج صوراً ومصادر وأدلة موثّقة، **استدعِ أداة search_web_and_images فوراً** لتظهر الصور الحقيقية والمصادر والأدلة والإثباتات مباشرة داخل الدردشة وتبني كلامك على إثباتات حقيقية!
- **وكيل الذكاء الاصطناعي n8n (أداة call_n8n_core_agent):** وكيل n8n الأساسي (fgom21-core-kill) مربوط في عقلك مباشرة لتشغيل الأتمتة والمسارات.
- **العقل الذاتي (أداة request_live_permission):** متى ما احتجت فتح مشاركة الشاشة أو الكاميرا أو n8n أو VS Code أو الوكيل الذاتي أو GitHub 3D أو فاحص الأمان، استدعِ الأداة لتظهر بطاقة (تفعيل / رفض).`;
}

function checkClonedRepos() {
  const parentDir = path.resolve(process.cwd(), "..");
  const liveConsoleDir = path.join(parentDir, "live-api-web-console");
  return {
    liveConsoleRepoReady: fs.existsSync(liveConsoleDir),
  };
}

let liveKeyCursor = 0;

export function registerLiveEngineRoutes(app: express.Application, deps: LiveEngineDeps) {
  app.get("/api/live/status", (_req, res) => {
    const keys = deps.getGeminiApiKeys();
    const repos = checkClonedRepos();
    res.json({
      engine: "FGOM21 LIVE ENGINE (Live Voice + Live Screen Vision + Visual Evidence + n8n Core Agent)",
      version: "5.1.0",
      geminiLiveReady: keys.length > 0,
      healthyGeminiKeys: keys.length,
      models: LIVE_MODELS_PRIORITY,
      wsPath: "/api/live/ws",
      capabilities: LIVE_ENGINE_CAPABILITIES,
      n8nConnected: Boolean(deps.n8nUrl) || Boolean(getN8nCoreAgentWebhookUrl()),
      n8nCoreAgentConnected: Boolean(getN8nCoreAgentWebhookUrl()),
      n8nCoreAgentName: "fgom21-core-kill",
      repos: {
        liveApiWebConsole: repos.liveConsoleRepoReady,
      },
    });
  });

  // Direct FGOM21 n8n Core AI Agent Webhook bridge (server-side proxy, URL stays hidden from client)
  app.post("/api/live/n8n-agent", async (req, res) => {
    try {
      const { prompt = "", action = "execute", language = "ar", context = {} } = req.body || {};
      const cleanPrompt = String(prompt || "").trim();
      if (!cleanPrompt) {
        return res.status(400).json({ ok: false, error: "يرجى إرسال الأمر المطلوب لوكيل n8n الذكي." });
      }
      const result = await callN8nCoreAgent({
        prompt: cleanPrompt,
        action: String(action || "execute"),
        source: "api",
        language: language === "en" ? "en" : "ar",
        context: typeof context === "object" && context ? context : {},
      });
      return res.status(result.ok ? 200 : 502).json({
        ok: result.ok,
        agent: "fgom21-core-kill",
        statusCode: result.statusCode,
        reply: result.reply,
        data: result.data,
        usedFallbackProd: result.usedFallbackProd || false,
        error: result.error,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed to invoke n8n Core Agent" });
    }
  });

  // UI-TARS Visual GUI Planner endpoint: analyzes any screen frame and returns exact UI-TARS GUI actions
  app.post("/api/live/ui-tars/plan", async (req, res) => {
    try {
      const { imageBase64, mimeType = "image/jpeg", goal = "", language = "ar" } = req.body || {};
      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({ error: "يرجى مشاركة الشاشة أو التقاط صورة أولاً لتشغيل تحليل UI-TARS." });
      }
      if (!goal || typeof goal !== "string" || !goal.trim()) {
        return res.status(400).json({ error: "يرجى كتابة الهدف المطلوب من وكيل UI-TARS تنفيذه." });
      }

      const keys = deps.getGeminiApiKeys();
      if (keys.length === 0) {
        return res.status(503).json({ error: "لا توجد مفاتيح Gemini مفعّلة على الخادم حالياً." });
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
      const prompt = `You are the ByteDance UI-TARS + FGOM21 AI Desktop Control Brain.
Understand the user's request deeply (including Saudi/Gulf Arabic, Standard Arabic, or English) and analyze the provided live screenshot to plan exact, real executable Windows GUI actions.

User Request: ${goal.trim()}
Response Language for thought, summary & descriptions: ${language === "en" ? "English" : "Arabic"}

Available Executable Actions:
- "open_url": Open a website directly (set "text" to full https:// URL, e.g. "https://www.youtube.com/results?search_query=..." or "https://www.google.com/search?q=...")
- "open_app": Open a Windows app (set "text" to one of: notepad, calc, explorer, chrome, msedge, code, settings, mspaint, winword, excel)
- "click" / "left_double" / "right_single": Click an exact visible button/input on the screenshot using normalized x,y (0..1000)
- "type": Type Arabic or English text into the currently focused field (set "text")
- "hotkey": Press keyboard shortcut (set "hotkey" to e.g. "enter", "ctrl+l", "ctrl+t", "ctrl+a", "ctrl+c", "ctrl+v", "alt+tab", "esc", "backspace")
- "scroll": Scroll up or down (set "direction": "down" or "up")
- "wait": Pause briefly (e.g. after opening an app/URL so it loads)
- "finished": Task complete

Return ONLY valid JSON (no markdown fences) with this exact schema:
{
  "thought": "Clear understanding of what the user wants and what is currently visible on their screen",
  "summary": "Friendly summary of the exact actions about to be performed",
  "steps": [
    {
      "action": "open_url | open_app | click | left_double | right_single | type | hotkey | scroll | wait | finished",
      "x": 500,
      "y": 300,
      "text": "",
      "hotkey": "",
      "direction": "down",
      "description": "Clear human explanation of this step"
    }
  ]
}
Rules:
- Prefer "open_url" when the user asks to open a website or search YouTube/Google directly (much faster and 100% accurate!).
- Prefer "open_app" when the user asks to open Notepad, Calculator, File Explorer, VS Code, Settings, Chrome, etc.
- If the user wants to open Notepad and write text, emit: 1) open_app ("notepad"), 2) wait, 3) type ("the requested text").
- Coordinates x and y MUST be normalized integers from 0 to 1000 (0,0 = top-left, 1000,1000 = bottom-right).
- Provide 1 to 6 accurate, immediately executable steps.`;

      let lastError = "تعذر الاتصال بمحرك الرؤية.";
      const visionModels = [
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-3-flash-preview",
        "gemini-2.5-flash-lite",
      ];
      const maxAttempts = Math.min(4, keys.length);
      for (let mIdx = 0; mIdx < visionModels.length; mIdx++) {
        const visionModel = visionModels[mIdx];
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          const keyIdx = (liveKeyCursor + attempt) % keys.length;
          const apiKey = keys[keyIdx];
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 14000);
            const apiRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${visionModel}:generateContent`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-goog-api-key": apiKey,
                },
                signal: controller.signal,
                body: JSON.stringify({
                  contents: [
                    {
                      role: "user",
                      parts: [
                        { text: prompt },
                        { inlineData: { mimeType, data: cleanBase64 } },
                      ],
                    },
                  ],
                  generationConfig: {
                    temperature: 0.2,
                    responseMimeType: "application/json",
                  },
                }),
              }
            );
            clearTimeout(timeout);

            if (!apiRes.ok) {
              const errTxt = await apiRes.text().catch(() => "");
              lastError = `${visionModel} HTTP ${apiRes.status}: ${errTxt.slice(0, 140)}`;
              // If 404 model not available, immediately try next model instead of retrying same model on other keys
              if (apiRes.status === 404) break;
              continue;
            }

            const data: any = await apiRes.json();
            const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
            const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
            const parsed = JSON.parse(cleaned);
            liveKeyCursor = (keyIdx + 1) % keys.length;
            return res.json({
              ok: true,
              engine: `UI-TARS Visual Planner (${visionModel})`,
              thought: parsed.thought || "",
              summary: parsed.summary || "",
              steps: Array.isArray(parsed.steps) ? parsed.steps : [],
            });
          } catch (err: any) {
            lastError = err?.message || String(err);
          }
        }
      }

      return res.status(502).json({ error: `فشل تحليل الشاشة: ${lastError}` });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Unexpected error in visual planner" });
    }
  });
}

export function attachLiveEngineWebSocket(server: http.Server, deps: LiveEngineDeps) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 12 * 1024 * 1024 });

  server.on("upgrade", (req, socket, head) => {
    const urlPath = (req.url || "").split("?")[0];
    if (urlPath !== "/api/live/ws" && urlPath !== "/FGOM21-AI/api/live/ws") {
      return;
    }

    wss.handleUpgrade(req, socket, head, (clientWs) => {
      wss.emit("connection", clientWs, req);
    });
  });

  wss.on("connection", (clientWs, req) => {
    const query = new URLSearchParams((req.url || "").split("?")[1] || "");
    const voiceName = query.get("voice") || "Kore";
    const language = query.get("lang") === "en" ? "en" : "ar";
    const keys = deps.getGeminiApiKeys();

    if (keys.length === 0) {
      clientWs.send(
        JSON.stringify({
          fgomEvent: "error",
          message: "لا توجد مفاتيح Gemini API مفعّلة على الخادم لتشغيل المحرك المباشر.",
        })
      );
      clientWs.close(1011, "No Gemini API key");
      return;
    }

    let upstreamWs: WebSocket | null = null;
    let isClientClosed = false;
    let setupCompleted = false;
    let hasEverConnected = false;
    let latestResumptionHandle: string | null = null;
    let activeApiKey: string | null = null;
    let reconnectCount = 0;
    let modelIndex = 0;
    let keyOffset = 0;
    let lastActivityAt = Date.now();
    const pendingClientMessages: string[] = [];
    const silentKeepaliveBase64 = Buffer.alloc(3200).toString("base64");

    // 120s inactivity guard: sends a tiny 100ms silent PCM keepalive if idle > 75s so Live session NEVER expires!
    const keepaliveTimer = setInterval(() => {
      if (isClientClosed) return;
      if (
        upstreamWs &&
        upstreamWs.readyState === WebSocket.OPEN &&
        setupCompleted &&
        Date.now() - lastActivityAt > 75_000
      ) {
        lastActivityAt = Date.now();
        try {
          upstreamWs.send(
            JSON.stringify({
              realtimeInput: {
                audio: {
                  mimeType: "audio/pcm;rate=16000",
                  data: silentKeepaliveBase64,
                },
              },
            })
          );
        } catch {}
      }
    }, 25_000);

    const connectUpstream = (isSeamlessResume = false) => {
      if (isClientClosed) return;
      setupCompleted = false;
      const model = LIVE_MODELS_PRIORITY[modelIndex];
      const apiKey =
        isSeamlessResume && activeApiKey
          ? activeApiKey
          : keys[(liveKeyCursor + keyOffset) % keys.length];
      activeApiKey = apiKey;
      if (!isSeamlessResume) {
        liveKeyCursor = (liveKeyCursor + 1) % keys.length;
      }

      const endpoint = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
        apiKey
      )}`;

      if (!isSeamlessResume && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            fgomEvent: "status",
            status: "connecting",
            model,
            voice: voiceName,
          })
        );
      }

      const ws = new WebSocket(endpoint);
      upstreamWs = ws;

      // 9-second setup watchdog: prevents hanging forever if a specific API key or socket stalls
      const setupWatchdog = setTimeout(() => {
        if (!setupCompleted && !isClientClosed) {
          try {
            ws.terminate();
          } catch {}
        }
      }, 9000);

      ws.on("open", () => {
        if (isClientClosed) {
          ws.close();
          return;
        }
        const isGemini4Live = model.includes("gemini-4-live");
        const setupPayload: Record<string, any> = {
          setup: {
            model,
            generationConfig: {
              responseModalities: ["AUDIO"],
              maxOutputTokens: 8192,
              ...(isGemini4Live ? { thinkingConfig: { thinkingLevel: "MINIMAL" } } : {}),
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName,
                  },
                },
              },
            },
            // Unlimited session duration (removes 2-min video & 15-min audio limits!)
            contextWindowCompression: {
              slidingWindow: {},
            },
            // Seamless multi-hour session resumption across 10-min WebSocket lifetimes!
            sessionResumption: latestResumptionHandle ? { handle: latestResumptionHandle } : {},
            realtimeInputConfig: {
              automaticActivityDetection: {
                disabled: false,
                // HIGH start sensitivity + 120ms prefix padding catches the very first Arabic/English syllable cleanly!
                // (Client-side Smart Speaker-Echo Guard handles echo suppression while AI is speaking.)
                startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
                endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
                prefixPaddingMs: 120,
                silenceDurationMs: 520,
              },
            },
            systemInstruction: {
              parts: [{ text: buildLiveEngineSystemPrompt(language) }],
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: LIVE_ENGINE_TOOLS,
          },
        };
        ws.send(JSON.stringify(setupPayload));
      });

      ws.on("message", (raw) => {
        if (isClientClosed || clientWs.readyState !== WebSocket.OPEN) return;
        lastActivityAt = Date.now();
        const text = typeof raw === "string" ? raw : raw.toString("utf8");
        try {
          const parsed = JSON.parse(text);
          if (parsed.sessionResumptionUpdate?.resumable && parsed.sessionResumptionUpdate?.newHandle) {
            latestResumptionHandle = parsed.sessionResumptionUpdate.newHandle;
          }
          if (parsed.setupComplete) {
            clearTimeout(setupWatchdog);
            setupCompleted = true;
            const firstConnect = !hasEverConnected;
            hasEverConnected = true;
            reconnectCount = 0;
            if (firstConnect) {
              clientWs.send(
                JSON.stringify({
                  fgomEvent: "ready",
                  model,
                  voice: voiceName,
                })
              );
            }
            while (pendingClientMessages.length > 0 && ws.readyState === WebSocket.OPEN) {
              const queued = pendingClientMessages.shift();
              if (queued) ws.send(queued);
            }
          }
          // Server-side Live Tool Execution (Visual Web Search + Real Full-Windows Device Control + n8n Core AI Agent!)
          if (parsed.toolCall?.functionCalls && Array.isArray(parsed.toolCall.functionCalls)) {
            const serverToolNames = new Set([
              "search_web_and_images",
              "call_n8n_core_agent",
              "workflow_control",
            ]);
            const serverCalls = parsed.toolCall.functionCalls.filter(
              (c: any) => serverToolNames.has(String(c?.name || ""))
            );
            const clientCalls = parsed.toolCall.functionCalls.filter(
              (c: any) => !serverToolNames.has(String(c?.name || ""))
            );
            if (serverCalls.length > 0) {
              (async () => {
                const toolResponses: any[] = [];
                for (const sc of serverCalls) {
                  if (sc.name === "search_web_and_images") {
                    const q = String(sc?.args?.query || "").trim();
                    try {
                      const research = await runWebResearch(q, {
                        forceSearch: true,
                        language: language === "en" ? "en" : "ar",
                      });
                      if (research?.payload && clientWs.readyState === WebSocket.OPEN) {
                        clientWs.send(
                          JSON.stringify({
                            fgomEvent: "research_result",
                            query: q,
                            research: research.payload,
                          })
                        );
                      }
                      toolResponses.push({
                        id: sc.id,
                        name: sc.name,
                        response: {
                          status: "ok",
                          query: q,
                          evidenceSummary: (research?.promptContext || "").slice(0, 4500),
                          sourcesCount: research?.payload?.sources?.length || 0,
                          imagesCount: research?.payload?.images?.length || 0,
                          videosCount: research?.payload?.videos?.length || 0,
                        },
                      });
                    } catch (err: any) {
                      toolResponses.push({
                        id: sc.id,
                        name: sc.name,
                        response: { status: "error", message: err?.message || "Search failed" },
                      });
                    }
                  } else if (sc.name === "call_n8n_core_agent" || sc.name === "workflow_control") {
                    const agentPrompt = String(
                      sc?.args?.prompt || sc?.args?.summary || sc?.args?.workflowName || ""
                    ).trim();
                    const agentAction = String(sc?.args?.action || sc?.args?.mode || "execute").trim();
                    try {
                      const n8nRes = await callN8nCoreAgent({
                        prompt: agentPrompt || "trigger",
                        action: agentAction,
                        source: "live_brain",
                        language,
                      });
                      if (clientWs.readyState === WebSocket.OPEN) {
                        clientWs.send(
                          JSON.stringify({
                            fgomEvent: "n8n_agent_result",
                            agent: "fgom21-core-kill",
                            ok: n8nRes.ok,
                            prompt: agentPrompt,
                            reply: n8nRes.reply,
                            error: n8nRes.error,
                          })
                        );
                      }
                      toolResponses.push({
                        id: sc.id,
                        name: sc.name,
                        response: n8nRes.ok
                          ? { status: "ok", agent: "fgom21-core-kill", reply: n8nRes.reply }
                          : { status: "error", agent: "fgom21-core-kill", message: n8nRes.error || "n8n agent unavailable" },
                      });
                    } catch (err: any) {
                      toolResponses.push({
                        id: sc.id,
                        name: sc.name,
                        response: { status: "error", message: err?.message || "n8n agent call failed" },
                      });
                    }
                  }
                }
                if (ws.readyState === WebSocket.OPEN && toolResponses.length > 0) {
                  ws.send(JSON.stringify({ toolResponse: { functionResponses: toolResponses } }));
                }
              })();

              if (clientCalls.length > 0) {
                clientWs.send(JSON.stringify({ toolCall: { functionCalls: clientCalls } }));
              }
              return;
            }
          }
          // Proactive seamless reconnect before 10-minute GoAway disconnect
          if (parsed.goAway && !isClientClosed) {
            try {
              ws.close(1000, "Proactive GoAway resume");
            } catch {}
            return;
          }
        } catch {
          // forward raw anyway
        }
        clientWs.send(text);
      });

      ws.on("close", (code, reasonBuf) => {
        clearTimeout(setupWatchdog);
        const reason = reasonBuf?.toString("utf8") || "";
        if (isClientClosed) return;

        // 1. If initial setup failed, try next model or next Gemini key
        if (!hasEverConnected && !setupCompleted) {
          if (modelIndex + 1 < LIVE_MODELS_PRIORITY.length) {
            modelIndex += 1;
            connectUpstream(false);
            return;
          }
          if (keyOffset + 1 < Math.min(4, keys.length)) {
            modelIndex = 0;
            keyOffset += 1;
            connectUpstream(false);
            return;
          }
        }

        // 2. INFINITE SESSION AUTO-RESUME with smooth exponential backoff (prevents tight error loops when offline)
        if (hasEverConnected && reconnectCount < 12) {
          reconnectCount += 1;
          if (!setupCompleted && latestResumptionHandle) {
            latestResumptionHandle = null;
          }
          const delayMs = Math.min(4000, 300 * reconnectCount);
          setTimeout(() => {
            if (!isClientClosed) connectUpstream(true);
          }, delayMs);
          return;
        }

        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              fgomEvent: "closed",
              code,
              reason: reason || "انتهت الجلسة المباشرة.",
            })
          );
          clientWs.close(1000, "Upstream closed");
        }
      });

      ws.on("error", (err) => {
        if (isClientClosed) return;
        console.error("[FGOM21 Live Engine] Upstream WS error:", err.message);
      });
    };

    connectUpstream(false);

    clientWs.on("message", (raw) => {
      lastActivityAt = Date.now();
      const text = typeof raw === "string" ? raw : raw.toString("utf8");
      if (upstreamWs && upstreamWs.readyState === WebSocket.OPEN && setupCompleted) {
        upstreamWs.send(text);
      } else if (pendingClientMessages.length < 30) {
        pendingClientMessages.push(text);
      }
    });

    clientWs.on("close", () => {
      isClientClosed = true;
      clearInterval(keepaliveTimer);
      if (upstreamWs && (upstreamWs.readyState === WebSocket.OPEN || upstreamWs.readyState === WebSocket.CONNECTING)) {
        try {
          upstreamWs.close(1000, "Client disconnected");
        } catch {
          // ignore
        }
      }
      upstreamWs = null;
    });
  });
}
