
import React from 'react';

interface OfflineIndicatorProps {
  isOffline: boolean;
}

const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ isOffline }) => {
  return (
    <div className={`fixed top-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full border shadow-lg backdrop-blur-md transition-all z-50
      ${isOffline 
        ? 'bg-amber-500/10 border-amber-500 text-amber-500' 
        : 'bg-green-500/10 border-green-500 text-green-500'
      }`}>
      <div className={`w-2 h-2 rounded-full ${isOffline ? 'bg-amber-500 animate-pulse' : 'bg-green-500'}`}></div>
      <span className="text-xs font-bold tracking-wider">
        {isOffline ? 'OFFLINE MODE (WASM)' : 'CLOUD CONNECTED'}
      </span>
    </div>
  );
};

export default OfflineIndicator;
