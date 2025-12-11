
import axios, { AxiosInstance, AxiosError } from 'axios';
import FormData from 'form-data';
import { Buffer } from 'node:buffer';
import { Readable, PassThrough } from 'stream';
import { CONFIG } from './config';
import crypto from 'crypto';

// --- Types ---

export interface TTSConfig {
  voiceId?: string;
  modelId?: string;
  stability?: number;
  similarityBoost?: number;
  style?: number;
  useSpeakerBoost?: boolean;
}

export interface TTSResponse {
  stream: Readable;
  characterCount: number;
  fromCache: boolean;
}

export interface STTConfig {
  modelId?: string;
  languageCode?: string;
  diarize?: boolean;
}

export interface ElevenLabsError {
  status: number;
  message: string;
  code?: string;
}

// --- Client ---

export class ElevenLabsClient {
  private apiKey: string;
  private client: AxiosInstance;
  
  // Simple in-memory LRU Cache (Key -> Audio Buffer)
  private cache: Map<string, Buffer> = new Map();
  private readonly MAX_CACHE_SIZE = 100;

  constructor() {
    this.apiKey = CONFIG.ELEVENLABS_API_KEY;
    this.client = axios.create({
      baseURL: 'https://api.elevenlabs.io/v1',
      headers: { 'xi-api-key': this.apiKey },
      timeout: 30000,
    });
  }

  /**
   * Generates TTS Audio with Streaming, Caching, and Retry logic.
   */
  async textToSpeechStream(
    text: string, 
    config: TTSConfig = {}, 
    abortSignal?: AbortSignal
  ): Promise<TTSResponse> {
    const voiceId = config.voiceId || CONFIG.VOICE_ID;
    const modelId = config.modelId || 'eleven_turbo_v2_5';
    
    // 1. Check Cache
    const cacheKey = this.generateCacheKey(text, voiceId, modelId, config);
    if (this.cache.has(cacheKey)) {
      console.log(`[ElevenLabs] Cache Hit for: "${text.substring(0, 20)}..."`);
      const buffer = this.cache.get(cacheKey)!;
      const stream = new Readable();
      stream.push(buffer);
      stream.push(null);
      return { stream, characterCount: text.length, fromCache: true };
    }

    // 2. Prepare Request
    const payload = {
      text,
      model_id: modelId,
      voice_settings: {
        stability: config.stability ?? 0.5,
        similarity_boost: config.similarityBoost ?? 0.75,
        style: config.style ?? 0.0,
        use_speaker_boost: config.useSpeakerBoost ?? true,
      }
    };

    try {
      // 3. Execute with Retry
      const response = await this.requestWithRetry(
        () => this.client.post(
          `/text-to-speech/${voiceId}/stream?optimize_streaming_latency=2`,
          payload,
          { 
            responseType: 'stream',
            signal: abortSignal 
          }
        )
      );

      // 4. Tee stream for Caching
      const outputStream = new PassThrough();
      const cacheCollector: Buffer[] = [];

      response.data.on('data', (chunk: Buffer) => {
        outputStream.write(chunk);
        cacheCollector.push(chunk);
      });

      response.data.on('end', () => {
        outputStream.end();
        // Save to cache on completion
        const fullBuffer = Buffer.concat(cacheCollector);
        this.addToCache(cacheKey, fullBuffer);
      });

      response.data.on('error', (err: any) => {
        outputStream.emit('error', err);
      });

      return { 
        stream: outputStream, 
        characterCount: text.length, 
        fromCache: false 
      };

    } catch (error) {
      if (axios.isCancel(error)) {
        console.log('[ElevenLabs] TTS Request Cancelled');
        throw new Error('Cancelled');
      }
      throw this.normalizeError(error);
    }
  }

  /**
   * Transcribes Audio using Scribe.
   */
  async speechToText(audioBuffer: Buffer, config: STTConfig = {}): Promise<string> {
    const form = new FormData();
    form.append('file', audioBuffer, { filename: 'audio.wav', contentType: 'audio/wav' });
    form.append('model_id', config.modelId || 'scribe_v1');
    if (config.languageCode) form.append('language_code', config.languageCode);
    if (config.diarize) form.append('diarize', 'true');

    try {
      const response = await this.requestWithRetry(
        () => this.client.post('/speech-to-text', form, { headers: form.getHeaders() })
      );
      return response.data.text || "";
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  // --- Utils ---

  private generateCacheKey(text: string, voiceId: string, modelId: string, settings: any): string {
    const hash = crypto.createHash('md5');
    hash.update(text + voiceId + modelId + JSON.stringify(settings));
    return hash.digest('hex');
  }

  private addToCache(key: string, data: Buffer) {
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(key, data);
  }

  private async requestWithRetry(requestFn: () => Promise<any>, retries = 3): Promise<any> {
    try {
      return await requestFn();
    } catch (error: any) {
      const status = error.response?.status;
      
      // Retry on 429 (Rate Limit) or 5xx (Server Error)
      if (retries > 0 && (status === 429 || (status >= 500 && status < 600))) {
        const delay = Math.pow(2, 4 - retries) * 500; // Exponential backoff
        console.warn(`[ElevenLabs] Retrying request (${status})... waiting ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
        return this.requestWithRetry(requestFn, retries - 1);
      }
      throw error;
    }
  }

  private normalizeError(error: any): ElevenLabsError {
    if (axios.isAxiosError(error)) {
      return {
        status: error.response?.status || 500,
        message: error.response?.data?.detail?.message || error.message,
        code: error.code
      };
    }
    return { status: 500, message: 'Unknown Error' };
  }
}

export const elevenLabsClient = new ElevenLabsClient();
