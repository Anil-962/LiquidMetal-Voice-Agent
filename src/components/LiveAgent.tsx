import React, { useState, useEffect } from 'react';
import { useGeminiLive, ConnectionStatus } from '../hooks/useGeminiLive';
import { VoiceName } from '../types';

const LiveAgent: React.FC = () => {
  // Init state from sessionStorage if available
  const [autoRetry, setAutoRetry] = useState(() => {
    const saved = sessionStorage.getItem('liquid_auto_retry');
    return saved !== null ? JSON.parse(saved) : true;
  });
  
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(() => {
    const saved = sessionStorage.getItem('liquid_voice');
    return (saved as VoiceName) || VoiceName.Zephyr;
  });

  const [showLogs, setShowLogs] = useState(false);

  // Persist settings
  useEffect(() => {
    sessionStorage.setItem('liquid_auto_retry', JSON.stringify(autoRetry));
  }, [autoRetry]);

  useEffect(() => {
    sessionStorage.setItem('liquid_voice', selectedVoice);
  }, [selectedVoice]);

  const { status, error, logs, volume, connect, disconnect, manualReset } = useGeminiLive({
    apiKey: process.env.API_KEY,
    voiceName: selectedVoice,
    autoRetry,
    systemInstruction: "You are the LiquidMetal Voice Agent, a helpful and futuristic AI assistant."
  });

  const getStatusColor = (s: ConnectionStatus) => {
    switch(s) {
      case 'connected': return 'text-green-400 bg-green-400/10 border-green-400/50';
      case 'connecting': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/50';
      case 'reconnecting': return 'text-orange-400 bg-orange-400/10 border-orange-400/50';
      case 'error': return 'text-red-400 bg-red-400/10 border-red-400/50';
      default: return 'text-gray-400 bg-gray-400/10 border-gray-400/50';
    }
  };

  const isWorking = status === 'connected' || status === 'connecting' || status === 'reconnecting';

  return (
    <div className="flex flex-col items-center justify-center h-full max-w-3xl mx-auto space-y-6 p-4">
      
      {/* Header & Status */}
      <div className="w-full flex justify-between items-center border-b border-gray-800 pb-4">
        <h2 className="text-2xl font-bold text-white">Gemini Live Agent</h2>
        <div className={`px-3 py-1 rounded-full border text-xs font-mono uppercase tracking-wider flex items-center gap-2 ${getStatusColor(status)}`}>
           <div className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-green-400' : 'bg-current animate-pulse'}`}></div>
           {status}
        </div>
      </div>

      {/* Error Banner */}
      {status === 'error' && error && (
        <div className="w-full bg-red-900/30 border border-red-500/50 rounded-lg p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 animate-fade-in">
          <div>
            <h3 className="text-red-400 font-bold flex items-center gap-2">
              ⚠️ Connection Failed
              {error.code && <span className="text-xs bg-red-950 px-2 py-0.5 rounded text-red-300 border border-red-800">{error.code}</span>}
            </h3>
            <p className="text-red-200 text-sm mt-1">{error.message}</p>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => connect(false)} 
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded transition-colors"
            >
              Retry Now
            </button>
          </div>
        </div>
      )}

      {/* Visualizer Circle */}
      <div className="relative py-8">
        <div className={`w-64 h-64 rounded-full border-4 flex items-center justify-center transition-all duration-500
          ${status === 'connected' 
             ? 'border-liquid-accent shadow-[0_0_60px_rgba(0,212,255,0.4)]' 
             : status === 'error' 
                ? 'border-red-500/50 bg-red-900/10' 
                : 'border-gray-800 bg-gray-900'}`}>
           
           {status === 'connected' ? (
             <div className="flex items-center justify-center space-x-2 h-20">
               {[...Array(5)].map((_, i) => (
                 <div 
                   key={i} 
                   className="w-3 bg-liquid-accent rounded-full transition-all duration-75"
                   style={{
                     height: `${Math.max(12, volume * 150 * (Math.random() * 1.5 + 0.5))}px`,
                     opacity: 0.8 + (volume * 0.2)
                   }}
                 />
               ))}
             </div>
           ) : (
             <div className="text-center">
               <span className="text-5xl block mb-2">
                 {status === 'connecting' || status === 'reconnecting' ? '⏳' : status === 'error' ? '❌' : '🎙️'}
               </span>
             </div>
           )}
        </div>
        
        {/* Loading Spinner overlay */}
        {(status === 'connecting' || status === 'reconnecting') && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-72 h-72 border-4 border-t-liquid-accent border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full bg-gray-900/50 border border-gray-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
          
          {/* Voice Selection (Only when disconnected) */}
          <div className="flex items-center gap-2">
            <label className="text-gray-400 text-sm">Voice:</label>
            <select 
               className="bg-black/40 border border-gray-700 text-white rounded px-3 py-2 text-sm outline-none focus:border-liquid-accent disabled:opacity-50"
               value={selectedVoice}
               onChange={(e) => setSelectedVoice(e.target.value as VoiceName)}
               disabled={isWorking}
             >
               {Object.values(VoiceName).map(v => <option key={v} value={v}>{v}</option>)}
             </select>
          </div>

          {/* Auto Retry Toggle */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input 
              type="checkbox" 
              checked={autoRetry} 
              onChange={e => setAutoRetry(e.target.checked)}
              className="w-4 h-4 rounded bg-gray-700 border-gray-600 text-liquid-accent focus:ring-liquid-accent"
            />
            <span className="text-gray-300 text-sm">Auto-Retry</span>
          </label>
        </div>

        <div className="flex gap-4 border-t border-gray-800 pt-4">
          {!isWorking ? (
            <button 
              onClick={() => connect(false)}
              className="flex-1 py-3 bg-liquid-accent text-liquid-bg font-bold rounded-lg hover:bg-cyan-400 transition shadow-lg shadow-cyan-900/20"
            >
              Start Conversation
            </button>
          ) : (
            <>
              <button 
                onClick={disconnect}
                className="flex-1 py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-500 transition shadow-lg shadow-red-900/20"
              >
                End Call
              </button>
              <button 
                onClick={manualReset}
                className="px-4 py-3 bg-gray-700 text-gray-300 font-bold rounded-lg hover:bg-gray-600 transition"
                title="Force Reset Connection"
              >
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {/* Debug Logs Drawer */}
      <div className="w-full border-t border-gray-800 pt-4">
        <button 
          onClick={() => setShowLogs(!showLogs)} 
          className="text-xs text-gray-500 hover:text-white flex items-center gap-2 mb-2 transition-colors"
        >
          {showLogs ? '▼ Hide Debug Logs' : '▶ Show Debug Logs'}
        </button>
        
        {showLogs && (
          <div className="bg-black/50 border border-gray-800 rounded-lg p-2 h-32 overflow-y-auto font-mono text-[10px] space-y-1 scrollbar-thin scrollbar-thumb-gray-700">
             {logs.length === 0 && <span className="text-gray-600 italic">No logs yet.</span>}
             {logs.map((l, i) => (
               <div key={i} className={`flex gap-2 ${l.level === 'error' ? 'text-red-400' : l.level === 'warn' ? 'text-yellow-400' : 'text-gray-400'}`}>
                 <span className="opacity-50">[{l.timestamp.split('T')[1].split('.')[0]}]</span>
                 <span className="font-bold uppercase tracking-wider w-12">{l.level}</span>
                 <span>{l.message} {l.code ? `(${l.code})` : ''}</span>
               </div>
             ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default LiveAgent;