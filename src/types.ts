
export enum AppMode {
  LIVE_AGENT = 'LIVE_AGENT',
  SMART_CHAT = 'SMART_CHAT',
  IMAGE_GEN = 'IMAGE_GEN',
  VIDEO_GEN = 'VIDEO_GEN',
  TTS = 'TTS',
  RAINDROP = 'RAINDROP',
  HISTORY = 'HISTORY',
  BILLING = 'BILLING'
}

export interface User {
  id: string;
  email: string;
  name: string;
  token: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model' | 'system' | 'agent';
  text: string;
  image?: string;
  audio?: string;
  groundingMetadata?: GroundingMetadata;
  timestamp: number;
}

export interface GroundingMetadata {
  searchEntryPoint?: { renderedContent: string };
  groundingChunks?: Array<{
    web?: { uri: string; title: string };
    maps?: { uri: string; title: string; placeAnswerSources?: unknown[] };
  }>;
}

export interface ImageGenerationConfig {
  aspectRatio: string;
  imageSize: "1K" | "2K" | "4K";
}

export enum VoiceName {
  Puck = 'Puck',
  Charon = 'Charon',
  Kore = 'Kore',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr'
}

export interface UsageLog {
  id: number;
  session_id: string;
  event_type: 'STT' | 'TTS' | 'INFERENCE';
  tokens: number;
  cost: number;
  timestamp: string;
}

export interface SessionHistory {
  session_id: string;
  started_at: string;
  ended_at?: string;
  transcript_summary?: string;
  messages: Message[];
  type: 'SMART_CHAT' | 'RAINDROP' | 'LIVE';
}

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  code?: string | number;
}
