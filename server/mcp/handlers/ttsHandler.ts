import { elevenLabsClient } from '../../utils/elevenLabsClient';
import { Buffer } from 'node:buffer';

export class TTSHandler {
  
  /**
   * Synthesize text to speech
   * @param text The text to speak
   * @param voiceId Optional specific voice ID (defaults to system default)
   */
  async synthesize(text: string, voiceId?: string): Promise<Buffer> {
    const previewText = text.length > 30 ? text.substring(0, 30) + '...' : text;
    console.log(`[TTS] Synthesizing: "${previewText}"`);
    
    // We can map internal Raindrop voice names to ElevenLabs Voice IDs here if needed
    // For now, we pass the ID directly or let the client use its default
    return await elevenLabsClient.textToSpeech(text, {
      voiceId: voiceId,
      modelId: 'eleven_turbo_v2_5', // Use Turbo for low latency in conversational agent
      stability: 0.5,
      similarityBoost: 0.8
    });
  }
}

export const ttsHandler = new TTSHandler();