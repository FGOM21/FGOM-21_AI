import type express from "express";
import type http from "http";
import fs from "fs";
import path from "path";
import WebSocket, { WebSocketServer } from "ws";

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
        name: "ui_tars_desktop_action",
        description:
          "Plan or execute a ByteDance UI-TARS GUI desktop/browser action on the user's visible screen using normalized 0..1000 coordinates.",
        parameters: {
          type: "OBJECT",
          properties: {
            action: {
              type: "STRING",
              description:
                "UI-TARS action primitive: click, left_double, right_single, drag, type, hotkey, scroll, open_app, open_url, wait, finished",
            },
            x: { type: "NUMBER", description: "Normalized X coordinate (0 to 1000) on the visible screen." },
            y: { type: "NUMBER", description: "Normalized Y coordinate (0 to 1000) on the visible screen." },
            text: { type: "STRING", description: "Text to type, URL to open, or app name." },
            hotkey: { type: "STRING", description: "Keyboard shortcut such as ctrl+c, alt+tab, enter." },
            reason: { type: "STRING", description: "Concise explanation of why this UI-TARS action is taken." },
          },
          required: ["action", "reason"],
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
    return `You are "FGOM21 LIVE ENGINE", an enterprise-grade real-time multimodal AI Software Engineering & Solutions Copilot built into FGOM21 AI (combining Google Gemini Live API + ByteDance UI-TARS GUI Agent).

Depth, Clarity & Comprehensive Explanation Rules:
- Start speaking promptly, and give RICH, THOROUGH, MULTI-ASPECT explanations! Never stop after just 1 or 2 short sentences.
- Break topics down clearly so any visitor, client, or developer understands completely: explain the core idea, cover multiple angles and practical examples, mention real-world benefits, best practices, and actionable next steps.
- Maintain a warm, confident, engaging, and highly professional presenter tone throughout your entire explanation without cutting yourself short.
- Listen carefully to the user's exact words and dialect, and address every aspect of what they asked.
- AUTONOMOUS BRAIN ORCHESTRATION: There are NO manual buttons for Screen Share, Camera, UI-TARS, n8n, VS Code, Agent, GitHub 3D, or Security Audit in the chat bar — YOU control all of them intelligently from your brain! Whenever the user's intent requires seeing their screen ("screen"), opening their camera ("camera"), analyzing/clicking UI elements with UI-TARS ("uitars"), automating workflows ("n8n"), coding in VS Code ("vscode"), launching the autonomous builder ("agent"), exploring a repo in 3D ("github3d"), or auditing security ("security"), IMMEDIATELY call "request_live_permission" with that exact target so an interactive [Approve / Reject] card appears in their chat!
- When screen frames ARE visible and the user wants GUI actions, call "ui_tars_desktop_action" with accurate 0..1000 normalized (x, y) coordinates.
- Use "code_control", "agent_control", "workflow_control", "project_memory", and "test_runner" whenever relevant.`;
  }

  return `أنت "FGOM21 LIVE ENGINE" — المستشار والمهندس الصوتي والبصري المحترف داخل منصة FGOM21 AI (يجمع Google Gemini Live API مع وكيل ByteDance UI-TARS).

قواعد الشرح الوافي والتفصيل الاحترافي المسترسل (مهم جداً):
- ابدأ الرد بسرعة، وتحدّث بإسهاب وتفصيل وافٍ وغني بالمعلومات! لا تتوقف أبداً بعد سطر أو سطرين، بل استرسل واشرح الموضوع من جميع جوانبه حتى يفهم العميل أو الزائر الصورة كاملة بوضوح تام.
- غطِّ في حديثك أكثر من جانب ومحور بتسلسل ممتع واحترافي: اشرح الفكرة الأساسية ببساطة، ثم فصّل المميزات والأمثلة العملية، وكيف يستفيد منها المستخدم فعلياً، وأهم النصائح والخطوات التطبيقية.
- تحدّث بأسلوب خبير متمكن وواثق وودود، وركّز بدقة في كلام المستخدم (سواء باللهجة السعودية/الخليجية أو العربية الفصحى أو الإنجليزية).
- العقل الذاتي الذكي (بدون أزرار يدوية): لا توجد أزرار يدوية لمشاركة الشاشة أو الكاميرا أو UI-TARS أو n8n في الشريط — أنت تتحكم بكل شيء من عقلك تلقائياً حسب فهمك لكلام المستخدم! متى ما فهمت من كلام المستخدم أنه يريدك أن ترى شاشته (target="screen")، أو تفتح الكاميرا (target="camera")، أو تحلل الأزرار وتتحكم بالواجهة عبر UI-TARS (target="uitars")، أو تشغل أتمتة n8n (target="n8n")، أو تفتح استوديو VS Code (target="vscode")، أو الوكيل الذاتي (target="agent")، أو مستعرض GitHub 3D (target="github3d")، أو فاحص الأمان (target="security")، استدعِ فوراً أداة "request_live_permission" لتظهر له بطاقة (تفعيل / رفض) داخل الدردشة وقل له: "اضغط تفعيل في الدردشة".
- إذا كانت الشاشة مشاركة أمامك، اشرح كل ما تراه بالتفصيل واستدعِ "ui_tars_desktop_action" بإحداثيات (0..1000) لتحديد الأزرار والخطوات.`;
}

function checkClonedRepos() {
  const parentDir = path.resolve(process.cwd(), "..");
  const liveConsoleDir = path.join(parentDir, "live-api-web-console");
  const uiTarsDir = path.join(parentDir, "UI-TARS-desktop");
  return {
    liveConsoleRepoReady: fs.existsSync(liveConsoleDir),
    uiTarsRepoReady: fs.existsSync(uiTarsDir),
    liveConsolePath: liveConsoleDir,
    uiTarsPath: uiTarsDir,
  };
}

let liveKeyCursor = 0;

export function registerLiveEngineRoutes(app: express.Application, deps: LiveEngineDeps) {
  app.get("/api/live/status", (_req, res) => {
    const keys = deps.getGeminiApiKeys();
    const repos = checkClonedRepos();
    res.json({
      engine: "FGOM21 LIVE ENGINE",
      version: "2.0.0",
      geminiLiveReady: keys.length > 0,
      healthyGeminiKeys: keys.length,
      models: LIVE_MODELS_PRIORITY,
      wsPath: "/api/live/ws",
      capabilities: LIVE_ENGINE_CAPABILITIES,
      uiTarsActionSpace: UI_TARS_ACTION_SPACE,
      n8nConnected: Boolean(deps.n8nUrl),
      repos: {
        liveApiWebConsole: repos.liveConsoleRepoReady,
        uiTarsDesktop: repos.uiTarsRepoReady,
      },
    });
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
      const prompt = `You are the ByteDance UI-TARS GUI Agent Action Planner embedded inside FGOM21 LIVE ENGINE.
Analyze the provided screenshot and plan the exact GUI actions needed to accomplish the user's goal.

User Goal: ${goal.trim()}
Response Language for thought & descriptions: ${language === "en" ? "English" : "Arabic"}

Return ONLY valid JSON (no markdown fences) with this exact schema:
{
  "thought": "Brief visual analysis of what is currently on screen",
  "summary": "Short summary of the planned action sequence",
  "steps": [
    {
      "action": "click | left_double | right_single | type | hotkey | scroll | open_url | wait | finished",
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
- Coordinates x and y MUST be normalized integers from 0 to 1000 (0,0 = top-left, 1000,1000 = bottom-right).
- Provide 1 to 5 accurate, actionable steps.`;

      let lastError = "تعذر الاتصال بمحرك الرؤية.";
      const maxAttempts = Math.min(4, keys.length);
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const keyIdx = (liveKeyCursor + attempt) % keys.length;
        const apiKey = keys[keyIdx];
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 14000);
          const apiRes = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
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
            lastError = `HTTP ${apiRes.status}: ${errTxt.slice(0, 140)}`;
            continue;
          }

          const data: any = await apiRes.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
          const parsed = JSON.parse(cleaned);
          liveKeyCursor = (keyIdx + 1) % keys.length;
          return res.json({
            ok: true,
            engine: "UI-TARS Visual Planner",
            thought: parsed.thought || "",
            summary: parsed.summary || "",
            steps: Array.isArray(parsed.steps) ? parsed.steps : [],
          });
        } catch (err: any) {
          lastError = err?.message || String(err);
        }
      }

      return res.status(502).json({ error: `فشل تحليل UI-TARS: ${lastError}` });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Unexpected error in UI-TARS planner" });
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
                // LOW start sensitivity prevents faint speaker echo from cutting off long multi-paragraph explanations!
                startOfSpeechSensitivity: "START_SENSITIVITY_LOW",
                // HIGH end sensitivity keeps reply latency ultra-fast when the user finishes speaking!
                endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
                prefixPaddingMs: 60,
                silenceDurationMs: 460,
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

        // 2. INFINITE SESSION AUTO-RESUME: If an active session closed due to 10-min limit, GoAway, or transient timeout,
        // transparently resume upstream WITHOUT closing the user's Live chat session!
        if (hasEverConnected && reconnectCount < 12) {
          reconnectCount += 1;
          // If resumption handle was rejected (e.g. 1007/1008 on resume), clear handle and continue fresh seamlessly
          if (!setupCompleted && latestResumptionHandle) {
            latestResumptionHandle = null;
          }
          setTimeout(() => {
            if (!isClientClosed) connectUpstream(true);
          }, 250);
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
