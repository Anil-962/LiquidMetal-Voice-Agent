import { vultrClient } from '../../utils/vultrClient';
import { Buffer } from 'node:buffer';
import { pcmToWav } from '../../utils/audioHelpers';

export class BucketsHandler {
  
  /**
   * Saves raw input audio (PCM -> WAV)
   */
  async saveRawInput(sessionId: string, timestamp: number, pcmData: Buffer): Promise<string> {
    const wavData = pcmToWav(pcmData, 16000); // Input usually 16kHz
    const path = `audio/raw/${sessionId}/${timestamp}.wav`;
    return vultrClient.uploadToBucket(path, wavData);
  }

  /**
   * Saves TTS output audio (Assuming MP3 from ElevenLabs, or WAV)
   */
  async saveTTSOutput(sessionId: string, timestamp: number, audioData: Buffer): Promise<string> {
    // ElevenLabs usually returns MP3 by default, but if we configured PCM, we'd wrap it.
    // Assuming MP3 here for output as it's standard for playback URLs.
    // If PCM, we would use pcmToWav(audioData, 24000).
    const path = `audio/tts/${sessionId}/${timestamp}.mp3`;
    return vultrClient.uploadToBucket(path, audioData);
  }

  /**
   * Saves conversation turn transcript metadata
   */
  async saveTranscript(
    sessionId: string, 
    timestamp: number, 
    data: { userText: string; agentText: string; metadata?: any }
  ): Promise<string> {
    const jsonBuffer = Buffer.from(JSON.stringify(data, null, 2));
    const path = `transcripts/${sessionId}/${timestamp}.json`;
    return vultrClient.uploadToBucket(path, jsonBuffer);
  }
}

export const bucketsHandler = new BucketsHandler();