import { useState, useRef, useCallback, useEffect } from "react";
import type { LivePermissionRequest, LivePermissionTarget } from "../types";

export interface UiTarsStep {
  action: string;
  x?: number;
  y?: number;
  text?: string;
  hotkey?: string;
  direction?: string;
  description: string;
}

export interface StudioVoiceOption {
  id: string;
  ar: string;
  en: string;
}

// 4 Curated Official Google Gemini Prebuilt Studio Voices
export const LIVE_STUDIO_VOICES: StudioVoiceOption[] = [
  { id: "Kore", ar: "حازم وواضح", en: "Firm & Crisp" },
  { id: "Puck", ar: "سريع وحيوي", en: "Upbeat & Fast" },
  { id: "Charon", ar: "إخباري رزين", en: "Deep & Calm" },
  { id: "Aoede", ar: "طبيعي ودافئ", en: "Natural & Warm" },
];

export interface LiveChatCallbacks {
  language: "ar" | "en";
  onUpsertLiveTurn: (
    turnId: string,
    role: "user" | "assistant",
    content: string,
    appendDelta?: boolean,
    permissionRequest?: LivePermissionRequest
  ) => void;
  onOpenCodeSnippet?: (snippet: { html?: string; css?: string; js?: string }) => void;
}

// Low-latency 1024-sample (64ms) 16kHz PCM AudioWorklet with 1.55x clarity boost for crisp speech capture
const LIVE_MIC_WORKLET_CODE = `
class FgomLiveMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(1024);
    this.writeIndex = 0;
    this.resampleAccum = 0;
    this.resampleCount = 0;
    this.step = sampleRate / 16000;
    this.nextSamplePos = 0;
    this.sampleCursor = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;
    const ch = input[0];

    let sumSq = 0;
    for (let i = 0; i < ch.length; i++) {
      const raw = ch[i];
      sumSq += raw * raw;
      // Clarity boost (1.55x) with soft saturator so quiet & normal speech is caught accurately
      const boosted = Math.tanh(raw * 1.55);
      this.resampleAccum += boosted;
      this.resampleCount++;
      this.sampleCursor++;

      if (this.sampleCursor >= this.nextSamplePos) {
        const avg = this.resampleCount > 0 ? this.resampleAccum / this.resampleCount : boosted;
        const clamped = Math.max(-1, Math.min(1, avg));
        this.buffer[this.writeIndex++] = clamped < 0 ? clamped * 32768 : clamped * 32767;
        this.resampleAccum = 0;
        this.resampleCount = 0;
        this.nextSamplePos += this.step;

        if (this.writeIndex >= this.buffer.length) {
          const copy = this.buffer.slice(0, this.writeIndex);
          this.port.postMessage({ pcm16: copy.buffer }, [copy.buffer]);
          this.writeIndex = 0;
        }
      }
    }

    if (this.sampleCursor > 160000) {
      this.sampleCursor -= 160000;
      this.nextSamplePos -= 160000;
    }

    const rms = Math.sqrt(sumSq / ch.length);
    this.port.postMessage({ rms });
    return true;
  }
}
registerProcessor("fgom-live-mic-processor", FgomLiveMicProcessor);
`;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function pcm16BytesToFloat32(chunk: Uint8Array): { samples: Float32Array; peak: number } {
  const sampleCount = Math.floor(chunk.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(chunk.buffer, chunk.byteOffset, sampleCount * 2);
  let peak = 0;
  for (let i = 0; i < sampleCount; i++) {
    const val = view.getInt16(i * 2, true) / 32768;
    float32[i] = val;
    const abs = val < 0 ? -val : val;
    if (abs > peak) peak = abs;
  }
  return { samples: float32, peak };
}

function downsampleTo16kPcm(input: Float32Array, inputSampleRate: number): ArrayBuffer {
  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const newLen = Math.round(input.length / ratio);
  const out = new Int16Array(newLen);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < newLen) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += Math.tanh(input[i] * 1.55);
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return out.buffer;
}

export function useLiveChatEngine({ language, onUpsertLiveTurn, onOpenCodeSnippet }: LiveChatCallbacks) {
  const isEn = language === "en";
  const [liveState, setLiveState] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [liveVoice, setLiveVoice] = useState<string>("Kore");
  const [liveError, setLiveError] = useState<string>("");
  const [micActive, setMicActive] = useState(false);
  const [screenActive, setScreenActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [tarsLoading, setTarsLoading] = useState(false);
  const [tarsTarget, setTarsTarget] = useState<UiTarsStep | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const wsReadyRef = useRef<boolean>(false);
  const shouldStayAliveRef = useRef<boolean>(false);
  const liveVoiceRef = useRef<string>(liveVoice);
  const aiSpeakingRef = useRef<boolean>(false);
  const latestRmsRef = useRef<number>(0);
  const screenActiveRef = useRef<boolean>(false);
  const cameraActiveRef = useRef<boolean>(false);
  liveVoiceRef.current = liveVoice;
  aiSpeakingRef.current = aiSpeaking;
  screenActiveRef.current = screenActive;
  cameraActiveRef.current = cameraActive;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const videoIntervalRef = useRef<number | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micNodeRef = useRef<AudioNode | null>(null);

  const playbackCtxRef = useRef<AudioContext | null>(null);
  const playbackGainRef = useRef<GainNode | null>(null);
  const audioQueueRef = useRef<Float32Array[]>([]);
  const scheduledTimeRef = useRef<number>(0);
  const isPlayingQueueRef = useRef<boolean>(false);
  const schedulerTimerRef = useRef<number | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const currentUserTurnIdRef = useRef<string | null>(null);
  const currentAiTurnIdRef = useRef<string | null>(null);
  const aiTurnHasPermissionRef = useRef<boolean>(false);

  const onUpsertRef = useRef(onUpsertLiveTurn);
  onUpsertRef.current = onUpsertLiveTurn;

  const ensurePlaybackAudioContext = useCallback(async (): Promise<AudioContext | null> => {
    try {
      try {
        const silentAudio = new Audio(
          "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
        );
        silentAudio.volume = 0.01;
        silentAudio.play().catch(() => {});
      } catch {}

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!playbackCtxRef.current || playbackCtxRef.current.state === "closed") {
        const ctx: AudioContext = new AudioCtx();
        const gain = ctx.createGain();
        gain.gain.value = 1.35;
        gain.connect(ctx.destination);
        playbackCtxRef.current = ctx;
        playbackGainRef.current = gain;
        scheduledTimeRef.current = ctx.currentTime;
      }
      if (playbackCtxRef.current.state === "suspended") {
        await playbackCtxRef.current.resume().catch(() => {});
      }
      return playbackCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playReadyChime = useCallback(() => {
    const ctx = playbackCtxRef.current;
    if (!ctx || ctx.state !== "running") return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(810, ctx.currentTime + 0.07);
      g.gain.setValueAtTime(0.045, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch {}
  }, []);

  const clearAudioPlayback = useCallback(() => {
    audioQueueRef.current = [];
    isPlayingQueueRef.current = false;
    if (schedulerTimerRef.current) {
      window.clearTimeout(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }
    activeSourcesRef.current = [];
    if (playbackCtxRef.current) {
      scheduledTimeRef.current = playbackCtxRef.current.currentTime;
    }
    setAiSpeaking(false);
  }, []);

  const pumpAudioQueue = useCallback(() => {
    const ctx = playbackCtxRef.current;
    const gain = playbackGainRef.current;
    if (!ctx || !gain) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const SCHEDULE_AHEAD = 0.18;
    while (audioQueueRef.current.length > 0 && scheduledTimeRef.current < ctx.currentTime + SCHEDULE_AHEAD) {
      const samples = audioQueueRef.current.shift()!;
      const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
      audioBuffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(gain);

      const startTime = Math.max(ctx.currentTime + 0.008, scheduledTimeRef.current);
      source.start(startTime);
      scheduledTimeRef.current = startTime + audioBuffer.duration;

      activeSourcesRef.current.push(source);
      source.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
        if (activeSourcesRef.current.length === 0 && audioQueueRef.current.length === 0) {
          isPlayingQueueRef.current = false;
          setAiSpeaking(false);
        }
      };
    }

    if (audioQueueRef.current.length > 0) {
      const nextCheckMs = Math.max(20, (scheduledTimeRef.current - ctx.currentTime - 0.09) * 1000);
      schedulerTimerRef.current = window.setTimeout(pumpAudioQueue, nextCheckMs);
    } else if (activeSourcesRef.current.length === 0) {
      isPlayingQueueRef.current = false;
      setAiSpeaking(false);
    }
  }, []);

  const enqueuePcm24kBase64 = useCallback(
    async (base64Data: string) => {
      const ctx = await ensurePlaybackAudioContext();
      if (!ctx) return;

      const bytes = base64ToUint8Array(base64Data);
      if (bytes.byteLength <= 8) return;

      const { samples, peak } = pcm16BytesToFloat32(bytes);
      if (samples.length === 0) return;
      if (!isPlayingQueueRef.current && peak < 0.0003) return;

      const CHUNK_SIZE = 4800; // 200ms slices for ultra-fast first audio start
      let offset = 0;
      while (offset < samples.length) {
        const end = Math.min(offset + CHUNK_SIZE, samples.length);
        audioQueueRef.current.push(samples.subarray(offset, end));
        offset = end;
      }

      if (!isPlayingQueueRef.current) {
        isPlayingQueueRef.current = true;
        setAiSpeaking(true);
        // Ultra-fast 35ms initial buffer!
        scheduledTimeRef.current = Math.max(ctx.currentTime + 0.035, scheduledTimeRef.current);
      }
      pumpAudioQueue();
    },
    [ensurePlaybackAudioContext, pumpAudioQueue]
  );

  const stopMic = useCallback(() => {
    if (micNodeRef.current) {
      try {
        micNodeRef.current.disconnect();
      } catch {}
      micNodeRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsReadyRef.current) {
      wsRef.current.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
    }
    setMicActive(false);
    setMicLevel(0);
  }, []);

  const stopVision = useCallback(() => {
    if (videoIntervalRef.current) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScreenActive(false);
    setCameraActive(false);
    setTarsTarget(null);
  }, []);

  const stopLiveSession = useCallback(() => {
    shouldStayAliveRef.current = false;
    wsReadyRef.current = false;
    stopMic();
    stopVision();
    clearAudioPlayback();
    currentUserTurnIdRef.current = null;
    currentAiTurnIdRef.current = null;
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "User stopped live");
      } catch {}
      wsRef.current = null;
    }
    setLiveState("idle");
  }, [stopMic, stopVision, clearAudioPlayback]);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const startMic = useCallback(async () => {
    await ensurePlaybackAudioContext();
    if (micActive && micStreamRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      micCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);

      const silentChunkBase64 = arrayBufferToBase64(new Int16Array(1024).buffer);
      const sendPcmChunk = (pcmBuffer: ArrayBuffer) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsReadyRef.current) {
          // Smart Speaker-Echo Guard: while AI is actively speaking a long detailed explanation,
          // suppress faint speaker bleed (rms < 0.055) so it never cuts itself off after 2 lines,
          // while still allowing intentional loud barge-in if user speaks directly into the mic!
          const dataToSend =
            aiSpeakingRef.current && latestRmsRef.current < 0.055
              ? silentChunkBase64
              : arrayBufferToBase64(pcmBuffer);
          wsRef.current.send(
            JSON.stringify({
              realtimeInput: {
                audio: {
                  mimeType: "audio/pcm;rate=16000",
                  data: dataToSend,
                },
              },
            })
          );
        }
      };

      if (ctx.audioWorklet) {
        const blob = new Blob([LIVE_MIC_WORKLET_CODE], { type: "application/javascript" });
        const workletUrl = URL.createObjectURL(blob);
        try {
          await ctx.audioWorklet.addModule(workletUrl);
        } finally {
          URL.revokeObjectURL(workletUrl);
        }
        const workletNode = new AudioWorkletNode(ctx, "fgom-live-mic-processor");
        workletNode.port.onmessage = (ev) => {
          if (typeof ev.data?.rms === "number") {
            latestRmsRef.current = ev.data.rms;
            setMicLevel(Math.min(100, Math.round(ev.data.rms * 650)));
          }
          if (ev.data?.pcm16) {
            sendPcmChunk(ev.data.pcm16);
          }
        };
        source.connect(workletNode);
        micNodeRef.current = workletNode;
      } else {
        const processor = ctx.createScriptProcessor(1024, 1, 1);
        const nearZeroGain = ctx.createGain();
        nearZeroGain.gain.value = 0.0001;
        processor.onaudioprocess = (e) => {
          const input = e.inputBuffer.getChannelData(0);
          let sum = 0;
          for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
          const rms = Math.sqrt(sum / input.length);
          latestRmsRef.current = rms;
          setMicLevel(Math.min(100, Math.round(rms * 650)));
          sendPcmChunk(downsampleTo16kPcm(input, ctx.sampleRate));
        };
        source.connect(processor);
        processor.connect(nearZeroGain);
        nearZeroGain.connect(ctx.destination);
        micNodeRef.current = processor;
      }

      setMicActive(true);
      setLiveError("");
    } catch (err: any) {
      setLiveError(
        isEn
          ? `Microphone error: ${err?.message || "Permission denied"}`
          : "تعذر تفعيل الميكروفون. تأكد من السماح للمتصفح بالوصول للمايك."
      );
    }
  }, [isEn, micActive, ensurePlaybackAudioContext]);

  const captureVideoFrame = useCallback((): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return null;
    const scale = Math.min(1, 960 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72).split(",")[1] || null;
  }, []);

  const handleToolCalls = useCallback(
    (calls: Array<{ id?: string; name: string; args?: Record<string, any> }>) => {
      const responses: Array<{ id?: string; name: string; response: Record<string, any> }> = [];
      for (const call of calls) {
        const args = call.args || {};
        const toolTurnId = `live-tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        if (call.name === "request_live_permission") {
          const rawTarget = String(args.target || "screen").toLowerCase();
          const validTargets: LivePermissionTarget[] = [
            "screen",
            "camera",
            "uitars",
            "n8n",
            "vscode",
            "agent",
            "github3d",
            "security",
          ];
          const target: LivePermissionTarget = validTargets.includes(rawTarget as LivePermissionTarget)
            ? (rawTarget as LivePermissionTarget)
            : "screen";

          if (target === "screen" && screenActiveRef.current) {
            responses.push({
              id: call.id,
              name: call.name,
              response: { status: "already_active", message: "Screen share is already active and streaming." },
            });
            continue;
          }
          if (target === "camera" && cameraActiveRef.current) {
            responses.push({
              id: call.id,
              name: call.name,
              response: { status: "already_active", message: "Camera is already active and streaming." },
            });
            continue;
          }

          aiTurnHasPermissionRef.current = true;
          const reason =
            String(args.reason || "").trim() ||
            (isEn
              ? `Activate ${target} directly inside FGOM21 AI.`
              : "تفعيل الأداة المطلوبة تلقائياً بناءً على طلبك.");

          onUpsertRef.current(
            toolTurnId,
            "assistant",
            isEn
              ? "Please approve or reject the action below:"
              : "يرجى اختيار **تفعيل** أو **رفض**:",
            false,
            { target, reason, status: "pending" }
          );
          responses.push({
            id: call.id,
            name: call.name,
            response: { status: "prompt_shown_in_chat", target },
          });
        } else if (call.name === "ui_tars_desktop_action") {
          const step: UiTarsStep = {
            action: String(args.action || "click"),
            x: typeof args.x === "number" ? args.x : 500,
            y: typeof args.y === "number" ? args.y : 500,
            text: args.text ? String(args.text) : "",
            hotkey: args.hotkey ? String(args.hotkey) : "",
            description: String(args.reason || args.action || "UI-TARS Action"),
          };
          setTarsTarget(step);
          onUpsertRef.current(
            toolTurnId,
            "assistant",
            `🎯 **UI-TARS:** \`${step.action}\` (${step.x}, ${step.y}) — ${step.description}${
              step.text ? ` | \`${step.text}\`` : ""
            }`,
            false
          );
          responses.push({ id: call.id, name: call.name, response: { status: "highlighted", step } });
        } else if (call.name === "code_control") {
          const lang = String(args.language || "typescript");
          const code = String(args.code || "");
          onUpsertRef.current(
            toolTurnId,
            "assistant",
            `💻 **${args.filename || "Code"}** — ${args.summary || ""}\n\`\`\`${lang}\n${code}\n\`\`\``,
            false
          );
          if (onOpenCodeSnippet && code) {
            onOpenCodeSnippet(
              lang.includes("html") ? { html: code } : lang.includes("css") ? { css: code } : { js: code }
            );
          }
          responses.push({ id: call.id, name: call.name, response: { status: "posted_in_chat" } });
        } else if (call.name === "project_memory") {
          const fact = String(args.fact || "").trim();
          if (fact) {
            try {
              const raw = localStorage.getItem("fgom21_ai_memory_v1");
              const existing: string[] = raw ? JSON.parse(raw) : [];
              localStorage.setItem(
                "fgom21_ai_memory_v1",
                JSON.stringify([fact, ...existing.filter((x) => x !== fact)].slice(0, 60))
              );
            } catch {}
          }
          responses.push({ id: call.id, name: call.name, response: { status: "saved_to_memory" } });
        } else {
          responses.push({ id: call.id, name: call.name, response: { status: "ok" } });
        }
      }
      if (responses.length > 0 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
      }
    },
    [onOpenCodeSnippet, isEn]
  );

  const connectWebSocket = useCallback(
    (voiceToUse: string) => {
      ensurePlaybackAudioContext();
      setLiveError("");
      setLiveState("connecting");
      wsReadyRef.current = false;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/live/ws?voice=${encodeURIComponent(
        voiceToUse
      )}&lang=${isEn ? "en" : "ar"}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.fgomEvent === "ready") {
            wsReadyRef.current = true;
            setLiveState("connected");
            playReadyChime();
            return;
          }
          if (msg.fgomEvent === "error") {
            wsReadyRef.current = false;
            setLiveError(msg.message || "Live error");
            setLiveState("error");
            return;
          }
          if (msg.fgomEvent === "closed") {
            wsReadyRef.current = false;
            setLiveState("idle");
            stopMic();
            return;
          }

          const sc = msg.serverContent;
          if (sc) {
            if (sc.interrupted) {
              clearAudioPlayback();
              currentAiTurnIdRef.current = null;
              aiTurnHasPermissionRef.current = false;
            }

            if (sc.modelTurn?.parts && Array.isArray(sc.modelTurn.parts)) {
              for (const part of sc.modelTurn.parts) {
                if (part.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("audio/pcm")) {
                  enqueuePcm24kBase64(part.inlineData.data);
                }
              }
            }

            if (typeof sc.inputTranscription?.text === "string" && sc.inputTranscription.text.length > 0) {
              if (!currentUserTurnIdRef.current) {
                currentUserTurnIdRef.current = `live-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                currentAiTurnIdRef.current = null;
                aiTurnHasPermissionRef.current = false;
              }
              onUpsertRef.current(currentUserTurnIdRef.current, "user", sc.inputTranscription.text, true);
            }

            if (typeof sc.outputTranscription?.text === "string" && sc.outputTranscription.text.length > 0) {
              currentUserTurnIdRef.current = null;
              if (!currentAiTurnIdRef.current) {
                currentAiTurnIdRef.current = `live-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              }
              const chunkTxt = sc.outputTranscription.text;
              // Fallback auto-detector: if AI verbally asks user to share screen without calling the tool, attach permission card automatically!
              let autoPerm: LivePermissionRequest | undefined;
              if (
                !screenActiveRef.current &&
                !aiTurnHasPermissionRef.current &&
                /(مشاركة الشاشة|شارك شاشتك|تشغل الشاشة|share your screen|screen share)/i.test(chunkTxt)
              ) {
                aiTurnHasPermissionRef.current = true;
                autoPerm = {
                  target: "screen",
                  reason: isEn
                    ? "FGOM21 Live needs screen sharing to see what's on your display."
                    : "يحتاج الذكاء الاصطناعي تفعيل مشاركة الشاشة لرؤيتها ومساعدتك.",
                  status: "pending",
                };
              }
              onUpsertRef.current(currentAiTurnIdRef.current, "assistant", chunkTxt, true, autoPerm);
            }

            if (sc.turnComplete) {
              currentUserTurnIdRef.current = null;
              currentAiTurnIdRef.current = null;
              aiTurnHasPermissionRef.current = false;
            }
          }

          if (msg.toolCall?.functionCalls && Array.isArray(msg.toolCall.functionCalls)) {
            handleToolCalls(msg.toolCall.functionCalls);
          }
        } catch {}
      };

      ws.onerror = () => {
        wsReadyRef.current = false;
        setLiveError(isEn ? "Live connection failed." : "تعذر الاتصال بالبث المباشر.");
        setLiveState("error");
      };

      ws.onclose = () => {
        wsReadyRef.current = false;
        // Infinite session auto-reconnect on client side unless user clicked End!
        if (shouldStayAliveRef.current && wsRef.current === ws) {
          window.setTimeout(() => {
            if (shouldStayAliveRef.current) {
              connectWebSocket(liveVoiceRef.current);
            }
          }, 500);
          return;
        }
        setLiveState((prev) => (prev === "error" ? "error" : "idle"));
      };
    },
    [isEn, ensurePlaybackAudioContext, playReadyChime, stopMic, clearAudioPlayback, enqueuePcm24kBase64, handleToolCalls]
  );

  const openUnifiedLiveHub = useCallback(async () => {
    shouldStayAliveRef.current = true;
    await ensurePlaybackAudioContext();
    await startMic();
    if (liveState !== "connected" && liveState !== "connecting") {
      connectWebSocket(liveVoice);
    }
  }, [liveState, liveVoice, ensurePlaybackAudioContext, startMic, connectWebSocket]);

  const toggleLiveMic = useCallback(async () => {
    if (micActive) {
      stopMic();
      return;
    }
    await openUnifiedLiveHub();
  }, [micActive, stopMic, openUnifiedLiveHub]);

  const selectLiveVoice = useCallback(
    async (voiceId: string) => {
      await ensurePlaybackAudioContext();
      clearAudioPlayback();
      setLiveVoice(voiceId);
      liveVoiceRef.current = voiceId;
      if (liveState === "connected" || liveState === "connecting") {
        const oldWs = wsRef.current;
        wsRef.current = null;
        if (oldWs) {
          try {
            oldWs.close(1000, "Switching voice");
          } catch {}
        }
        connectWebSocket(voiceId);
      }
    },
    [liveState, ensurePlaybackAudioContext, clearAudioPlayback, connectWebSocket]
  );

  const toggleVision = useCallback(
    async (mode: "screen" | "camera"): Promise<boolean> => {
      if ((mode === "screen" && screenActive) || (mode === "camera" && cameraActive)) {
        stopVision();
        return false;
      }
      shouldStayAliveRef.current = true;
      await ensurePlaybackAudioContext();
      stopVision();
      try {
        const stream =
          mode === "screen"
            ? await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false })
            : await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });

        videoStreamRef.current = stream;
        setScreenActive(mode === "screen");
        setCameraActive(mode === "camera");
        setLiveError("");

        if (liveState !== "connected" && liveState !== "connecting") {
          connectWebSocket(liveVoice);
        }

        window.setTimeout(() => {
          if (videoRef.current && videoStreamRef.current) {
            videoRef.current.srcObject = videoStreamRef.current;
            videoRef.current.play().catch(() => {});
          }
        }, 80);

        stream.getVideoTracks()[0].onended = () => stopVision();

        videoIntervalRef.current = window.setInterval(() => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsReadyRef.current) {
            const frame = captureVideoFrame();
            if (frame) {
              wsRef.current.send(
                JSON.stringify({
                  realtimeInput: { video: { mimeType: "image/jpeg", data: frame } },
                })
              );
            }
          }
        }, 1100);
        return true;
      } catch {
        setLiveError(
          mode === "screen"
            ? isEn
              ? "Screen share cancelled."
              : "تم إلغاء مشاركة الشاشة."
            : isEn
            ? "Camera access denied."
            : "تعذر فتح الكاميرا."
        );
        return false;
      }
    },
    [screenActive, cameraActive, liveState, liveVoice, ensurePlaybackAudioContext, stopVision, connectWebSocket, captureVideoFrame, isEn]
  );

  const notifyPermissionDecision = useCallback(
    (target: LivePermissionTarget, approved: boolean) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsReadyRef.current) {
        const msg = approved
          ? target === "screen" || target === "uitars"
            ? "تم تفعيل مشاركة الشاشة الآن بنجاح! يمكنك رؤية شاشتي، تفضل بمساعدتي."
            : target === "camera"
            ? "تم تفعيل الكاميرا بنجاح!"
            : `تم تفعيل أداة (${target}) بنجاح!`
          : "رفض المستخدم التفعيل حالياً، أكمل مساعدته بدونها باحترافية.";
        wsRef.current.send(JSON.stringify({ realtimeInput: { text: msg } }));
      }
    },
    []
  );

  const runUiTarsOnScreen = useCallback(
    async (goal: string) => {
      const frame = captureVideoFrame();
      if (!frame) {
        // Instead of just an error banner, drop an interactive Approve/Reject screen card directly in chat!
        onUpsertRef.current(
          `tars-perm-${Date.now()}`,
          "assistant",
          isEn
            ? "To analyze your screen with **UI-TARS**, please enable Screen Share below:"
            : "لتحليل شاشتك عبر وكيل **UI-TARS**، فعّل مشاركة الشاشة من البطاقة التالية:",
          false,
          {
            target: "screen",
            reason: isEn
              ? "UI-TARS needs live screen vision to pinpoint buttons and steps."
              : "يحتاج وكيل UI-TARS رؤية الشاشة لتحديد الأزرار والخطوات بدقة.",
            status: "pending",
          }
        );
        return false;
      }
      setTarsLoading(true);
      setLiveError("");
      try {
        const res = await fetch("/api/live/ui-tars/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: frame,
            mimeType: "image/jpeg",
            goal:
              goal.trim() ||
              (isEn
                ? "Analyze the current screen and suggest next UI actions"
                : "حلّل الشاشة الحالية وحدّد أهم الخطوات والأزرار للتنفيذ"),
            language: isEn ? "en" : "ar",
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "UI-TARS analysis failed");

        const steps: UiTarsStep[] = Array.isArray(data.steps) ? data.steps : [];
        if (steps[0]) setTarsTarget(steps[0]);

        const formattedSteps = steps
          .map(
            (s, i) =>
              `${i + 1}. **\`${s.action}\`** ${
                typeof s.x === "number" ? `(${s.x}, ${s.y})` : ""
              } — ${s.description}${s.text ? ` | \`${s.text}\`` : ""}`
          )
          .join("\n");

        const turnId = `tars-${Date.now()}`;
        onUpsertRef.current(
          turnId,
          "assistant",
          `### 🎯 تحليل وكيل UI-TARS للشاشة\n${data.thought ? `> ${data.thought}\n\n` : ""}${
            formattedSteps || data.summary || ""
          }`,
          false
        );
        return true;
      } catch (err: any) {
        setLiveError(err?.message || "UI-TARS error");
        return false;
      } finally {
        setTarsLoading(false);
      }
    },
    [captureVideoFrame, isEn]
  );

  const sendLiveText = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return false;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsReadyRef.current) {
        ensurePlaybackAudioContext();
        currentUserTurnIdRef.current = null;
        currentAiTurnIdRef.current = null;
        onUpsertRef.current(`live-txt-${Date.now()}`, "user", clean, false);
        wsRef.current.send(JSON.stringify({ realtimeInput: { text: clean } }));
        return true;
      }
      return false;
    },
    [ensurePlaybackAudioContext]
  );

  return {
    liveState,
    liveVoice,
    selectLiveVoice,
    liveError,
    setLiveError,
    micActive,
    screenActive,
    cameraActive,
    micLevel,
    aiSpeaking,
    tarsLoading,
    tarsTarget,
    videoRef,
    canvasRef,
    openUnifiedLiveHub,
    stopLiveSession,
    toggleLiveMic,
    toggleVision,
    stopVision,
    notifyPermissionDecision,
    runUiTarsOnScreen,
    sendLiveText,
    isLiveActive: liveState === "connected" || liveState === "connecting" || micActive || screenActive || cameraActive,
  };
}
