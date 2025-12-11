
import { base64ToUint8Array, decodeAudioData } from './audioUtils';

export class AudioStreamPlayer {
  private context: AudioContext;
  private nextStartTime: number = 0;
  private queue: AudioBufferSourceNode[] = [];
  private isPlaying: boolean = false;
  private onStateChange?: (isPlaying: boolean) => void;

  constructor(context: AudioContext, onStateChange?: (isPlaying: boolean) => void) {
    this.context = context;
    this.onStateChange = onStateChange;
  }

  async enqueueChunk(base64Data: string) {
    try {
      const audioData = base64ToUint8Array(base64Data);
      const audioBuffer = await decodeAudioData(audioData, this.context);

      const source = this.context.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.context.destination);

      // Schedule gapless playback
      // If we fell behind, start immediately, otherwise schedule at end of queue
      const startTime = Math.max(this.context.currentTime, this.nextStartTime);
      source.start(startTime);
      
      this.nextStartTime = startTime + audioBuffer.duration;
      this.queue.push(source);

      // Event Listeners
      source.onended = () => {
        this.queue = this.queue.filter(s => s !== source);
        if (this.queue.length === 0) {
          this.isPlaying = false;
          this.onStateChange?.(false);
        }
      };

      if (!this.isPlaying) {
        this.isPlaying = true;
        this.onStateChange?.(true);
      }

    } catch (e) {
      console.error("[AudioPlayer] Decode Error:", e);
    }
  }

  interrupt() {
    this.queue.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    this.queue = [];
    this.nextStartTime = 0;
    this.isPlaying = false;
    this.onStateChange?.(false);
  }

  resume() {
    if (this.context.state === 'suspended') {
      this.context.resume();
    }
  }
}
