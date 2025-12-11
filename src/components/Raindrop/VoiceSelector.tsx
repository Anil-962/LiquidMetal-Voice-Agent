
import React from 'react';
import { VoiceName } from '../../types';

interface VoiceSelectorProps {
  selected: VoiceName;
  onChange: (voice: VoiceName) => void;
  disabled?: boolean;
}

const VoiceSelector: React.FC<VoiceSelectorProps> = ({ selected, onChange, disabled }) => {
  return (
    <div className="flex flex-col space-y-2">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
        Neural Voice Model
      </label>
      <div className="relative">
        <select
          value={selected}
          onChange={(e) => onChange(e.target.value as VoiceName)}
          disabled={disabled}
          className="w-full appearance-none bg-gray-900 border border-gray-700 text-white py-3 px-4 pr-8 rounded-lg focus:outline-none focus:border-liquid-accent focus:ring-1 focus:ring-liquid-accent transition-all disabled:opacity-50"
        >
          {Object.values(VoiceName).map((voice) => (
            <option key={voice} value={voice}>
              {voice}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-white">
          <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
            <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
          </svg>
        </div>
      </div>
    </div>
  );
};

export default VoiceSelector;
