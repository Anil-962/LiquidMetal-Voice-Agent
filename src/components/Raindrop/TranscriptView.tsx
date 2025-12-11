
import React, { useEffect, useRef } from 'react';
import { Message } from '../../types';

interface TranscriptViewProps {
  messages: Message[];
}

const TranscriptView: React.FC<TranscriptViewProps> = ({ messages }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-500 space-y-4">
        <div className="text-6xl opacity-20">🌊</div>
        <p>Raindrop Uplink Ready. Press microphone to begin.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-4 p-4 overflow-y-auto h-full max-h-[500px] scrollbar-thin scrollbar-thumb-gray-700">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`max-w-[80%] px-5 py-3 rounded-2xl backdrop-blur-sm ${
              msg.role === 'user'
                ? 'bg-liquid-accent/10 border border-liquid-accent/30 text-white rounded-br-none'
                : 'bg-gray-800/80 border border-gray-700 text-gray-200 rounded-bl-none'
            }`}
          >
            <p className="text-sm">{msg.text}</p>
            <span className="text-[10px] opacity-40 mt-1 block">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          </div>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
};

export default TranscriptView;
