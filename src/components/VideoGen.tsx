
import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';

const VideoGen: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('');
  
  const generateVideo = async () => {
    if (!prompt.trim() || isGenerating) return;

    // Check for Paid Key Selection for Veo
    // @ts-ignore
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      // @ts-ignore
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        // @ts-ignore
        await window.aistudio.openSelectKey();
        return; // Wait for user to select key
      }
    }

    setIsGenerating(true);
    setVideoUri(null);
    setStatus('Initializing Veo Model...');

    try {
      // Re-init AI to pick up new key if changed
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      setStatus('Submitting video generation task...');
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '16:9'
        }
      });

      setStatus('Processing video (this may take a minute)...');
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({operation: operation});
        setStatus('Rendering frames...');
      }

      const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (uri) {
        // Fetch the video bytes
        setStatus('Downloading video...');
        const res = await fetch(`${uri}&key=${process.env.API_KEY}`);
        const blob = await res.blob();
        setVideoUri(URL.createObjectURL(blob));
        setStatus('Complete');
      } else {
        setStatus('Failed: No video URI returned.');
      }

    } catch (error: any) {
      console.error(error);
      if (error.message?.includes("Requested entity was not found")) {
        // @ts-ignore
        if (window.aistudio?.openSelectKey) window.aistudio.openSelectKey();
      }
      setStatus(`Error: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-gray-900/50 p-8 rounded-xl border border-gray-800 text-center">
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-liquid-accent mb-2">
          Veo Video Studio
        </h2>
        <p className="text-gray-400 mb-8">Generate 720p videos from text prompts using Veo 3.1 Fast.</p>
        
        <div className="flex gap-4 max-w-2xl mx-auto mb-8">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A neon hologram of a cat driving at top speed..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-purple-500"
          />
          <button
            onClick={generateVideo}
            disabled={isGenerating || !prompt}
            className="px-8 bg-purple-600 text-white font-bold rounded-lg hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-900/40"
          >
            {isGenerating ? 'Rendering...' : 'Generate'}
          </button>
        </div>

        {status && <div className="text-sm text-gray-400 animate-pulse mb-4">{status}</div>}
        
        <div className="bg-black/40 rounded-xl border border-gray-800 min-h-[400px] flex items-center justify-center p-4 relative overflow-hidden">
          {videoUri ? (
            <video controls autoPlay loop className="w-full max-h-[500px] rounded-lg shadow-2xl">
              <source src={videoUri} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          ) : (
            <div className="text-gray-600">
               <span className="text-6xl block mb-4">🎬</span>
               <span>Video preview will appear here</span>
            </div>
          )}
          
          {isGenerating && (
             <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
             </div>
          )}
        </div>
        
        <div className="mt-4 text-xs text-gray-500 text-center">
          <p>Veo generation requires a paid API key via Google Cloud.</p>
        </div>
      </div>
    </div>
  );
};

export default VideoGen;
