
import { elevenLabsClient } from '../../utils/elevenLabsClient';
import { smartSql } from '../../utils/smartSql';
import { Buffer } from 'node:buffer';

export class TTSHandler {
  
  /**
   * Streams TTS and handles logging.
   * @param text Text to speak.
   * @param onAudioChunk Callback for audio chunks.
   * @param sessionId Session ID for billing/logging.
   * @param userId User ID for billing/logging.
   * @param abortSignal Signal to cancel the stream.
   */
  async stream(
    text: string, 
    onAudioChunk: (chunk: Buffer) => void,
    sessionId: string,
    userId: string,
    abortSignal?: AbortSignal
  ): Promise<void> {
    if (!text) return;
    
    try {
      const { stream, characterCount, fromCache } = await elevenLabsClient.textToSpeechStream(
        text, 
        { 
          // Default Raindrop Settings
          voiceId: '21m00Tcm4TlvDq8ikWAM', // Rachel
          stability: 0.5,
          similarityBoost: 0.8
        }, 
        abortSignal
      );

      // Log Cost (approx $0.18 per 1k chars for Turbo)
      // Only log cost if not from cache
      if (!fromCache) {
        const estimatedCost = (characterCount / 1000) * 0.00018; // Very low for Turbo, adjust as needed
        smartSql.logUsage(sessionId, userId, 'TTS', characterCount, estimatedCost);
      } else {
        console.log(`[TTS] Served from cache (0 cost)`);
      }
      
      for await (const chunk of stream) {
        if (abortSignal?.aborted) break;
        onAudioChunk(Buffer.from(chunk));
      }

    } catch (error: any) {
      if (error.message === 'Cancelled') {
        console.log(`[TTS] Stream aborted for session ${sessionId}`);
      } else {
        console.error("[TTS] Streaming failed", error);
      }
    }
  }

  /**
   * Synthesize (Non-streaming wrapper for legacy support)
   */
  async synthesize(text: string): Promise<Buffer> {
    const chunks: Buffer[] = [];
    const { stream } = await elevenLabsClient.textToSpeechStream(text);
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
}

export const ttsHandler = new TTSHandler();
