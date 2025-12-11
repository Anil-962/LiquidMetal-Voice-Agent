export interface AudioMessage {
  type: 'audio';
  data: string; // Base64
  sampleRate?: number;
}

export interface TextMessage {
  type: 'text' | 'transcription' | 'system';
  content: string;
}

export interface MCPContext {
  sessionId: string;
  userId?: string;
  history: Array<{ role: 'user' | 'agent'; content: string }>;
}

export interface Entity {
  name: string;
  type: string; // e.g., 'PERSON', 'LOCATION', 'DATE'
  value: string;
}

export interface SmartInferenceResponse {
  text: string;           // The conversational response
  intent: string;         // e.g., 'greeting', 'query_weather', 'command'
  sentiment: 'positive' | 'neutral' | 'negative';
  entities: Entity[];
  confidence: number;     // 0.0 to 1.0
  latencyMs?: number;     // Processing time
}