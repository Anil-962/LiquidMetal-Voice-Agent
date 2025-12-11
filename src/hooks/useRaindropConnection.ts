
import { useState, useRef, useEffect, useCallback } from 'react';
import { AudioStreamPlayer } from '../utils/audioStreamPlayer';
import { MicRecorder } from '../utils/micRecorder';
import { Message, VoiceName } from '../types';

const getWsUrl = () => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname;
  const port = '3000'; // Assuming standard dev setup; in prod this would be dynamically set
  return `${protocol}//${host}:${port}`;
};

const RECONNECT_DELAY = 2000;
const MAX_RETRIES = 2; // Fast failover to mock mode

export const useRaindropConnection = (selectedVoice: VoiceName) => {
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error' | 'mock'>('disconnected');
  const [isRecording, setIsRecording] = useState(false);
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [transcript, setTranscript] = useState<Message[]>([]);
  const [metrics, setMetrics] = useState({ latency: 0 });

  const wsRef = useRef<WebSocket | null>(null);
  const audioPlayerRef = useRef<AudioStreamPlayer | null>(null);
  const micRecorderRef = useRef<MicRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldReconnect = useRef<boolean>(true);
  const retryCount = useRef<number>(0);

  // Initialize Audio & Mic Engines
  useEffect(() => {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContextRef.current = ctx;
    audioPlayerRef.current = new AudioStreamPlayer(ctx, setIsAgentSpeaking);
    
    micRecorderRef.current = new MicRecorder((data, vol) => {
      setVolume(vol); // Update UI visualizer
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'audio', data }));
      }
    });

    return () => {
      shouldReconnect.current = false;
      micRecorderRef.current?.stop();
      wsRef.current?.close();
      if (ctx.state !== 'closed') ctx.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;
    if (status === 'mock') return; // Stay in mock mode if already switched
    
    shouldReconnect.current = true;
    setStatus('connecting');
    
    const wsUrl = getWsUrl();
    console.log(`[Raindrop] Connecting to ${wsUrl}`);
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      retryCount.current = 0;
      console.log('[Raindrop] Uplink Established');
    };

    ws.onclose = (event) => {
      // If we manually disconnected or page unmount, don't retry
      if (!shouldReconnect.current) {
        setStatus('disconnected');
        return;
      }

      console.log(`[Raindrop] Connection lost (Code: ${event.code}). Retrying...`);
      setIsRecording(false);
      setIsAgentSpeaking(false);
      
      if (retryCount.current < MAX_RETRIES) {
        retryCount.current += 1;
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, RECONNECT_DELAY);
      } else {
        console.warn('[Raindrop] Backend unreachable. Switching to Simulation Mode.');
        setStatus('mock');
        // Initial mock message
        setTranscript(prev => [...prev, {
          id: Date.now().toString(),
          role: 'system',
          text: "Backend connection failed. Switched to Simulation Mode. Audio visualization is active.",
          timestamp: Date.now()
        }]);
      }
    };

    ws.onerror = (e) => {
      // Error is handled by onclose usually, but logging helps
      console.error("[Raindrop] WS Error", e);
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'audio') {
          audioPlayerRef.current?.resume();
          await audioPlayerRef.current?.enqueueChunk(msg.data);
        } else if (msg.type === 'transcription') {
          setTranscript(prev => [...prev, { id: Date.now().toString(), role: 'user', text: msg.content, timestamp: Date.now() }]);
        } else if (msg.type === 'thought') {
          setTranscript(prev => [...prev, { id: Date.now().toString(), role: 'system', text: msg.content, timestamp: Date.now() }]);
        }
      } catch (e) { console.error("Parse Error", e); }
    };
  }, [status]); // Dependency on status helps reset logic if mode changes

  const disconnect = useCallback(() => {
    shouldReconnect.current = false;
    retryCount.current = 0;
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    wsRef.current?.close();
    micRecorderRef.current?.stop();
    audioPlayerRef.current?.interrupt();
    setStatus('disconnected');
  }, []);

  const startRecording = useCallback(async () => {
    try {
      if (status === 'disconnected') {
        shouldReconnect.current = true;
        retryCount.current = 0;
        connect();
        // Wait briefly for connection or just proceed, audio will buffer or switch to mock
      }
      
      audioPlayerRef.current?.resume();
      await micRecorderRef.current?.start();
      setIsRecording(true);

      // Simulation Logic for Mock Mode
      if (status === 'mock') {
        // Simulate a latency delay then show transcript
        setTimeout(() => {
           setTranscript(prev => [...prev, {
             id: Date.now().toString(),
             role: 'user',
             text: "(Simulation) Audio data processed...",
             timestamp: Date.now()
           }]);
           
           // Simulate Agent Response
           setTimeout(() => {
             setTranscript(prev => [...prev, {
               id: Date.now().toString(),
               role: 'system',
               text: "[SIM] Agent response placeholder.",
               timestamp: Date.now()
             }]);
           }, 1000);
        }, 1500);
      }

    } catch (e) {
      console.error("Mic Error", e);
      alert("Microphone access denied or not available.");
    }
  }, [status, connect]);

  const stopRecording = useCallback(() => {
    micRecorderRef.current?.stop();
    setIsRecording(false);
    setVolume(0);
  }, []);

  const interrupt = useCallback(() => {
    audioPlayerRef.current?.interrupt();
    setIsAgentSpeaking(false);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
    }
  }, []);

  return {
    status,
    isRecording,
    isAgentSpeaking,
    volume,
    transcript,
    metrics,
    connect,
    disconnect,
    startRecording,
    stopRecording,
    interrupt
  };
};
