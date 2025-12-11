
import { WebSocket } from 'ws';
import { Buffer } from 'node:buffer';
import { sttHandler } from '../handlers/sttHandler';
import { nluHandler } from '../handlers/nluHandler';
import { ttsHandler } from '../handlers/ttsHandler';
import { safetyHandler } from '../handlers/safetyHandler';
import { bucketsHandler } from '../handlers/bucketsHandler';
import { smartSql } from '../../utils/smartSql';

export class VoicePipeline {
  private sessionId: string;
  private userId: string;
  private ws: WebSocket;
  private isSpeaking: boolean = false;
  private currentTTSRequest: AbortController | null = null; 

  constructor(sessionId: string, userId: string, ws: WebSocket) {
    this.sessionId = sessionId;
    this.userId = userId;
    this.ws = ws;
  }

  async handleAudioInput(pcmData: Buffer) {
    const timestamp = Date.now();

    // 1. Interrupt Handling
    if (this.isSpeaking) {
      this.interrupt();
    }

    // 2. Save Raw Audio (SmartBuckets)
    bucketsHandler.saveRawInput(this.sessionId, timestamp, pcmData)
      .catch(e => console.error("Bucket save failed", e));

    // 3. STT
    const transcription = await sttHandler.transcribe(pcmData);
    if (!transcription || transcription.length < 2) return; 

    this.sendControl('transcription', transcription);

    // 4. Safety Check
    if (!safetyHandler.isSafe(transcription)) {
      const response = "I cannot process that request due to safety protocols.";
      await this.speak(response);
      return;
    }

    // 5. NLU & Logic (SmartMemory Integration)
    const startNLU = Date.now();
    this.sendControl('thought', "Thinking...");
    
    // Pass userId to NLU so it can perform RAG
    const responseText = await nluHandler.process(this.sessionId, this.userId, transcription);
    
    // Log Metrics (SmartSQL)
    smartSql.logUsage(this.sessionId, this.userId, 'INFERENCE', responseText.length, 0.001);
    
    // 6. TTS & Streaming Output
    await this.speak(responseText);
  }

  async speak(text: string) {
    this.isSpeaking = true;
    this.currentTTSRequest = new AbortController();

    try {
      // Stream audio to client
      const chunks: Buffer[] = [];
      
      await ttsHandler.stream(
        text, 
        (chunk) => {
          if (!this.isSpeaking) return; 
          
          // Collect chunks for saving later
          chunks.push(chunk);

          if (this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
              type: 'audio',
              data: chunk.toString('base64')
            }));
          }
        },
        this.sessionId,
        this.userId,
        this.currentTTSRequest.signal
      );

      // Save complete TTS audio to SmartBuckets
      const fullAudio = Buffer.concat(chunks);
      if (fullAudio.length > 0) {
        bucketsHandler.saveTTSOutput(this.sessionId, Date.now(), fullAudio)
          .catch(err => console.error("Failed to save TTS output", err));
      }

    } catch (e) {
      console.error("TTS Pipeline Error", e);
    } finally {
      this.isSpeaking = false;
    }
  }

  interrupt() {
    console.log(`[Pipeline] Interrupted session ${this.sessionId}`);
    this.isSpeaking = false;
    this.currentTTSRequest?.abort();
    this.currentTTSRequest = null;
    this.sendControl('interrupt');
  }

  private sendControl(type: string, content?: string) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, content }));
    }
  }
}
