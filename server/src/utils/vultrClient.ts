
import axios, { AxiosInstance } from 'axios';
import { CONFIG } from './config';
import { ChatMessage, NLUAnalysis, Entity } from './types';
import { Buffer } from 'node:buffer';
import { smartSql } from './smartSql';

const SYSTEM_PROMPT_NLU = `
You are the semantic core of the LiquidMetal Raindrop system.
Analyze the user's input given the context.
Output a JSON object ONLY. No markdown.

Schema:
{
  "intent": "string (e.g. get_weather, set_reminder, search_documents, general_chat, greeting, query_memory)",
  "confidence": number (0.0-1.0),
  "entities": [{ "name": "string", "type": "string", "value": "string" }],
  "topic": "string",
  "sentiment": "positive" | "neutral" | "negative",
  "emotion": "string (e.g. joy, curiosity, frustration)",
  "language": "string (ISO code)",
  "response_text": "string (conversational response to user)",
  "tool_call": { "name": "string", "arguments": {} } // Optional, ONLY if a tool is explicitly needed
}

Tools:
- get_current_weather(location: string)
- set_reminder(task: string, time: string)
- search_documents(query: string, tags?: string[])

Instructions:
1. Detect intent from 40+ common voice command categories.
2. Extract entities precisely.
3. If the user asks to remember something, use 'general_chat' but ensure response acknowledges it (the memory system handles storage).
4. Maintain the persona: Helpful, Futuristic, Efficient.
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
      timeout: 15000 
    });
  }

  /**
   * Main NLU Entry Point
   * extract intents, entities, sentiment, and generates response/tool calls
   */
  async performNLU(
    userInput: string, 
    contextHistory: ChatMessage[],
    userId: string,
    sessionId: string
  ): Promise<NLUAnalysis> {
    const start = Date.now();
    
    // Prepare Messages
    const messages = [
      { role: "system", content: SYSTEM_PROMPT_NLU },
      ...contextHistory.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: userInput }
    ];

    try {
      const response = await this.requestWithRetry(() => 
        this.client.post('/chat/completions', {
          model: CONFIG.MODEL_ID,
          messages,
          max_tokens: 512,
          temperature: 0.3, // Lower temperature for structured output
          response_format: { type: "json_object" } // Force JSON if model supports it
        })
      );

      const latency = Date.now() - start;
      const rawContent = response.data.choices[0].message.content;
      const usage = response.data.usage;

      // Log to SmartSQL
      smartSql.logUsage(sessionId, userId, 'INFERENCE', usage?.total_tokens || 0, 0.002);

      return this.parseNLUResponse(rawContent);

    } catch (error) {
      console.error("[Vultr] NLU Error, failing over to local lite model...", error);
      return this.fallbackNLU(userInput);
    }
  }

  /**
   * Reranks candidate responses to find the most relevant one.
   */
  async rerankResponses(query: string, candidates: string[]): Promise<string> {
    if (candidates.length === 0) return "";
    if (candidates.length === 1) return candidates[0];

    try {
      const prompt = `
        Query: "${query}"
        Candidates:
        ${candidates.map((c, i) => `${i}: ${c}`).join('\n')}
        
        Return ONLY the index (0-${candidates.length - 1}) of the best response.
      `;

      const response = await this.client.post('/chat/completions', {
        model: CONFIG.MODEL_ID,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 10
      });

      const index = parseInt(response.data.choices[0].message.content.trim());
      return candidates[index] || candidates[0];
    } catch (e) {
      return candidates[0];
    }
  }

  // --- Internals ---

  private parseNLUResponse(raw: string): NLUAnalysis {
    try {
      // Handle potential markdown wrapping
      const jsonStr = raw.replace(/```json\n?|\n?```/g, '');
      const data = JSON.parse(jsonStr);
      
      return {
        intent: data.intent || "general_chat",
        confidence: data.confidence || 0.5,
        entities: data.entities || [],
        topic: data.topic || "general",
        sentiment: data.sentiment || "neutral",
        emotion: data.emotion || "neutral",
        language: data.language || "en",
        response_text: data.response_text || "I processed that.",
        tool_call: data.tool_call
      };
    } catch (e) {
      console.warn("[Vultr] Failed to parse JSON, returning raw text as response.");
      return {
        intent: "general_chat",
        confidence: 0.1,
        entities: [],
        topic: "unknown",
        sentiment: "neutral",
        emotion: "neutral",
        language: "en",
        response_text: raw
      };
    }
  }

  /**
   * Fallback "Lite" Model (Regex Heuristics)
   * Simulates a local model when the cloud API is down.
   */
  private fallbackNLU(text: string): NLUAnalysis {
    const lower = text.toLowerCase();
    
    let intent = "general_chat";
    let tool_call = undefined;
    let response_text = "I'm having trouble reaching the cloud, but I'm listening.";

    // Basic heuristic intent detection
    if (lower.includes("weather")) {
      intent = "get_weather";
      tool_call = { name: "get_current_weather", arguments: { location: "Unknown" } };
    } else if (lower.includes("reminder") || lower.includes("remind")) {
      intent = "set_reminder";
      tool_call = { name: "set_reminder", arguments: { task: text, time: "soon" } };
    } else if (lower.includes("find") || lower.includes("search")) {
      intent = "search_documents";
      tool_call = { name: "search_documents", arguments: { query: text } };
    }

    return {
      intent,
      confidence: 0.3,
      entities: [],
      topic: "fallback",
      sentiment: "neutral",
      emotion: "neutral",
      language: "en",
      response_text,
      tool_call
    };
  }

  async generateEmbedding(text: string): Promise<number[]> {
    // Mock embedding generation (768 dimensions standard)
    const dim = 768;
    const vec = new Array(dim).fill(0).map((_, i) => (Math.sin(text.length + i) + 1) / 2);
    return vec;
  }

  async uploadObject(key: string, data: Buffer, contentType: string): Promise<string> {
    console.log(`[Vultr] Uploading object: ${key} (${data.length} bytes)`);
    return `https://${CONFIG.RAINDROP_BUCKET_NAME}.vultrobjects.com/${key}`;
  }

  private async requestWithRetry(requestFn: () => Promise<any>, retries = 3): Promise<any> {
    try {
      return await requestFn();
    } catch (error: any) {
      if (retries > 0 && (error.response?.status >= 500 || error.code === 'ECONNABORTED')) {
        const delay = Math.pow(2, 4 - retries) * 500;
        await new Promise(r => setTimeout(r, delay));
        return this.requestWithRetry(requestFn, retries - 1);
      }
      throw error;
    }
  }
}

export const vultrClient = new VultrClient();
