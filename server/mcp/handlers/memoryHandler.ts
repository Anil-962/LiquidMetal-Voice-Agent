import { MCPContext } from '../../utils/types';

interface UserProfile {
  userId: string;
  preferredVoiceId: string;
  name?: string;
}

interface SmartMemoryEntry {
  context: MCPContext;
  profile: UserProfile;
  lastActive: number;
}

// TTL in milliseconds (e.g., 30 minutes)
const SESSION_TTL = 30 * 60 * 1000;
const MAX_TURNS = 10;

const memoryStore = new Map<string, SmartMemoryEntry>();

export class MemoryHandler {
  
  constructor() {
    // Background cleanup job
    setInterval(() => this.pruneSessions(), 60000);
  }

  initializeSession(sessionId: string, userId: string): void {
    if (!memoryStore.has(sessionId)) {
      memoryStore.set(sessionId, {
        context: {
          sessionId,
          userId,
          history: []
        },
        profile: {
          userId,
          preferredVoiceId: 'Zephyr' // Default
        },
        lastActive: Date.now()
      });
    }
  }

  getEntry(sessionId: string): SmartMemoryEntry | undefined {
    const entry = memoryStore.get(sessionId);
    if (entry) {
      entry.lastActive = Date.now();
    }
    return entry;
  }

  getContext(sessionId: string): MCPContext {
    const entry = this.getEntry(sessionId);
    if (!entry) throw new Error("Session expired or invalid");
    return entry.context;
  }

  getProfile(sessionId: string): UserProfile {
    const entry = this.getEntry(sessionId);
    if (!entry) throw new Error("Session expired or invalid");
    return entry.profile;
  }

  addToHistory(sessionId: string, role: 'user' | 'agent', content: string) {
    const entry = this.getEntry(sessionId);
    if (!entry) return;

    // "Compression": We strip unnecessary whitespace and metadata to save context tokens
    const compressedContent = content.trim().replace(/\s+/g, ' ');

    entry.context.history.push({ role, content: compressedContent });
    
    // Limit to last 10 turns (5 interactions)
    if (entry.context.history.length > MAX_TURNS) {
      entry.context.history = entry.context.history.slice(-MAX_TURNS);
    }
  }

  private pruneSessions() {
    const now = Date.now();
    for (const [id, entry] of memoryStore.entries()) {
      if (now - entry.lastActive > SESSION_TTL) {
        console.log(`[SmartMemory] Pruning expired session: ${id}`);
        memoryStore.delete(id);
      }
    }
  }
}

export const memoryHandler = new MemoryHandler();