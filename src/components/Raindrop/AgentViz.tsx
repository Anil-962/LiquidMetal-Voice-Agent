
import React, { useEffect, useRef, useState } from 'react';

interface AgentVizProps {
  logs: string[];
}

const AgentViz: React.FC<AgentVizProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const getAgentColor = (log: string) => {
    if (log.includes('[Safety]')) return 'text-red-400';
    if (log.includes('[Tool]')) return 'text-yellow-400';
    if (log.includes('[Memory]')) return 'text-blue-400';
    if (log.includes('[NLU]')) return 'text-purple-400';
    if (log.includes('[Dialog]')) return 'text-green-400';
    return 'text-gray-400';
  };

  return (
    <div className="bg-black/40 border border-gray-800 rounded-lg p-4 font-mono text-xs h-48 overflow-y-auto" ref={scrollRef}>
      <div className="sticky top-0 bg-black/80 backdrop-blur pb-2 mb-2 border-b border-gray-800 flex justify-between">
        <span className="font-bold text-gray-300">MCP ORCHESTRATOR FEED</span>
        <span className="animate-pulse text-green-500">● LIVE</span>
      </div>
      <div className="space-y-1">
        {logs.length === 0 && <span className="text-gray-600 italic">Waiting for input...</span>}
        {logs.map((log, i) => (
          <div key={i} className={`flex gap-2 ${getAgentColor(log)}`}>
            <span className="opacity-50 text-[10px]">{new Date().toLocaleTimeString().split(' ')[0]}</span>
            <span>{log}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AgentViz;
