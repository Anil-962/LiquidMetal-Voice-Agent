
export interface AudioMessage {
  type: 'audio';
  data: string; // Base64
}

export interface ControlMessage {
  type: 'interrupt' | 'config' | 'error' | 'transcription' | 'thought' | 'text_response' | 'metrics';
  content?: string;
  latency?: number;
}

export type WebSocketMessage = AudioMessage | ControlMessage;

// --- SmartMemory Types ---

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  timestamp?: number;
}

export interface MemoryEntry {
  id: number;
  userId: string;
  content: string;
  embedding: number[]; 
  type: 'fact' | 'summary' | 'preference';
  relevanceScore?: number; 
  createdAt: Date;
}

export interface UserPreference {
  userId: string;
  voiceId: string;
  speakingRate: number;
  language: string;
  systemPromptOverride?: string;
}

export interface MCPContext {
  sessionId: string;
  userId: string;
  userProfile: UserPreference;
  shortTermHistory: ChatMessage[];
  relevantMemories: MemoryEntry[];
}

// --- NLU & Inference Types ---

export interface Entity {
  name: string;
  type: string; // e.g., 'LOCATION', 'DATE', 'PERSON', 'TOPIC'
  value: string;
}

export interface NLUAnalysis {
  intent: string;
  confidence: number;
  entities: Entity[];
  topic: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  emotion: string; // e.g., 'joy', 'confusion', 'urgency'
  language: string;
  response_text: string; // Primary generated response
  tool_call?: {
    name: string;
    arguments: any;
  };
}

export interface InferenceResult {
  text: string;
  toolCalls?: ToolCall[];
  tokensUsed: number;
}

// --- SmartBuckets Types ---

export interface ArtifactMetadata {
  contentType: string;
  durationMs?: number;
  modelId?: string;
  tags: string[];
  sentiment?: string;
}

// --- Shared Utils ---

export interface ToolCall {
  id: string;
  function: {
    name: string;
    arguments: string; // JSON string
  };
}
