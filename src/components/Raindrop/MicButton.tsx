
import React from 'react';

interface MicButtonProps {
  isRecording: boolean;
  onClick: () => void;
  disabled?: boolean;
}

const MicButton: React.FC<MicButtonProps> = ({ isRecording, onClick, disabled }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 focus:outline-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      {/* Ripple Effect */}
      {isRecording && (
        <>
          <span className="absolute inline-flex h-full w-full rounded-full bg-liquid-accent opacity-20 animate-ping"></span>
          <span className="absolute inline-flex h-20 w-20 rounded-full bg-liquid-accent opacity-30 animate-pulse"></span>
        </>
      )}

      {/* Core Button */}
      <div
        className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center border-4 shadow-lg transition-colors ${
          isRecording
            ? 'bg-red-500 border-red-400 shadow-[0_0_30px_rgba(239,68,68,0.6)]'
            : 'bg-gray-800 border-liquid-accent shadow-[0_0_20px_rgba(0,212,255,0.2)] hover:bg-gray-700'
        }`}
      >
        <span className="text-3xl text-white">
          {isRecording ? '⬛' : '🎙️'}
        </span>
      </div>
    </button>
  );
};

export default MicButton;
