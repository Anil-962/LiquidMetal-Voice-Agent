import axios, { AxiosInstance, AxiosError } from 'axios';
import FormData from 'form-data';
import { Buffer } from 'node:buffer';
import { CONFIG } from './config';

export interface TTSOptions {
  voiceId?: string;
  modelId?: string; // e.g. 'eleven_turbo_v2_5', 'eleven_multilingual_v2'
  stability?: number;
  similarityBoost?: number;
  style?: number;
  useSpeakerBoost?: boolean;
}

export interface STTOptions {
  modelId?: string; // e.g. 'scribe_v1'
  languageCode?: string; // e.g. 'en', 'es'
  tagAudioEvents?: boolean; // Detect laughter, etc.
}

export class ElevenLabsClient {
  private apiKey: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';
  private client: AxiosInstance;

  constructor() {
    this.apiKey = CONFIG.ELEVENLABS_API_KEY;
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'xi-api-key': this.apiKey,
      },
      timeout: 60000, // 60s timeout for longer generations/transcriptions
    });
  }

  /**
   * Text-to-Speech: Converts text to audio buffer
   */
  async textToSpeech(text: string, options: TTSOptions = {}): Promise<Buffer> {
    const voiceId = options.voiceId || '21m00Tcm4TlvDq8ikWAM'; // Default to Rachel
    const modelId = options.modelId || 'eleven_turbo_v2_5'; // Default to Turbo 2.5 for latency

    try {
      const response = await this.client.post(
        `/text-to-speech/${voiceId}`,
        {
          text,
          model_id: modelId,
          voice_settings: {
            stability: options.stability ?? 0.5,
            similarity_boost: options.similarityBoost ?? 0.75,
            style: options.style ?? 0.0,
            use_speaker_boost: options.useSpeakerBoost ?? true,
          }
        },
        {
          responseType: 'arraybuffer',
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return Buffer.from(response.data);
    } catch (error) {
      this.handleError(error, 'Text-to-Speech');
      throw error; // Re-throw after logging
    }
  }

  /**
   * Speech-to-Text: Transcribes audio buffer to text using Scribe
   */
  async speechToText(audioBuffer: Buffer, options: STTOptions = {}): Promise<string> {
    try {
      const form = new FormData();
      
      // 'file' is required. Filename and contentType help the API detect format.
      form.append('file', audioBuffer, {
        filename: 'audio.wav',
        contentType: 'audio/wav',
      });
      
      form.append('model_id', options.modelId || 'scribe_v1');
      
      if (options.languageCode) {
        form.append('language_code', options.languageCode);
      }
      
      if (options.tagAudioEvents) {
        form.append('tag_audio_events', 'true');
      }

      const response = await this.client.post('/speech-to-text', form, {
        headers: {
          ...form.getHeaders(),
        },
      });

      return response.data.text || "";
    } catch (error) {
      this.handleError(error, 'Speech-to-Text');
      // Return empty string on failure to allow graceful degradation
      return "";
    }
  }

  /**
   * Helper: Get available voices
   */
  async getVoices(): Promise<any[]> {
    try {
      const response = await this.client.get('/voices');
      return response.data.voices;
    } catch (error) {
      this.handleError(error, 'Get Voices');
      return [];
    }
  }

  /**
   * Centralized Error Handling
   */
  private handleError(error: unknown, context: string) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      const status = axiosError.response?.status;
      const data = axiosError.response?.data;
      
      // Parse buffer error message if present
      let message = axiosError.message;
      if (data instanceof Buffer) {
        try {
          const json = JSON.parse(data.toString());
          message = json.detail?.message || json.message || message;
        } catch (e) { /* ignore */ }
      } else if (typeof data === 'object' && data !== null) {
        // @ts-ignore
        message = (data as any).detail?.message || (data as any).message || message;
      }

      console.error(`[ElevenLabs] ${context} Error (${status}): ${message}`);

      if (status === 401) {
        console.error('[ElevenLabs] Critical: API Key is invalid or missing.');
      } else if (status === 429) {
        console.warn('[ElevenLabs] Warning: Rate limit or quota exceeded.');
      }
    } else {
      console.error(`[ElevenLabs] ${context} Unexpected Error:`, error);
    }
  }
}

export const elevenLabsClient = new ElevenLabsClient();