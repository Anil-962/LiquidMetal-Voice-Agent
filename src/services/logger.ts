
import axios from 'axios';
import { LogEntry } from '../types';

const API_URL = 'http://localhost:3000';

export const Logger = {
  log: async (level: LogEntry['level'], message: string, code?: string | number) => {
    // Simple PII Redaction (emails)
    const redactedMessage = message.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[REDACTED_EMAIL]');

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: redactedMessage,
      code
    };

    // Console output for local debugging
    const style = level === 'error' ? 'color: red' : level === 'warn' ? 'color: orange' : 'color: cyan';
    console.log(`%c[${level.toUpperCase()}] ${redactedMessage}`, style, code || '');

    // Send to backend (fire and forget)
    try {
      await axios.post(`${API_URL}/api/logs`, entry);
    } catch (e) {
      // Fail silently if logger backend is down to avoid loops
    }

    return entry;
  }
};
