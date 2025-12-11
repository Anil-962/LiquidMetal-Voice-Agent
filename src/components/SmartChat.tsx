
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import { Message } from '../types';
import { createPcmBlob } from '../utils/audioUtils';
import { DataService } from '../services/api';

const SmartChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Float32Array[]>([]);
  
  // Session Persistence
  const sessionIdRef = useRef<string>(Date.now().toString());

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Auto-save session on message update
  useEffect(() => {
    if (messages.length > 0) {
      const firstUserMsg = messages.find(m => m.role === 'user');
      const summary = firstUserMsg ? (firstUserMsg.text.substring(0, 40) + "...") : "New Conversation";
      
      DataService.saveSession({
        session_id: sessionIdRef.current,
        started_at: new Date(parseInt(sessionIdRef.current)).toISOString(),
        messages: messages,
        type: 'SMART_CHAT',
        transcript_summary: summary,
        ended_at: new Date().toISOString()
      });
    }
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

  const toggleRecording = async () => {
    if (isRecording) {
      // Stop Recording
      if (processorRef.current) {
        processorRef.current.disconnect();
        streamRef.current?.getTracks().forEach(t => t.stop());
      }
      setIsRecording(false);
      
      // Transcribe
      const flattened = Float32Array.from(audioChunksRef.current.reduce((acc, val) => {
        const narr = new Float32Array(acc.length + val.length);
        narr.set(acc);
        narr.set(val, acc.length);
        return narr;
      }, new Float32Array(0)));
      
      const blob = createPcmBlob(flattened);
      await transcribeAudio(blob.data);
      audioChunksRef.current = [];
    } else {
      // Start Recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        
        processor.onaudioprocess = (e) => {
           audioChunksRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };

        source.connect(processor);
        processor.connect(ctx.destination);
        processorRef.current = processor;
        setIsRecording(true);
      } catch (e) {
        console.error("Mic error", e);
        alert("Microphone access denied");
      }
    }
  };

  const transcribeAudio = async (base64Audio: string) => {
    setIsLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: 'audio/wav', data: base64Audio } },
            { text: "Transcribe this audio exactly." }
          ]
        }
      });
      const text = response.text || "";
      setInputText(prev => prev + " " + text);
    } catch (e) {
      console.error(e);
      alert("Transcription failed");
    } finally {
      setIsLoading(false);
    }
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
    
    const imageToSend = selectedImage;
    clearImage();

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let response: GenerateContentResponse;

      if (imageToSend) {
        // Multimodal
        const imagePart = await fileToGenerativePart(imageToSend);
        response = await ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          contents: {
            parts: [imagePart, { text: userMsg.text || "Analyze this image." }]
          },
          config: {
             thinkingConfig: { thinkingBudget: 32768 }
          }
        });
      } else {
        // Text Only - Use 3.0 Pro with Thinking for complex tasks
        response = await ai.models.generateContent({
          model: 'gemini-3-pro-preview',
          contents: userMsg.text,
          config: {
            thinkingConfig: { thinkingBudget: 32768 },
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
            <p>Ask me anything. I use Gemini 3.0 Pro with Thinking.</p>
            <p className="text-xs mt-4">Features: Vision, Reasoning (32k Budget), Google Search</p>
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
            placeholder={isRecording ? "Listening..." : "Type a message..."}
            className="flex-1 bg-transparent border-none outline-none text-white resize-none py-3 max-h-32"
            rows={1}
          />
          
          <button 
            onClick={toggleRecording}
            className={`p-3 rounded-lg font-bold transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'text-gray-400 hover:text-white'}`}
            title="Mic"
          >
            🎙️
          </button>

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
