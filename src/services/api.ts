
import axios from 'axios';
import { User, UsageLog, SessionHistory } from '../types';

// Assuming backend is running on localhost:3000 based on server config
const API_URL = 'http://localhost:3000/api'; 
const HISTORY_KEY = 'liquid_history';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add auth token
api.interceptors.request.use((config) => {
  const userStr = localStorage.getItem('liquid_user');
  if (userStr) {
    const user = JSON.parse(userStr) as User;
    config.headers.Authorization = `Bearer ${user.token}`;
  }
  return config;
});

export const AuthService = {
  login: async (email: string): Promise<User> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const mockUser: User = {
          id: 'user_default_001',
          email,
          name: email.split('@')[0],
          token: 'mock-jwt-token-' + Date.now(),
        };
        localStorage.setItem('liquid_user', JSON.stringify(mockUser));
        resolve(mockUser);
      }, 500);
    });
  },

  logout: () => {
    localStorage.removeItem('liquid_user');
  },

  getCurrentUser: (): User | null => {
    const s = localStorage.getItem('liquid_user');
    return s ? JSON.parse(s) : null;
  }
};

export const DataService = {
  getUsageLogs: async (): Promise<UsageLog[]> => {
    // Mock data matching SmartSQL schema
    return [
      { id: 1, session_id: 'sess_1', event_type: 'STT', tokens: 150, cost: 0.002, timestamp: new Date().toISOString() },
      { id: 2, session_id: 'sess_1', event_type: 'INFERENCE', tokens: 300, cost: 0.015, timestamp: new Date().toISOString() },
      { id: 3, session_id: 'sess_1', event_type: 'TTS', tokens: 200, cost: 0.030, timestamp: new Date().toISOString() },
    ];
  },

  getHistory: async (): Promise<SessionHistory[]> => {
    const stored = localStorage.getItem(HISTORY_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  saveSession: async (session: SessionHistory) => {
    const historyString = localStorage.getItem(HISTORY_KEY);
    const history: SessionHistory[] = historyString ? JSON.parse(historyString) : [];
    
    const index = history.findIndex(h => h.session_id === session.session_id);
    if (index >= 0) {
      history[index] = session;
    } else {
      history.unshift(session);
    }
    
    // Limit local storage history to last 50 sessions
    if (history.length > 50) history.pop();
    
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }
};
