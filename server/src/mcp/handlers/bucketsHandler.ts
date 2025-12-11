import { vultrClient } from '../../utils/vultrClient';
import { Buffer } from 'node:buffer';
import { ArtifactMetadata } from '../../utils/types';

export class BucketsHandler {
  
  /**
   * Stores an artifact with an associated metadata JSON sidecar.
   */
  private async storeWithMetadata(
    path: string, 
    data: Buffer, 
    metadata: ArtifactMetadata
  ): Promise<string> {
    // 1. Upload the main artifact
    const artifactUrl = await vultrClient.uploadObject(path, data, metadata.contentType);
    
    // 2. Upload the metadata sidecar
    const metaPath = `${path}.meta.json`;
    const metaBuffer = Buffer.from(JSON.stringify({
      ...metadata,
      artifactUrl,
      storedAt: new Date().toISOString()
    }, null, 2));
    
    await vultrClient.uploadObject(metaPath, metaBuffer, 'application/json');

    return artifactUrl;
  }

  async saveRawInput(sessionId: string, timestamp: number, pcmData: Buffer): Promise<string> {
    const path = `users/sessions/${sessionId}/audio/raw_${timestamp}.wav`;
    return this.storeWithMetadata(path, pcmData, {
      contentType: 'audio/wav',
      tags: ['raw_input', 'user_audio'],
      durationMs: (pcmData.length / 2) / 16, // Approx for 16khz 16bit mono
    });
  }

  async saveTTSOutput(sessionId: string, timestamp: number, audioData: Buffer): Promise<string> {
    const path = `users/sessions/${sessionId}/audio/agent_${timestamp}.mp3`;
    return this.storeWithMetadata(path, audioData, {
      contentType: 'audio/mpeg',
      tags: ['tts_output', 'agent_audio'],
    });
  }

  async saveTranscript(
    sessionId: string, 
    timestamp: number, 
    data: { userText: string; agentText: string }
  ): Promise<string> {
    const path = `users/sessions/${sessionId}/transcripts/${timestamp}.json`;
    const buffer = Buffer.from(JSON.stringify(data, null, 2));
    return this.storeWithMetadata(path, buffer, {
      contentType: 'application/json',
      tags: ['transcript', 'conversation'],
    });
  }
}

export const bucketsHandler = new BucketsHandler();