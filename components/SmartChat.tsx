import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import { Message } from '../types';

const SmartChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const fileToGenerativePart = async (file: File) => {
    const base64EncodedDataPromise = new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
  };

  const sendMessage = async () => {
    if ((!inputText.trim() && !selectedImage) || isLoading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: inputText,
      image: imagePreview || undefined,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);
    
    // Clear image selection after sending to UI, but keep file for API
    const imageToSend = selectedImage;
    clearImage();

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let response: GenerateContentResponse;

      if (imageToSend) {
        // Use gemini-3-pro-preview for image understanding
        const imagePart = await fileToGenerativePart(imageToSend);
        response = await ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          contents: {
            parts: [imagePart, { text: userMsg.text || "Analyze this image." }]
          }
        });
      } else {
        // Use gemini-2.5-flash with search grounding for text only
        response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: userMsg.text,
          config: {
            tools: [{ googleSearch: {} }],
          }
        });
      }

      const text = response.text || "I couldn't generate a response.";
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;

      const modelMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: text,
        groundingMetadata: { groundingChunks },
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, modelMsg]);

    } catch (error: any) {
      console.error(error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'system',
        text: `Error: ${error.message || "Something went wrong."}`,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto space-y-6 pr-4 mb-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-20">
            <h3 className="text-xl font-bold mb-2">Smart Chat Online</h3>
            <p>Ask me anything. I can search the web and see images.</p>
            <p className="text-xs mt-4">Models: Gemini 2.5 Flash (Search) & 3.0 Pro (Vision)</p>
          </div>
        )}
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl p-4 ${
              msg.role === 'user' 
                ? 'bg-liquid-accent text-liquid-bg font-medium' 
                : msg.role === 'system'
                ? 'bg-red-900/50 border border-red-500 text-red-100'
                : 'bg-gray-800 border border-gray-700 text-gray-100'
            }`}>
              {msg.image && (
                <img src={msg.image} alt="User upload" className="max-w-xs rounded-lg mb-2 border border-black/20" />
              )}
              <div className="whitespace-pre-wrap">{msg.text}</div>
              
              {/* Grounding Sources */}
              {msg.groundingMetadata?.groundingChunks && msg.groundingMetadata.groundingChunks.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-600/50 text-xs">
                  <p className="font-semibold text-gray-400 mb-1">Sources:</p>
                  <div className="flex flex-wrap gap-2">
                    {msg.groundingMetadata.groundingChunks.map((chunk, idx) => {
                      if (chunk.web) {
                        return (
                          <a key={idx} href={chunk.web.uri} target="_blank" rel="noreferrer" 
                             className="bg-black/30 hover:bg-black/50 px-2 py-1 rounded text-blue-300 truncate max-w-[200px] flex items-center gap-1">
                             <span className="w-1 h-1 bg-blue-300 rounded-full"></span>
                             {chunk.web.title}
                          </a>
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-gray-800 rounded-2xl p-4 flex gap-2 items-center">
               <div className="w-2 h-2 bg-liquid-accent rounded-full animate-bounce"></div>
               <div className="w-2 h-2 bg-liquid-accent rounded-full animate-bounce delay-100"></div>
               <div className="w-2 h-2 bg-liquid-accent rounded-full animate-bounce delay-200"></div>
             </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input Area */}
      <div className="bg-liquid-surface border border-gray-700 rounded-xl p-2 relative">
        {imagePreview && (
          <div className="absolute bottom-full left-0 mb-2 p-2 bg-gray-800 rounded-lg border border-gray-700 flex items-center gap-2">
            <img src={imagePreview} alt="Preview" className="h-16 w-16 object-cover rounded" />
            <button onClick={clearImage} className="text-gray-400 hover:text-white p-1">✕</button>
          </div>
        )}
        
        <div className="flex items-end gap-2">
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 text-gray-400 hover:text-liquid-accent transition-colors"
            title="Upload Image"
          >
            📎
          </button>
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleImageSelect}
            accept="image/*"
            className="hidden"
          />
          
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Type a message..."
            className="flex-1 bg-transparent border-none outline-none text-white resize-none py-3 max-h-32"
            rows={1}
          />
          
          <button 
            onClick={sendMessage}
            disabled={isLoading || (!inputText.trim() && !selectedImage)}
            className="p-3 bg-liquid-accent text-liquid-bg rounded-lg font-bold hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
};

export default SmartChat;
