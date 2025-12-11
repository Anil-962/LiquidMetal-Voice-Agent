
import { Pool } from 'pg';
import { CONFIG } from './config';
import { ChatMessage, MemoryEntry, UserPreference } from './types';

export class SmartSQL {
  private pool: Pool;
  private isConnected: boolean = true;

  constructor() {
    this.pool = new Pool({
      connectionString: CONFIG.DATABASE_URL,
      connectionTimeoutMillis: 2000, // Fail fast
    });
    
    // Prevent crash on idle client error
    this.pool.on('error', (err) => {
      console.error('[SmartSQL] Unexpected db error on idle client', err);
      this.isConnected = false;
    });
  }

  // Generic Safe Query Wrapper
  private async safeQuery(text: string, params: any[] = []): Promise<any> {
    try {
      return await this.pool.query(text, params);
    } catch (e) {
      console.warn(`[SmartSQL] Query failed (Non-fatal): ${text.substring(0, 50)}...`);
      return { rows: [] }; // Return empty result on failure to prevent destructuring errors
    }
  }

  async startSession(sessionId: string, userId: string): Promise<void> {
    await this.safeQuery(`
      INSERT INTO sessions (session_id, user_id, started_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (session_id) DO NOTHING
    `, [sessionId, userId]);
  }

  async endSession(sessionId: string): Promise<void> {
    await this.safeQuery(`
      UPDATE sessions SET ended_at = NOW() WHERE session_id = $1
    `, [sessionId]);
  }

  async logUsage(
    sessionId: string, 
    userId: string, 
    eventType: string, 
    tokens: number = 0, 
    cost: number = 0
  ): Promise<void> {
    await this.safeQuery(`
      INSERT INTO usage_logs (session_id, user_id, event_type, tokens, cost, timestamp)
      VALUES ($1, $2, $3, $4, $5, NOW())
    `, [sessionId, userId, eventType, tokens, cost]);
  }

  async logMessage(sessionId: string, role: string, content: string): Promise<void> {
    await this.safeQuery(`
      INSERT INTO messages (session_id, role, content) VALUES ($1, $2, $3)
    `, [sessionId, role, content]);
  }

  // --- Memory & Preferences (Mock returns if DB down) ---

  async getUserPreferences(userId: string): Promise<UserPreference> {
    const res = await this.safeQuery(`SELECT * FROM user_preferences WHERE user_id = $1`, [userId]);
    if (!res.rows || res.rows.length === 0) {
      // Default fallback if DB is down or user new
      return { userId, voiceId: 'Zephyr', speakingRate: 1.0, language: 'en-US' };
    }
    const r = res.rows[0];
    return {
      userId: r.user_id,
      voiceId: r.voice_id,
      speakingRate: r.speaking_rate,
      language: r.language,
      systemPromptOverride: r.system_prompt_override
    };
  }

  async getRecentMessages(sessionId: string, limit: number = 20): Promise<ChatMessage[]> {
    const res = await this.safeQuery(
      `SELECT role, content FROM messages WHERE session_id = $1 ORDER BY created_at ASC LIMIT $2`, 
      [sessionId, limit]
    );
    return res.rows.map((r: any) => ({
      role: r.role,
      content: r.content,
      timestamp: Date.now() // Mock timestamp if not fetched
    }));
  }

  async getLongTermMemories(userId: string): Promise<MemoryEntry[]> {
    const res = await this.safeQuery(
      `SELECT id, user_id, content, embedding, memory_type, created_at FROM memories WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId]
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      content: r.content,
      embedding: r.embedding,
      type: r.memory_type,
      createdAt: r.created_at
    }));
  }

  async saveMemory(userId: string, content: string, embedding: number[], type: string): Promise<void> {
    await this.safeQuery(
      `INSERT INTO memories (user_id, content, embedding, memory_type) VALUES ($1, $2, $3, $4)`,
      [userId, content, embedding, type]
    );
  }

  async getUserStats(userId: string): Promise<{ totalCost: number, totalRequests: number }> {
    const res = await this.safeQuery(
      `SELECT SUM(cost) as total_cost, COUNT(*) as count FROM usage_logs WHERE user_id = $1`,
      [userId]
    );
    if (!res.rows || res.rows.length === 0) return { totalCost: 0, totalRequests: 0 };
    return {
      totalCost: parseFloat(res.rows[0].total_cost || '0'),
      totalRequests: parseInt(res.rows[0].count || '0')
    };
  }
}

export const smartSql = new SmartSQL();
