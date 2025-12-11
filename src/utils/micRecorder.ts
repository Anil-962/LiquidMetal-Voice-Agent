
import { createPcmBlob } from './audioUtils';

export class MicRecorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private isRecording: boolean = false;
  private onData: (base64Chunk: string, volume: number) => void;

  constructor(onData: (chunk: string, vol: number) => void) {
    this.onData = onData;
  }

  async start() {
    if (this.isRecording) return;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { 
          echoCancellation: true, 
          noiseSuppression: true,
          autoGainControl: true
        } 
      });

      this.context = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.source = this.context.createMediaStreamSource(this.stream);
      
      // Buffer size 4096 gives ~250ms chunks at 16k
      this.processor = this.context.createScriptProcessor(4096, 1, 1);

      this.processor.onaudioprocess = (e) => {
        if (!this.isRecording) return;
        const inputData = e.inputBuffer.getChannelData(0);
        
        // Calculate Volume (RMS)
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const volume = Math.sqrt(sum / inputData.length);

        // Convert to PCM Base64
        const blob = createPcmBlob(inputData);
        this.onData(blob.data, volume);
      };

      // Create a GainNode with 0 gain to mute the input monitoring
      this.gainNode = this.context.createGain();
      this.gainNode.gain.value = 0;

      this.source.connect(this.processor);
      this.processor.connect(this.gainNode);
      this.gainNode.connect(this.context.destination);
      
      this.isRecording = true;

    } catch (e) {
      console.error("[MicRecorder] Start Error:", e);
      throw e;
    }
  }

  stop() {
    this.isRecording = false;
    this.processor?.disconnect();
    this.gainNode?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.context?.close();

    this.processor = null;
    this.gainNode = null;
    this.source = null;
    this.stream = null;
    this.context = null;
  }
}
