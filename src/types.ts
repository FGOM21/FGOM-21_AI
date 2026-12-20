export interface CodeFile {
  id: string;
  name: string;
  content: string;
  size: number;
  lines: number;
  language: string;
  isImage?: boolean;
  dataUrl?: string;
  mimeType?: string;
}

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

export type LivePermissionTarget =
  | "screen"
  | "camera"
  | "uitars"
  | "n8n"
  | "vscode"
  | "agent"
  | "github3d"
  | "security";

export interface LivePermissionRequest {
  target: LivePermissionTarget;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  model?: string;
  modelUsed?: string;
  developerMode?: boolean;
  files?: Array<{ name: string; size: number; language: string; isImage?: boolean; dataUrl?: string }>;
  research?: WebResearchPayload;
  researchStatus?: string;
  permissionRequest?: LivePermissionRequest;
  isStreaming?: boolean;
  error?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  model: string;
  developerMode: boolean;
  messages: ChatMessage[];
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  badge: string;
  description: string;
  cfModel?: string | null;
}

export type ChatFontSize = "normal" | "large" | "xlarge";

export type AIProviderId =
  | "builtin"
  | "gemini"
  | "openai"
  | "groq"
  | "deepseek"
  | "anthropic"
  | "openrouter"
  | "cloudflare"
  | "mistral";

export interface CustomApiKeys {
  gemini?: string;
  openai?: string;
  groq?: string;
  deepseek?: string;
  anthropic?: string;
  openrouter?: string;
  mistral?: string;
  cloudflareToken?: string;
  cloudflareAccountId?: string;
}

export type AILanguageMode = "auto" | "ar" | "en" | "bilingual";

export interface AppSettings {
  theme: "dark" | "light";
  language?: "ar" | "en";
  aiLanguage?: AILanguageMode;
  developerModeDefault: boolean;
  preferredModel: string;
  selectedProvider?: AIProviderId | string;
  apiKeys?: CustomApiKeys;
  activeCustomModel?: string;
  cfAccountId?: string;
  cfApiToken?: string;
  customSystemPrompt?: string;
}

export interface ProviderDefinition {
  id: AIProviderId;
  name: string;
  nameEn?: string;
  badge: string;
  badgeEn?: string;
  icon: string;
  description: string;
  descriptionEn?: string;
  keyPlaceholder: string;
  keyPlaceholderEn?: string;
  keyHelpUrl: string;
  defaultModel: string;
  availableModels: Array<{ id: string; name: string; nameEn?: string; tag?: string; tagEn?: string }>;
}
