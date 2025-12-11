import { Pool } from 'pg';
import { CONFIG } from './config';

export class SmartSQL {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: CONFIG.DATABASE_URL,
    });
    
    // Test connection
    this.pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
    });
  }

  async startSession(sessionId: string, userId: string): Promise<void> {
    const query = `
      INSERT INTO sessions (session_id, user_id, started_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (session_id) DO NOTHING
    `;
    try {
      await this.pool.query(query, [sessionId, userId]);
    } catch (err) {
      console.error('[SmartSQL] Failed to start session', err);
    }
  }

  async endSession(sessionId: string): Promise<void> {
    const query = `
      UPDATE sessions 
      SET ended_at = NOW() 
      WHERE session_id = $1
    `;
    try {
      await this.pool.query(query, [sessionId]);
    } catch (err) {
      console.error('[SmartSQL] Failed to end session', err);
    }
  }

  async logUsage(
    sessionId: string, 
    userId: string, 
    eventType: 'STT' | 'TTS' | 'INFERENCE', 
    tokens: number = 0, 
    cost: number = 0
  ): Promise<void> {
    const query = `
      INSERT INTO usage_logs (session_id, user_id, event_type, tokens, cost, timestamp)
      VALUES ($1, $2, $3, $4, $5, NOW())
    `;
    try {
      await this.pool.query(query, [sessionId, userId, eventType, tokens, cost]);
    } catch (err) {
      console.error('[SmartSQL] Failed to log usage', err);
    }
  }

  async getUserStats(userId: string): Promise<{ totalCost: number, totalRequests: number }> {
    const query = `
      SELECT SUM(cost) as total_cost, COUNT(*) as count 
      FROM usage_logs 
      WHERE user_id = $1
    `;
    try {
      const res = await this.pool.query(query, [userId]);
      return {
        totalCost: parseFloat(res.rows[0].total_cost || '0'),
        totalRequests: parseInt(res.rows[0].count || '0')
      };
    } catch (err) {
      return { totalCost: 0, totalRequests: 0 };
    }
  }
}

export const smartSql = new SmartSQL();