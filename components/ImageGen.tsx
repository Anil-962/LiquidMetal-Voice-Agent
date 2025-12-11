import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { ImageGenerationConfig } from '../types';

const ImageGen: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [config, setConfig] = useState<ImageGenerationConfig>({
    aspectRatio: '1:1',
    imageSize: '1K',
  });

  const aspectRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
  const imageSizes: ("1K" | "2K" | "4K")[] = ["1K", "2K", "4K"];

  const generateImage = async () => {
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      // Use gemini-3-pro-image-preview for high quality images with size control
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: {
          parts: [{ text: prompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: config.aspectRatio,
            imageSize: config.imageSize,
          }
        },
      });

      const newImages: string[] = [];
      const parts = response.candidates?.[0]?.content?.parts;
      
      if (parts) {
        for (const part of parts) {
          if (part.inlineData) {
            newImages.push(`data:image/png;base64,${part.inlineData.data}`);
          }
        }
      }
      
      setGeneratedImages(newImages);

    } catch (error) {
      console.error("Image generation failed", error);
      alert("Failed to generate image. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Controls */}
        <div className="md:col-span-1 space-y-6 bg-gray-900/50 p-6 rounded-xl border border-gray-800 h-fit">
          <h2 className="text-xl font-bold text-white mb-4">Config</h2>
          
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Aspect Ratio</label>
            <div className="grid grid-cols-3 gap-2">
              {aspectRatios.map(ar => (
                <button
                  key={ar}
                  onClick={() => setConfig({ ...config, aspectRatio: ar })}
                  className={`px-2 py-2 text-xs rounded border transition-colors ${
                    config.aspectRatio === ar 
                    ? 'bg-liquid-accent text-liquid-bg border-liquid-accent font-bold' 
                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500'
                  }`}
                >
                  {ar}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Resolution</label>
            <div className="grid grid-cols-3 gap-2">
              {imageSizes.map(size => (
                <button
                  key={size}
                  onClick={() => setConfig({ ...config, imageSize: size })}
                  className={`px-2 py-2 text-xs rounded border transition-colors ${
                    config.imageSize === size 
                    ? 'bg-liquid-accent text-liquid-bg border-liquid-accent font-bold' 
                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Output Area */}
        <div className="md:col-span-2 space-y-6">
           <div className="flex gap-2">
             <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the image you want to generate..."
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-liquid-accent"
             />
             <button 
               onClick={generateImage}
               disabled={isGenerating || !prompt}
               className="px-6 bg-liquid-accent text-liquid-bg font-bold rounded-lg hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed"
             >
               {isGenerating ? '...' : 'Create'}
             </button>
           </div>

           <div className="bg-black/20 rounded-xl border border-gray-800 min-h-[400px] flex items-center justify-center p-4">
             {generatedImages.length > 0 ? (
               <div className="grid grid-cols-1 gap-4 w-full">
                 {generatedImages.map((img, idx) => (
                   <img key={idx} src={img} alt={`Generated ${idx}`} className="w-full h-auto rounded-lg shadow-2xl border border-gray-700" />
                 ))}
               </div>
             ) : (
               <div className="text-center text-gray-500">
                 <div className="text-4xl mb-2">🎨</div>
                 <p>Enter a prompt to generate visuals</p>
                 <p className="text-xs mt-2">Powered by Gemini 3.0 Pro Image</p>
               </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default ImageGen;
