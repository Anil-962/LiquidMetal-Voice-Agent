import { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../utils/audioUtils';
import { Logger } from '../services/logger';
import { LogEntry, VoiceName } from '../types';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';

interface GeminiLiveConfig {
  apiKey?: string;
  voiceName: VoiceName;
  autoRetry: boolean;
  systemInstruction?: string;
}

export const useGeminiLive = (config: GeminiLiveConfig) => {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [volume, setVolume] = useState(0);

  // Audio Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  // Connection Refs
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const retryCountRef = useRef(0);
  const backoffTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const addLog = (level: LogEntry['level'], msg: string, code?: string) => {
    Logger.log(level, msg, code).then(entry => {
      if (isMountedRef.current) {
        setLogs(prev => [...prev.slice(-4), entry]);
      }
    });
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; cleanup(); };
  }, []);

  const cleanup = useCallback(() => {
    if (backoffTimeoutRef.current) clearTimeout(backoffTimeoutRef.current);
    
    // Stop Mic Stream
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
    }

    // Disconnect Input Nodes
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
    }
    
    // Close Input Context
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    
    // Stop Output Sources
    audioSourcesRef.current.forEach(s => {
        try { s.stop(); } catch(e) {}
    });
    audioSourcesRef.current.clear();

    // Close Output Context
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }
    
    // Reset Timing
    nextStartTimeRef.current = 0;

    // Close Session
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => {
            // @ts-ignore
            if (typeof session.close === 'function') session.close();
        }).catch(() => {});
        sessionPromiseRef.current = null;
    }
  }, []);

  const connect = useCallback(async (isRetry = false) => {
    if (!config.apiKey) {
      setError({ message: "API Key is missing.", code: "CONFIG_ERROR" });
      setStatus('error');
      return;
    }

    // CRITICAL: Cleanup previous resources to prevent leaks (AudioContext limit) and conflicts
    cleanup();

    if (!isRetry) {
      retryCountRef.current = 0;
    }

    setStatus(isRetry ? 'reconnecting' : 'connecting');
    setError(null);
    addLog('info', isRetry ? `Retrying connection (Attempt ${retryCountRef.current + 1})...` : "Initializing connection...");

    try {
      const ai = new GoogleGenAI({ apiKey: config.apiKey });
      
      // Init Audio Contexts
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      inputAudioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Note: We create the session BEFORE hooking up audio to ensure we have a target
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: config.voiceName } } },
          systemInstruction: config.systemInstruction || "You are a helpful assistant.",
        },
        callbacks: {
          onopen: () => {
            if (!isMountedRef.current) return;
            setStatus('connected');
            retryCountRef.current = 0; // Reset retries on success
            addLog('info', "Websocket connection established.");
            
            // Setup Mic Stream ONLY after connection is open
            try {
                const source = inputCtx.createMediaStreamSource(stream);
                const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                
                processor.onaudioprocess = (e) => {
                  if (!inputCtx || inputCtx.state === 'closed') return;
                  
                  const inputData = e.inputBuffer.getChannelData(0);
                  // Volume Meter
                  let sum = 0;
                  for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
                  const rms = Math.sqrt(sum / inputData.length);
                  setVolume(rms);

                  // Send to Session
                  const pcmBlob = createPcmBlob(inputData);
                  // Use the ref to get the CURRENT session promise (avoids closure staleness)
                  if (sessionPromiseRef.current) {
                    sessionPromiseRef.current.then(session => {
                      session.sendRealtimeInput({ media: pcmBlob });
                    }).catch(err => {
                        // Silent catch - session might be closing
                    });
                  }
                };

                source.connect(processor);
                processor.connect(inputCtx.destination);
                sourceRef.current = source;
                processorRef.current = processor;
            } catch (audioSetupErr: any) {
                addLog('error', `Audio Setup Failed: ${audioSetupErr.message}`);
                cleanup();
                setStatus('error');
            }
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
               const audioData = msg.serverContent.modelTurn.parts[0].inlineData.data;
               try {
                 if (!outputCtx || outputCtx.state === 'closed') return;

                 const buffer = await decodeAudioData(base64ToUint8Array(audioData), outputCtx);
                 const source = outputCtx.createBufferSource();
                 source.buffer = buffer;
                 source.connect(outputCtx.destination);
                 
                 const startTime = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
                 source.start(startTime);
                 nextStartTimeRef.current = startTime + buffer.duration;
                 
                 source.onended = () => {
                     audioSourcesRef.current.delete(source);
                 };
                 audioSourcesRef.current.add(source);
               } catch (e) {
                 // Decoding errors are common with bad chunks, don't crash
                 // addLog('warn', 'Audio chunk decode failed');
               }
            }
            
            if (msg.serverContent?.interrupted) {
               addLog('info', 'Interrupted');
               audioSourcesRef.current.forEach(s => s.stop());
               audioSourcesRef.current.clear();
               nextStartTimeRef.current = 0;
            }
          },
          onclose: (e) => {
            if (!isMountedRef.current) return;
            addLog('warn', `Connection closed. Code: ${(e as any).code || 'Unknown'}`);
            
            // If we are actively "connected" or "connecting", this is an unexpected closure (timeout/network)
            // We should try to reconnect.
            if (status === 'connected' || status === 'connecting') {
              handleReconnection();
            } else {
               // If we were already disconnecting intentionally, stay disconnected
               setStatus('disconnected');
            }
          },
          onerror: (e) => {
            if (!isMountedRef.current) return;
            const err = e as any;
            const msg = err.message || "Unknown WebSocket Error";
            addLog('error', msg, err.code);
            
            // Non-retriable errors
            if (msg.includes('401') || msg.includes('403') || msg.includes('API key')) {
               setStatus('error');
               setError({ message: "Authentication Failed. Please check your API Key.", code: "AUTH_ERROR" });
               cleanup();
            } else {
               handleReconnection();
            }
          }
        }
      });
      
      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      addLog('error', `Initialization Error: ${err.message}`);
      setStatus('error');
      setError({ message: err.message, code: "INIT_ERROR" });
      cleanup();
    }
  }, [config.apiKey, config.voiceName, config.systemInstruction, cleanup]); // cleanup is now a dependency

  const handleReconnection = useCallback(() => {
    if (!config.autoRetry) {
      setStatus('error');
      setError({ message: "Connection lost.", code: "DISCONNECTED" });
      return;
    }

    if (retryCountRef.current >= 5) {
      addLog('error', "Max retries exceeded.");
      setStatus('error');
      setError({ message: "Unable to connect after multiple attempts.", code: "MAX_RETRIES" });
      cleanup();
      return;
    }

    retryCountRef.current++;
    // Exponential backoff
    const baseDelay = Math.min(30000, 1000 * Math.pow(2, retryCountRef.current));
    const jitter = Math.random() * 500;
    const delay = baseDelay + jitter;
    
    addLog('warn', `Reconnecting in ${(delay/1000).toFixed(1)}s...`);
    setStatus('reconnecting');
    
    if (backoffTimeoutRef.current) clearTimeout(backoffTimeoutRef.current);
    backoffTimeoutRef.current = setTimeout(() => {
      connect(true);
    }, delay);
  }, [connect, config.autoRetry, cleanup]);

  const disconnect = useCallback(() => {
    cleanup();
    setStatus('disconnected');
    setVolume(0);
    addLog('info', "Session ended by user.");
  }, [cleanup]);

  const manualReset = useCallback(() => {
    disconnect();
    setTimeout(() => connect(false), 200);
  }, [disconnect, connect]);

  return {
    status,
    error,
    logs,
    volume,
    connect,
    disconnect,
    manualReset
  };
};