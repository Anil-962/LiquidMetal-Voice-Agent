import { elevenLabsClient } from '../../utils/elevenLabsClient';
import { Buffer } from 'node:buffer';

export class STTHandler {
  
  /**
   * Transcribe audio buffer to text
   * @param audioBuffer PCM or WAV audio buffer
   */
  async transcribe(audioBuffer: Buffer): Promise<string> {
    if (audioBuffer.length < 100) return ""; // Ignore silence/noise
    
    console.log(`[STT] Transcribing ${audioBuffer.length} bytes via ElevenLabs Scribe...`);
    
    // Convert to WAV if raw PCM (optional, but good practice if STT expects container format)
    // Note: If audioBuffer is already WAV from client, this is fine.
    // Assuming the client sends WAV or the STT endpoint can handle raw with correct headers.
    // For robustness, usually it's best to send WAV.
    
    const text = await elevenLabsClient.speechToText(audioBuffer, {
      modelId: 'scribe_v1',
      tagAudioEvents: false
    });

    if (text) {
      console.log(`[STT] Result: "${text}"`);
    } else {
      console.log(`[STT] No transcription result.`);
    }
    
    return text;
  }
}

export const sttHandler = new STTHandler();