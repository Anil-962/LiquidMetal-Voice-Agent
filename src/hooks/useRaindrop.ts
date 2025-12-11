
import { useState, useRef, useCallback, useEffect } from 'react';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../utils/audioUtils';
import { Message } from '../types';

const WS_URL = 'ws://localhost:3000';

export const useRaindrop = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const connect = useCallback(() => {
    try {
      socketRef.current = new WebSocket(WS_URL);
      
      socketRef.current.onopen = () => {
        setIsConnected(true);
        console.log('[Raindrop] Connected to Backend');
      };

      socketRef.current.onclose = () => {
        setIsConnected(false);
        setIsRecording(false);
        console.log('[Raindrop] Disconnected');
      };

      socketRef.current.onerror = (err) => {
        console.error('[Raindrop] WS Error', err);
        setError('Connection failed');
      };

      socketRef.current.onmessage = async (event) => {
        const payload = JSON.parse(event.data);

        if (payload.type === 'transcription') {
          // Add user message
          setTranscript(prev => [...prev, {
            id: Date.now().toString(),
            role: 'user',
            text: payload.content,
            timestamp: Date.now()
          }]);
        } 
        else if (payload.type === 'audio') {
            // Handle incoming TTS audio
            await playAudioResponse(payload.data);
            
            // Optionally guess the text based on context or wait for a text event from backend
            // Ideally backend sends { type: 'text_response', content: "..." } as well.
            // For now, we assume the audio plays and we log a generic agent message if needed,
            // or we rely on a separate 'agent_text' message type if implemented.
        }
        else if (payload.type === 'error') {
            setError(payload.content);
        }
      };

      // Init Audio Context for Output
      outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
    stopRecording();
    setIsConnected(false);
  }, []);

  const startRecording = async () => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      setError("Socket not connected");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      // Buffer size 4096 = ~256ms latency at 16kHz
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      
      processor.onaudioprocess = (e) => {
        if (!isRecording) return; // Gate processing
        
        const inputData = e.inputBuffer.getChannelData(0);
        // Convert Float32 to Int16 PCM Base64
        const blob = createPcmBlob(inputData); 
        
        if (socketRef.current?.readyState === WebSocket.OPEN) {
          socketRef.current.send(JSON.stringify({
            type: 'audio',
            data: blob.data // The base64 string
          }));
        }
      };

      source.connect(processor);
      processor.connect(ctx.destination);
      processorRef.current = processor;

      setIsRecording(true);
    } catch (e: any) {
      setError("Microphone access denied");
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close();
      inputContextRef.current = null;
    }
  };

  const playAudioResponse = async (base64Audio: string) => {
    if (!outputContextRef.current) return;
    const ctx = outputContextRef.current;

    try {
      // Decode
      const audioBuffer = await decodeAudioData(base64ToUint8Array(base64Audio), ctx);
      
      // Schedule
      const startTime = Math.max(ctx.currentTime, nextStartTimeRef.current);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.start(startTime);
      
      nextStartTimeRef.current = startTime + audioBuffer.duration;
      
      // Optimistic UI update: If we had the text, we'd push it here.
      // Since the backend in prompt 1 only sends audio for the response, 
      // we visualize that the agent is speaking.
    } catch (e) {
      console.error("Audio playback error", e);
    }
  };

  // Toggle function for UI
  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  return {
    isConnected,
    isRecording,
    transcript,
    error,
    connect,
    disconnect,
    toggleRecording
  };
};
