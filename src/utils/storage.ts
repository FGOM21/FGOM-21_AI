import { ChatSession, AppSettings } from "../types";

const SESSIONS_KEY = "fgom21_ai_sessions_v1";
const SETTINGS_KEY = "fgom21_ai_settings_v1";
const CURRENT_ID_KEY = "fgom21_ai_current_session_id";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  developerModeDefault: false,
  preferredModel: "llama-3.1-8b",
  selectedProvider: "builtin",
  apiKeys: {},
  activeCustomModel: "",
};

export function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to parse sessions from localStorage:", err);
    return [];
  }
}

export function saveSessions(sessions: ChatSession[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch (err) {
    console.error("Failed to save sessions to localStorage:", err);
  }
}

export function getCurrentSessionId(): string | null {
  return localStorage.getItem(CURRENT_ID_KEY);
}

export function setCurrentSessionId(id: string | null): void {
  if (id) {
    localStorage.setItem(CURRENT_ID_KEY, id);
  } else {
    localStorage.removeItem(CURRENT_ID_KEY);
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error("Failed to save settings:", err);
  }
}

export function exportSessionMarkdown(session: ChatSession): void {
  let md = `# ${session.title}\n\n`;
  md += `> تاريخ المحادثة: ${new Date(session.createdAt).toLocaleString("ar-SA")}\n`;
  md += `> النموذج: ${session.model} | وضع المطور: ${session.developerMode ? "مفعّل" : "معطّل"}\n\n---\n\n`;

  session.messages.forEach((msg) => {
    const sender = msg.role === "user" ? "👤 المستخدم" : "🤖 FGOM21 AI";
    md += `### ${sender} (${new Date(msg.timestamp).toLocaleTimeString("ar-SA")})\n\n`;
    if (msg.files && msg.files.length > 0) {
      md += `*الملفات المرفقة: ${msg.files.map((f) => f.name).join(", ")}*\n\n`;
    }
    md += `${msg.content}\n\n---\n\n`;
  });

  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${session.title.replace(/\s+/g, "_")}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSessionJSON(session: ChatSession): void {
  const data = JSON.stringify(session, null, 2);
  const blob = new Blob([data], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${session.title.replace(/\s+/g, "_")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface SessionsBackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  sessionsCount: number;
  sessions: ChatSession[];
}

export function exportAllSessionsBackup(sessions: ChatSession[]): void {
  const payload: SessionsBackupPayload = {
    version: 1,
    app: "FGOM21 AI",
    exportedAt: new Date().toISOString(),
    sessionsCount: sessions.length,
    sessions,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fgom21-chats-backup-${dateStamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAllSessionsMarkdown(sessions: ChatSession[]): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  let md = `# نسخة احتياطية كاملة لمحادثات FGOM21 AI\n\n`;
  md += `> تاريخ التصدير: ${new Date().toLocaleString("ar-SA")}\n`;
  md += `> إجمالي المحادثات: ${sessions.length}\n\n---\n\n`;

  sessions.forEach((session, idx) => {
    md += `## ${idx + 1}. ${session.title}\n\n`;
    md += `> التاريخ: ${new Date(session.createdAt).toLocaleString("ar-SA")} | النموذج: ${session.model}\n\n`;
    session.messages.forEach((msg) => {
      const sender = msg.role === "user" ? "👤 المستخدم" : "🤖 FGOM21 AI";
      md += `### ${sender}\n\n${msg.content}\n\n`;
    });
    md += `---\n\n`;
  });

  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fgom21-chats-backup-${dateStamp}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseSessionsBackup(rawJson: string): {
  sessions: ChatSession[];
  exportedAt?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("ملف النسخة الاحتياطية غير صالح (صيغة JSON تالفة).");
  }

  let candidateList: unknown[] = [];
  let exportedAt: string | undefined;

  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.sessions)) {
      candidateList = obj.sessions;
      if (typeof obj.exportedAt === "string") exportedAt = obj.exportedAt;
    } else if (typeof obj.id === "string" && Array.isArray(obj.messages)) {
      candidateList = [obj];
    }
  }

  const validSessions: ChatSession[] = candidateList
    .filter((item): item is ChatSession => {
      if (!item || typeof item !== "object") return false;
      const s = item as Record<string, unknown>;
      return (
        typeof s.id === "string" &&
        typeof s.title === "string" &&
        Array.isArray(s.messages)
      );
    })
    .map((s) => ({
      ...s,
      createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
      updatedAt: typeof s.updatedAt === "number" ? s.updatedAt : Date.now(),
      model: typeof s.model === "string" ? s.model : "llama-3.1-8b",
      developerMode: Boolean(s.developerMode),
    }));

  if (validSessions.length === 0) {
    throw new Error("لم يتم العثور على أي محادثات صالحة داخل هذا الملف.");
  }

  return { sessions: validSessions, exportedAt };
}

// 🔐 60-Character Alphanumeric Zero-Knowledge Sync & Recovery Key
const RECOVERY_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const LAST_RECOVERY_CODE_KEY = "fgom21_last_recovery_code_v1";

export function generateRecoveryCode60(): string {
  const result: string[] = [];
  const maxValid = Math.floor(256 / RECOVERY_ALPHABET.length) * RECOVERY_ALPHABET.length;
  const buf = new Uint8Array(128);

  while (result.length < 60) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && result.length < 60; i++) {
      if (buf[i] < maxValid) {
        result.push(RECOVERY_ALPHABET[buf[i] % RECOVERY_ALPHABET.length]);
      }
    }
  }
  return result.join("");
}

export function getSavedRecoveryCode(): string {
  try {
    return localStorage.getItem(LAST_RECOVERY_CODE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveRecoveryCodeLocally(code: string): void {
  try {
    if (code) {
      localStorage.setItem(LAST_RECOVERY_CODE_KEY, code);
    } else {
      localStorage.removeItem(LAST_RECOVERY_CODE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function deriveVaultMaterials(code60: string): Promise<{ vaultId: string; aesKey: CryptoKey }> {
  if (!window.crypto?.subtle) {
    throw new Error("التشفير السحابي يتطلب اتصالاً آمناً (HTTPS أو localhost).");
  }
  const encoder = new TextEncoder();
  const idHash = await crypto.subtle.digest("SHA-256", encoder.encode(`fgom21:vault-id:${code60}`));
  const keyHash = await crypto.subtle.digest("SHA-256", encoder.encode(`fgom21:vault-key:${code60}`));
  const aesKey = await crypto.subtle.importKey(
    "raw",
    keyHash,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
  return { vaultId: bytesToHex(idHash), aesKey };
}

export async function deriveVaultIdFromCode(code60: string): Promise<string> {
  const { vaultId } = await deriveVaultMaterials(code60);
  return vaultId;
}

export async function encryptSessionsWithCode(
  sessions: ChatSession[],
  code60: string
): Promise<{ vaultId: string; iv: string; ciphertext: string }> {
  const { vaultId, aesKey } = await deriveVaultMaterials(code60);
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const payload: SessionsBackupPayload = {
    version: 1,
    app: "FGOM21 AI",
    exportedAt: new Date().toISOString(),
    sessionsCount: sessions.length,
    sessions,
  };
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBytes },
    aesKey,
    encoded
  );
  return {
    vaultId,
    iv: bytesToBase64(ivBytes),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
  };
}

export async function decryptSessionsWithCode(
  ivBase64: string,
  ciphertextBase64: string,
  code60: string
): Promise<ChatSession[]> {
  const { aesKey } = await deriveVaultMaterials(code60);
  const ivBytes = base64ToBytes(ivBase64);
  const cipherBytes = base64ToBytes(ciphertextBase64);
  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBytes.buffer as ArrayBuffer },
      aesKey,
      cipherBytes.buffer as ArrayBuffer
    );
    const jsonText = new TextDecoder().decode(decryptedBuffer);
    const { sessions } = parseSessionsBackup(jsonText);
    return sessions;
  } catch {
    throw new Error("فشل فك تشفير النسخة الاحتياطية. تأكد من صحة الكود المكون من 60 خانة.");
  }
}
