
import { elevenLabsClient } from '../../utils/elevenLabsClient';
import { Buffer } from 'node:buffer';

export class STTHandler {
  async transcribe(audioBuffer: Buffer): Promise<string> {
    if (audioBuffer.length < 500) return ""; // Noise Gate
    return await elevenLabsClient.speechToText(audioBuffer);
  }
}

export const sttHandler = new STTHandler();
