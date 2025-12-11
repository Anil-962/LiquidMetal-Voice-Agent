
import React, { useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { decodeAudioData, base64ToUint8Array } from '../utils/audioUtils';
import { VoiceName } from '../types';

const TTS: React.FC = () => {
  const [text, setText] = useState('Welcome to the LiquidMetal Raindrop Platform. All systems operational.');
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Puck);
  const [isGenerating, setIsGenerating] = useState(false);

  const speak = async () => {
    if (!text.trim() || isGenerating) return;

    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      });

      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (audioData) {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const audioBuffer = await decodeAudioData(
          base64ToUint8Array(audioData),
          audioContext,
          24000
        );
        
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.start();
      }

    } catch (error) {
      console.error("TTS Error", error);
      alert("Failed to generate speech.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div className="bg-gray-900/50 p-6 rounded-xl border border-gray-800">
        <h2 className="text-2xl font-bold text-white mb-6">Neural Speech Synthesis</h2>
        
        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Voice Model</label>
          <div className="flex flex-wrap gap-2">
            {Object.values(VoiceName).map((v) => (
              <button
                key={v}
                onClick={() => setVoice(v)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  voice === v
                    ? 'bg-liquid-accent text-liquid-bg'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Input Text</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full bg-black/30 border border-gray-700 rounded-lg p-4 text-white focus:outline-none focus:border-liquid-accent h-32 resize-none"
            placeholder="Enter text to speak..."
          />
        </div>

        <button
          onClick={speak}
          disabled={isGenerating || !text}
          className="w-full py-4 bg-gradient-to-r from-blue-600 to-liquid-accent text-white font-bold rounded-lg shadow-lg hover:shadow-cyan-500/20 transition-all disabled:opacity-50"
        >
          {isGenerating ? 'Synthesizing...' : 'Generate Audio'}
        </button>
      </div>

      <div className="text-center text-xs text-gray-500">
        <p>Powered by Gemini 2.5 Flash TTS</p>
      </div>
    </div>
  );
};

export default TTS;
