
import React from 'react';
import { AppMode, User } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  currentMode: AppMode;
  onModeChange: (mode: AppMode) => void;
  user?: User | null;
  onLogout?: () => void;
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
}

const Layout: React.FC<LayoutProps> = ({ 
  children, 
  currentMode, 
  onModeChange,
  user,
  onLogout,
  theme,
  toggleTheme
}) => {
  // Restored items in specific order
  const navItems = [
    { mode: AppMode.RAINDROP, label: 'Raindrop Uplink', icon: '📡' },
    { mode: AppMode.LIVE_AGENT, label: 'Gemini Direct', icon: '🎙️' },
    { mode: AppMode.SMART_CHAT, label: 'Smart Chat', icon: '💬' },
    { mode: AppMode.IMAGE_GEN, label: 'Image Gen', icon: '🖼️' },
    { mode: AppMode.VIDEO_GEN, label: 'Video Gen', icon: '🎥' },
    { mode: AppMode.TTS, label: 'TTS Lab', icon: '🔊' },
  ];
  
  const bottomItems = [
    { mode: AppMode.HISTORY, label: 'Memory', icon: '🧠' },
    { mode: AppMode.BILLING, label: 'Billing', icon: '💳' },
  ];

  return (
    <div className={`flex h-screen bg-liquid-bg text-liquid-text overflow-hidden font-sans ${theme === 'dark' ? 'dark' : ''}`}>
      {/* Sidebar */}
      <aside className="w-20 md:w-64 bg-liquid-surface border-r border-liquid-border flex flex-col flex-shrink-0 transition-all duration-300">
        <div className="p-4 md:p-6 border-b border-liquid-border flex items-center justify-center md:justify-start gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-liquid-accent animate-pulse-slow"></div>
          <span className="hidden md:block text-lg font-bold tracking-wider text-liquid-text">LiquidMetal</span>
        </div>
        
        <nav className="flex-1 py-6 space-y-2 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-800">
          {navItems.map((item) => (
            <button
              key={item.mode}
              onClick={() => onModeChange(item.mode)}
              className={`w-full flex items-center gap-4 px-4 py-3 text-left transition-colors duration-200
                ${currentMode === item.mode 
                  ? 'bg-liquid-bg border-r-4 border-liquid-accent text-liquid-text font-bold' 
                  : 'text-liquid-secondary hover:bg-liquid-bg hover:text-liquid-text'
                }`}
              aria-label={`Navigate to ${item.label}`}
              aria-current={currentMode === item.mode ? 'page' : undefined}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="hidden md:block font-medium">{item.label}</span>
            </button>
          ))}
          
           <div className="my-2 border-t border-liquid-border mx-4"></div>

           {bottomItems.map((item) => (
            <button
              key={item.mode}
              onClick={() => onModeChange(item.mode)}
              className={`w-full flex items-center gap-4 px-4 py-3 text-left transition-colors duration-200
                ${currentMode === item.mode 
                  ? 'bg-liquid-bg border-r-4 border-liquid-accent text-liquid-text font-bold' 
                  : 'text-liquid-secondary hover:bg-liquid-bg hover:text-liquid-text'
                }`}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="hidden md:block font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-liquid-border text-xs text-liquid-secondary hidden md:block">
          {user && (
            <div className="mb-4">
              <p className="font-bold text-liquid-text">{user.name}</p>
              <p>{user.email}</p>
              {onLogout && (
                <button onClick={onLogout} className="mt-2 text-red-500 hover:text-red-400 transition-colors">
                  Disconnect
                </button>
              )}
            </div>
          )}
          {toggleTheme && (
             <button onClick={toggleTheme} className="mb-2 text-liquid-secondary hover:text-liquid-text flex items-center gap-2 transition-colors">
               {theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
             </button>
          )}
          <p>Powered by Gemini 2.5</p>
          <p className="mt-1">Raindrop Platform v4.0</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        <header className="h-16 bg-liquid-surface/95 backdrop-blur border-b border-liquid-border flex items-center px-6 justify-between sticky top-0 z-10 transition-colors duration-300">
          <h1 className="text-xl font-semibold text-liquid-text">
            {[...navItems, ...bottomItems].find(i => i.mode === currentMode)?.label}
          </h1>
          <div className="flex items-center gap-2">
             <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
             <span className="text-xs text-green-600 dark:text-green-400 font-mono font-bold">SYSTEM ONLINE</span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-4 md:p-8 relative">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
