
import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import LoginPage from './src/components/Auth/LoginPage';
import LiveAgent from './components/LiveAgent';
import RaindropChat from './src/components/Raindrop/RaindropChat';
import SmartChat from './components/SmartChat';
import ImageGen from './components/ImageGen';
import VideoGen from './components/VideoGen';
import TTS from './components/TTS';
import HistoryPage from './src/components/Dashboard/HistoryPage';
import BillingPage from './src/components/Dashboard/BillingPage';
import MobileAppMock from './src/components/MobileAppMock';
import OfflineIndicator from './src/components/OfflineIndicator';
import { AppMode, User } from './types';
import { AuthService } from './src/services/api';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.RAINDROP);
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [isOffline, setIsOffline] = useState(false);

  // Network listener
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Initialize Theme
  useEffect(() => {
    const savedTheme = localStorage.getItem('liquid_theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
    } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      setTheme('light');
    }
  }, []);

  // Apply Theme
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('liquid_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    // check session
    const currentUser = AuthService.getCurrentUser();
    if (currentUser) setUser(currentUser);
  }, []);

  const handleLogout = () => {
    AuthService.logout();
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  const renderContent = () => {
    switch (mode) {
      case AppMode.RAINDROP:
        return <RaindropChat />;
      case AppMode.LIVE_AGENT:
        return <LiveAgent />;
      case AppMode.SMART_CHAT:
        return <SmartChat />;
      case AppMode.IMAGE_GEN:
        return <ImageGen />;
      case AppMode.VIDEO_GEN:
        return <VideoGen />;
      case AppMode.TTS:
        return <TTS />;
      case AppMode.HISTORY:
        return <HistoryPage />;
      case AppMode.BILLING:
        return <BillingPage />;
      // @ts-ignore
      case 'MOBILE_DEV':
        return <MobileAppMock />;
      default:
        return <RaindropChat />;
    }
  };

  return (
    <Layout 
      currentMode={mode} 
      onModeChange={setMode} 
      user={user} 
      onLogout={handleLogout}
      theme={theme}
      toggleTheme={toggleTheme}
    >
      <OfflineIndicator isOffline={isOffline} />
      {renderContent()}
    </Layout>
  );
};

export default App;
