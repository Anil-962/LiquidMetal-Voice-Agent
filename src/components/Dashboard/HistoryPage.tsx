
import React, { useEffect, useState } from 'react';
import { DataService } from '../../services/api';
import { SessionHistory, Message } from '../../types';

const HistoryPage: React.FC = () => {
  const [sessions, setSessions] = useState<SessionHistory[]>([]);
  const [selectedSession, setSelectedSession] = useState<SessionHistory | null>(null);

  useEffect(() => {
    DataService.getHistory().then(setSessions);
  }, []);

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] max-w-6xl mx-auto gap-6">
       {/* List View */}
       <div className={`${selectedSession ? 'hidden md:block w-1/3' : 'w-full'} flex flex-col`}>
         <h2 className="text-2xl font-bold text-white mb-6">Memory Core</h2>
         <div className="flex-1 overflow-y-auto space-y-3 pr-2">
           {sessions.length === 0 && <p className="text-gray-500 italic">No history found.</p>}
           {sessions.map((sess) => (
             <div 
               key={sess.session_id} 
               onClick={() => setSelectedSession(sess)}
               className={`p-4 rounded-xl border transition-all cursor-pointer group
                 ${selectedSession?.session_id === sess.session_id 
                   ? 'bg-gray-800 border-liquid-accent shadow-[0_0_15px_rgba(0,212,255,0.1)]' 
                   : 'bg-liquid-surface border-gray-800 hover:border-gray-600'
                 }`}
             >
               <div className="flex justify-between items-start mb-2">
                 <h3 className="text-sm font-bold text-white group-hover:text-liquid-accent transition-colors truncate pr-2">
                   {sess.transcript_summary || "Untitled Session"}
                 </h3>
                 <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                    sess.type === 'SMART_CHAT' ? 'bg-blue-900 text-blue-300' : 'bg-purple-900 text-purple-300'
                 }`}>
                   {sess.type}
                 </span>
               </div>
               <div className="flex justify-between items-center text-xs text-gray-500 font-mono">
                 <span>{formatDate(sess.started_at)}</span>
                 <span>{sess.messages.length} msgs</span>
               </div>
             </div>
           ))}
         </div>
       </div>

       {/* Detail View */}
       {selectedSession && (
         <div className="flex-1 flex flex-col bg-gray-900/50 border border-gray-800 rounded-2xl overflow-hidden animate-fade-in">
           <div className="p-4 border-b border-gray-800 bg-gray-900 flex justify-between items-center">
             <div>
               <h3 className="font-bold text-white">{selectedSession.transcript_summary}</h3>
               <p className="text-xs text-gray-500 font-mono">ID: {selectedSession.session_id}</p>
             </div>
             <button 
               onClick={() => setSelectedSession(null)}
               className="md:hidden text-gray-400 hover:text-white"
             >
               Back
             </button>
           </div>
           
           <div className="flex-1 overflow-y-auto p-6 space-y-6">
             {selectedSession.messages.map((msg, idx) => (
                <div key={msg.id + idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-xl p-4 text-sm ${
                    msg.role === 'user' 
                      ? 'bg-liquid-accent/10 border border-liquid-accent/30 text-white' 
                      : 'bg-gray-800 border border-gray-700 text-gray-300'
                  }`}>
                    {msg.image && (
                      <div className="mb-2">
                        <span className="text-xs bg-black/40 px-2 py-1 rounded text-gray-400">Image Attached</span>
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                    <div className="mt-2 pt-2 border-t border-white/5 text-[10px] opacity-50 font-mono flex justify-between">
                      <span>{msg.role.toUpperCase()}</span>
                      <span>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                </div>
             ))}
           </div>
         </div>
       )}
       
       {!selectedSession && sessions.length > 0 && (
         <div className="hidden md:flex flex-1 items-center justify-center text-gray-600 border border-dashed border-gray-800 rounded-2xl">
           <div className="text-center">
             <div className="text-4xl mb-2">📜</div>
             <p>Select a session to view the transcript</p>
           </div>
         </div>
       )}
    </div>
  );
};

export default HistoryPage;
