import axios, { AxiosInstance, AxiosError } from 'axios';
import { CONFIG } from './config';
import { Buffer } from 'node:buffer';
import { SmartInferenceResponse, MCPContext } from './types';

const MAX_RETRIES = 3;
const INITIAL_BACKOFF_MS = 500;
const SYSTEM_PROMPT = `
You are the brain of the LiquidMetal Raindrop Voice Agent.
You must analyze the user's input and provide a JSON response.
Do not output markdown code blocks. Output raw JSON only.

Structure your response exactly like this:
{
  "text": "Your conversational response to the user here.",
  "intent": "The intent of the user (e.g., greeting, ask_weather, unknown)",
  "sentiment": "positive" | "neutral" | "negative",
  "entities": [ { "name": "entity_name", "type": "entity_type", "value": "extracted_value" } ],
  "confidence": 0.95
}

Keep responses concise, helpful, and conversational.
`;

export class VultrClient {
  private apiKey: string;
  private client: AxiosInstance;

  constructor() {
    this.apiKey = CONFIG.VULTR_API_KEY;
    this.client = axios.create({
      baseURL: CONFIG.VULTR_INFERENCE_URL,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000 // 10s timeout
    });
  }

  /**
   * SmartInference: Calls hosted LLM on Vultr GPU with retry logic
   */
  async runInference(transcript: string, history: MCPContext['history']): Promise<SmartInferenceResponse> {
    const start = Date.now();
    
    // Format history for Vultr (OpenAI-compatible schema)
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map(h => ({ 
        role: h.role === 'agent' ? 'assistant' : 'user', 
        content: h.content 
      })),
      { role: "user", content: transcript }
    ];

    const payload = {
      model: "zephyr-7b-beta-Q5_K_M", // Example model hosted on Vultr
      messages: messages,
      max_tokens: 256,
      temperature: 0.7,
      stream: false
    };

    try {
      const result = await this.requestWithRetry(payload);
      
      const latency = Date.now() - start;
      console.log(`[SmartInference] Latency: ${latency}ms | Model: ${payload.model}`);

      return {
        ...this.parseResponse(result),
        latencyMs: latency
      };

    } catch (error) {
      console.error("[SmartInference] Fatal Error:", error);
      // Fallback response to keep the voice agent alive
      return {
        text: "I'm sorry, I'm having trouble connecting to my neural core right now.",
        intent: "error",
        sentiment: "neutral",
        entities: [],
        confidence: 0,
        latencyMs: Date.now() - start
      };
    }
  }

  /**
   * SmartBuckets: Uploads raw logs to Object Storage
   */
  async uploadToBucket(filename: string, data: Buffer): Promise<string> {
    // Stub implementation - In prod use @aws-sdk/client-s3 pointing to Vultr
    console.log(`[SmartBuckets] Uploading ${filename} (${data.length} bytes) to ${CONFIG.RAINDROP_BUCKET_NAME}`);
    return `s3://${CONFIG.RAINDROP_BUCKET_NAME}/${filename}`;
  }

  /**
   * Exponential Backoff Retry Logic
   */
  private async requestWithRetry(payload: any, retries = 0): Promise<any> {
    try {
      const response = await this.client.post('/chat/completions', payload);
      return response.data;
    } catch (error) {
      if (retries >= MAX_RETRIES) throw error;

      const isRetryable = this.isRetryableError(error);
      if (!isRetryable) throw error;

      const delay = INITIAL_BACKOFF_MS * Math.pow(2, retries);
      console.warn(`[SmartInference] Request failed. Retrying in ${delay}ms... (Attempt ${retries + 1}/${MAX_RETRIES})`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      return this.requestWithRetry(payload, retries + 1);
    }
  }

  /**
   * Determines if error is transient
   */
  private isRetryableError(error: any): boolean {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      // Retry on 429 (Rate Limit) or 5xx (Server Errors)
      return status === 429 || (status !== undefined && status >= 500);
    }
    return false;
  }

  /**
   * Normalizes LLM Output to ensure JSON structure
   */
  private parseResponse(apiResponse: any): Omit<SmartInferenceResponse, 'latencyMs'> {
    try {
      const rawContent = apiResponse.choices?.[0]?.message?.content || "";
      
      // Attempt to extract JSON if wrapped in markdown blocks
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : rawContent;

      const parsed = JSON.parse(jsonStr);
      
      return {
        text: parsed.text || rawContent,
        intent: parsed.intent || "unknown",
        sentiment: parsed.sentiment || "neutral",
        entities: Array.isArray(parsed.entities) ? parsed.entities : [],
        confidence: parsed.confidence || 1.0
      };

    } catch (e) {
      console.warn("[SmartInference] Failed to parse JSON response. Fallback to raw text.");
      // Fallback if model failed to output JSON
      return {
        text: apiResponse.choices?.[0]?.message?.content || "I didn't quite catch that.",
        intent: "parsing_error",
        sentiment: "neutral",
        entities: [],
        confidence: 0.5
      };
    }
  }
}

export const vultrClient = new VultrClient();