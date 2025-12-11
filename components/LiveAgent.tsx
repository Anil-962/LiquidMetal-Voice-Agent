import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../utils/audioUtils';
import { VoiceName } from '../types';

const LiveAgent: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [volume, setVolume] = useState(0);
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(VoiceName.Zephyr);

  // Audio Context Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Session Ref
  // Using a ref to hold the current session logic
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const aiRef = useRef<GoogleGenAI | null>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      stopSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addLog = (msg: string) => {
    setLog(prev => [...prev.slice(-4), msg]); // Keep last 5 logs
  };

  const startSession = async () => {
    try {
      setError(null);
      setIsActive(true);
      addLog("Initializing audio subsystems...");

      // Initialize AI Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      aiRef.current = ai;

      // Setup Audio Contexts
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      inputAudioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;

      addLog("Requesting microphone access...");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      addLog("Connecting to Gemini Live API...");

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
          },
          systemInstruction: "You are the LiquidMetal Voice Agent, a helpful and futuristic AI assistant.",
        },
        callbacks: {
          onopen: () => {
            addLog("Connection established.");
            
            // Setup Input Pipeline
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              // Calculate volume for visualization
              let sum = 0;
              for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
              setVolume(Math.sqrt(sum / inputData.length));

              const pcmBlob = createPcmBlob(inputData);
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                }).catch(err => console.error("Send input error:", err));
              }
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
            
            sourceRef.current = source;
            processorRef.current = processor;
          },
          onmessage: async (msg: LiveServerMessage) => {
            const serverContent = msg.serverContent;
            
            // Handle Audio Output
            const audioData = serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              try {
                const audioBuffer = await decodeAudioData(
                  base64ToUint8Array(audioData),
                  ctx
                );
                
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(ctx.destination);
                
                source.addEventListener('ended', () => {
                  audioSourcesRef.current.delete(source);
                });
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                audioSourcesRef.current.add(source);
              } catch (e) {
                console.error("Audio decode error", e);
              }
            }

            // Handle Turn Completion / Interruption
            if (serverContent?.interrupted) {
              addLog("Interrupted by user.");
              audioSourcesRef.current.forEach(s => s.stop());
              audioSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            addLog("Connection closed.");
            setIsActive(false);
          },
          onerror: (e) => {
            console.error(e);
            setError("Connection error occurred.");
            stopSession();
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to start session");
      setIsActive(false);
    }
  };

  const stopSession = useCallback(() => {
    setIsActive(false);
    setVolume(0);
    
    if (processorRef.current && inputAudioContextRef.current) {
      processorRef.current.disconnect();
      sourceRef.current?.disconnect();
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }

    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();

    audioSourcesRef.current.forEach(s => s.stop());
    audioSourcesRef.current.clear();
    
    // There isn't an explicit "close" on the session promise result in the snippet, 
    // but typically we'd send a close signal or just drop the reference.
    // The Live API docs suggest session.close() if available, assuming session object.
    sessionPromiseRef.current?.then(session => {
       // @ts-ignore - Close might exist on the session interface
       if(typeof session.close === 'function') session.close();
    });
    
    sessionPromiseRef.current = null;
    
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto space-y-8">
      <div className="relative">
        <div className={`w-48 h-48 rounded-full border-4 flex items-center justify-center transition-all duration-300
          ${isActive ? 'border-liquid-accent shadow-[0_0_50px_rgba(0,212,255,0.3)]' : 'border-gray-700 bg-gray-800'}`}>
           
           {isActive ? (
             <div className="flex items-center justify-center space-x-1 h-12">
               {[...Array(5)].map((_, i) => (
                 <div 
                   key={i} 
                   className="w-2 bg-liquid-accent rounded-full transition-all duration-75"
                   style={{
                     height: `${Math.max(10, volume * 100 * (Math.random() * 2 + 0.5))}px`,
                     opacity: 0.8
                   }}
                 />
               ))}
             </div>
           ) : (
             <span className="text-4xl">🎙️</span>
           )}
        </div>
      </div>

      <div className="space-y-4 w-full text-center">
        <h2 className="text-2xl font-bold text-white">Gemini Live Agent</h2>
        <p className="text-gray-400">Real-time, low-latency voice interaction powered by Gemini 2.5 Native Audio.</p>
        
        {!isActive && (
          <div className="flex justify-center gap-4">
             <select 
               className="bg-gray-800 border border-gray-700 text-white rounded px-3 py-2 outline-none focus:border-liquid-accent"
               value={selectedVoice}
               onChange={(e) => setSelectedVoice(e.target.value as VoiceName)}
             >
               {Object.values(VoiceName).map(v => (
                 <option key={v} value={v}>{v}</option>
               ))}
             </select>
          </div>
        )}

        {error && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-2 rounded">
            {error}
          </div>
        )}
      </div>

      <div className="flex gap-4">
        {!isActive ? (
          <button 
            onClick={startSession}
            className="px-8 py-3 bg-liquid-accent text-liquid-bg font-bold rounded-full hover:bg-cyan-400 transition shadow-lg shadow-cyan-900/50"
          >
            Start Conversation
          </button>
        ) : (
          <button 
            onClick={stopSession}
            className="px-8 py-3 bg-red-500 text-white font-bold rounded-full hover:bg-red-600 transition shadow-lg shadow-red-900/50"
          >
            End Call
          </button>
        )}
      </div>

      {log.length > 0 && (
        <div className="w-full bg-black/30 p-4 rounded-lg font-mono text-xs text-gray-500 h-32 overflow-y-auto border border-gray-800">
          {log.map((l, i) => <div key={i}>{'>'} {l}</div>)}
        </div>
      )}
    </div>
  );
};

export default LiveAgent;