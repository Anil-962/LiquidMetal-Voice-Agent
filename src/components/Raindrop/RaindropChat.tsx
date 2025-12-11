
import React, { useEffect, useState } from 'react';
import { useRaindropConnection } from '../../hooks/useRaindropConnection';
import TranscriptView from './TranscriptView';
import MicButton from './MicButton';
import VoiceSelector from './VoiceSelector';
import Waveform from './Waveform';
import AgentViz from './AgentViz';
import { VoiceName } from '../../types';

const RaindropChat: React.FC = () => {
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(VoiceName.Zephyr);
  
  const { 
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
  } = useRaindropConnection(selectedVoice);

  const [agentLogs, setAgentLogs] = useState<string[]>([]);

  useEffect(() => {
    const lastMsg = transcript[transcript.length - 1];
    if (lastMsg && lastMsg.role === 'system') {
      setAgentLogs(prev => [...prev, lastMsg.text]);
    }
  }, [transcript]);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  const handleMicClick = () => {
    if (status === 'error' || status === 'disconnected') {
      connect();
      return;
    }
    
    if (isAgentSpeaking) interrupt();
    else if (isRecording) stopRecording();
    else startRecording();
  };

  const getStatusColor = () => {
    switch(status) {
      case 'connected': return 'bg-green-900 text-green-300';
      case 'connecting': return 'bg-yellow-900 text-yellow-300';
      case 'mock': return 'bg-blue-900 text-blue-300';
      default: return 'bg-red-900 text-red-300';
    }
  };

  const getStatusDot = () => {
    switch(status) {
      case 'connected': return 'bg-green-400';
      case 'connecting': return 'bg-yellow-400 animate-pulse';
      case 'mock': return 'bg-blue-400';
      default: return 'bg-red-400';
    }
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col md:flex-row gap-6 p-2 max-w-7xl mx-auto">
      
      {/* LEFT PANEL */}
      <div className="w-full md:w-1/3 flex flex-col gap-6">
        {/* Status */}
        <div className="bg-liquid-surface border border-liquid-border rounded-2xl p-6 shadow-lg">
          <div className="flex justify-between mb-4">
            <h3 className="text-liquid-text font-bold">UPLINK STATUS</h3>
            <div className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${getStatusColor()}`}>
              <div className={`w-2 h-2 rounded-full ${getStatusDot()}`}></div>
              {status === 'mock' ? 'SIMULATION MODE' : status.toUpperCase()}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
             <div className="bg-black/20 p-2 rounded border border-gray-800">
                <p className="text-[10px] text-gray-500">LATENCY</p>
                <p className="text-xl text-liquid-accent">{metrics.latency}ms</p>
             </div>
             <div className="bg-black/20 p-2 rounded border border-gray-800">
                <p className="text-[10px] text-gray-500">BUFFER</p>
                <p className="text-xl text-purple-400">OK</p>
             </div>
          </div>
          {status === 'error' && (
            <button onClick={() => connect()} className="mt-4 w-full py-2 bg-red-900/50 hover:bg-red-900 text-red-200 text-xs rounded border border-red-800 transition-colors">
              RETRY CONNECTION
            </button>
          )}
          {status === 'mock' && (
            <div className="mt-4 text-xs text-blue-300 bg-blue-900/20 p-2 rounded border border-blue-900">
              Offline Mode: Backend connection simulated.
            </div>
          )}
        </div>

        {/* Visualizer */}
        <div className="bg-liquid-surface border border-liquid-border rounded-2xl p-6 flex-1 flex flex-col justify-between relative overflow-hidden">
          <VoiceSelector selected={selectedVoice} onChange={setSelectedVoice} disabled={isRecording} />
          <div className="h-32 flex items-center justify-center my-4">
             <Waveform isActive={isRecording || isAgentSpeaking} volume={isAgentSpeaking ? 0.8 : volume} mode={isAgentSpeaking ? 'speaking' : isRecording ? 'listening' : 'idle'} />
          </div>
          <div className="flex flex-col items-center">
            <MicButton 
              isRecording={isRecording || isAgentSpeaking} 
              onClick={handleMicClick} 
              disabled={status === 'connecting'} 
            />
            {status !== 'connected' && status !== 'mock' && (
              <p className="text-xs text-gray-500 mt-4 animate-pulse">
                {status === 'connecting' ? 'Establishing secure link...' : 'Uplink Offline'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="w-full md:w-2/3 flex flex-col gap-4">
        <AgentViz logs={agentLogs} />
        
        <div className="flex-1 bg-black/20 border border-liquid-border rounded-2xl overflow-hidden backdrop-blur-sm relative">
           <TranscriptView messages={transcript.filter(m => m.role !== 'system')} />
        </div>
      </div>

    </div>
  );
};

export default RaindropChat;
