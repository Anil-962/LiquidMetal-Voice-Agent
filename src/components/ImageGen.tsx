
import React, { useState, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { ImageGenerationConfig } from '../types';

const ImageGen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'generate' | 'edit'>('generate');
  const [prompt, setPrompt] = useState('');
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editImage, setEditImage] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<ImageGenerationConfig>({
    aspectRatio: '1:1',
    imageSize: '1K',
  });

  const aspectRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
  const imageSizes: ("1K" | "2K" | "4K")[] = ["1K", "2K", "4K"];

  const handleEditImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setEditImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
  };

  const execute = async () => {
    if (!prompt.trim() || isGenerating) return;

    // Optional: Trigger key selection check if supported by environment
    // @ts-ignore
    if (activeTab === 'generate' && typeof window.aistudio?.hasSelectedApiKey === 'function') {
        // @ts-ignore
        const hasKey = await window.aistudio.hasSelectedApiKey();
        // @ts-ignore
        if (!hasKey) { await window.aistudio.openSelectKey(); }
    }

    setIsGenerating(true);
    setUsingFallback(false);
    setGeneratedImages([]); // Clear previous

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let response;

      if (activeTab === 'generate') {
        try {
          // 1. Try Gemini 3 Pro (High Quality)
          response = await ai.models.generateContent({
            model: 'gemini-3-pro-image-preview',
            contents: { parts: [{ text: prompt }] },
            config: {
              imageConfig: {
                aspectRatio: config.aspectRatio,
                imageSize: config.imageSize,
              }
            },
          });
        } catch (err: any) {
          // 2. Catch Permission/Auth errors and Fallback to 2.5 Flash
          const isAuthError = err.status === 403 || err.toString().includes("permission") || err.toString().includes("not found");
          if (isAuthError) {
            console.warn("Gemini 3 Pro failed (Auth/403), falling back to Gemini 2.5 Flash");
            setUsingFallback(true);
            response = await ai.models.generateContent({
              model: 'gemini-2.5-flash-image',
              contents: { parts: [{ text: prompt }] },
              // Note: 2.5-flash-image ignores imageConfig like size, but we send the request
            });
          } else {
            throw err;
          }
        }
      } else {
        // Edit Mode - Always use 2.5 Flash for editing as per current stable support
        if (!editImage) {
          alert("Please upload an image to edit.");
          setIsGenerating(false);
          return;
        }
        const base64Data = await fileToBase64(editImage);
        response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [
              { inlineData: { mimeType: editImage.type, data: base64Data } },
              { text: prompt }
            ]
          }
        });
      }

      const newImages: string[] = [];
      const parts = response.candidates?.[0]?.content?.parts;
      
      if (parts) {
        for (const part of parts) {
          if (part.inlineData) {
            newImages.push(`data:image/png;base64,${part.inlineData.data}`);
          }
        }
      }
      
      if (newImages.length === 0) {
        // Check for refusal text
        const text = parts?.[0]?.text;
        if (text) alert(`Model Response: ${text}`);
        else alert("No image generated. Please try a different prompt.");
      }
      
      setGeneratedImages(newImages);

    } catch (error: any) {
      console.error("Image generation failed", error);
      alert(`Request failed: ${error.message || "Unknown error"}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      
      {/* Tab Switcher */}
      <div className="flex gap-4 border-b border-liquid-border pb-2">
        <button 
          onClick={() => setActiveTab('generate')}
          className={`px-4 py-2 font-bold transition-colors ${activeTab === 'generate' ? 'text-liquid-accent border-b-2 border-liquid-accent' : 'text-liquid-secondary'}`}
        >
          Generate
        </button>
        <button 
          onClick={() => setActiveTab('edit')}
          className={`px-4 py-2 font-bold transition-colors ${activeTab === 'edit' ? 'text-liquid-accent border-b-2 border-liquid-accent' : 'text-liquid-secondary'}`}
        >
          Edit
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Controls */}
        <div className="md:col-span-1 space-y-6 bg-liquid-surface p-6 rounded-xl border border-liquid-border h-fit">
          <h2 className="text-xl font-bold text-liquid-text mb-4">
            {activeTab === 'generate' ? 'Configuration' : 'Source Image'}
          </h2>
          
          {activeTab === 'generate' && (
            <>
              <div>
                <label className="block text-sm font-medium text-liquid-secondary mb-2">Aspect Ratio</label>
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
                <label className="block text-sm font-medium text-liquid-secondary mb-2">Resolution</label>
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
            </>
          )}

          {activeTab === 'edit' && (
            <div>
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-700 rounded-lg p-4 text-center cursor-pointer hover:border-liquid-accent hover:bg-gray-800 transition overflow-hidden"
              >
                {editImagePreview ? (
                  <img src={editImagePreview} alt="To Edit" className="w-full h-auto rounded" />
                ) : (
                  <div className="text-gray-500 py-8">
                    <span className="text-2xl">📤</span>
                    <p className="text-xs mt-2">Upload Source</p>
                  </div>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleEditImageSelect} 
                  className="hidden" 
                  accept="image/*"
                />
              </div>
            </div>
          )}
        </div>

        {/* Output Area */}
        <div className="md:col-span-2 space-y-6">
           <div className="flex gap-2">
             <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={activeTab === 'generate' ? "Describe the image..." : "Describe the change (e.g. 'Add a retro filter')"}
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-liquid-accent transition-colors"
                onKeyDown={(e) => e.key === 'Enter' && execute()}
             />
             <button 
               onClick={execute}
               disabled={isGenerating || !prompt || (activeTab === 'edit' && !editImage)}
               className="px-6 bg-liquid-accent text-liquid-bg font-bold rounded-lg hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-900/20"
             >
               {isGenerating ? 'Processing...' : activeTab === 'generate' ? 'Create' : 'Edit'}
             </button>
           </div>

           <div className="bg-black/20 rounded-xl border border-liquid-border min-h-[400px] flex items-center justify-center p-4 relative">
             {generatedImages.length > 0 ? (
               <div className="grid grid-cols-1 gap-4 w-full">
                 {generatedImages.map((img, idx) => (
                   <img key={idx} src={img} alt={`Generated ${idx}`} className="w-full h-auto rounded-lg shadow-2xl border border-gray-700 animate-fade-in" />
                 ))}
               </div>
             ) : (
               <div className="text-center text-liquid-secondary">
                 <div className="text-4xl mb-2">
                   {activeTab === 'generate' ? '🎨' : '🪄'}
                 </div>
                 <p>{activeTab === 'generate' ? 'Enter a prompt to generate visuals' : 'Upload and prompt to edit'}</p>
                 <p className="text-xs mt-2 opacity-70">
                   {activeTab === 'generate' ? 'Gemini 3.0 Pro Image (High Res)' : 'Gemini 2.5 Flash Image'}
                 </p>
               </div>
             )}
             
             {usingFallback && (
               <div className="absolute bottom-4 right-4 bg-yellow-900/80 text-yellow-200 text-xs px-2 py-1 rounded border border-yellow-700 backdrop-blur-sm">
                 ⚠️ Fallback Model Used
               </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default ImageGen;
