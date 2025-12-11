
import { MCPContext, ChatMessage, MemoryEntry } from '../../utils/types';
import { smartSql } from '../../utils/smartSql';
import { vultrClient } from '../../utils/vultrClient';

export class MemoryManager {
  
  // Weights for ranking algorithm
  private readonly RECENCY_WEIGHT = 0.3;
  private readonly SIMILARITY_WEIGHT = 0.7;
  private readonly SIMILARITY_THRESHOLD = 0.75; // Only return relevant memories

  /**
   * Builds the complete context window for the LLM
   */
  async buildContext(sessionId: string, userId: string, currentQuery: string): Promise<MCPContext> {
    // 1. Parallel Fetch: Preferences, Recent Chat, Long Term Memories
    const [prefs, history, allMemories] = await Promise.all([
      smartSql.getUserPreferences(userId),
      smartSql.getRecentMessages(sessionId, 20), // Short-term memory
      smartSql.getLongTermMemories(userId)
    ]);

    // 2. Vector Search (Ranking)
    const queryEmbedding = await vultrClient.generateEmbedding(currentQuery);
    const relevantMemories = this.rankMemories(allMemories, queryEmbedding);

    return {
      sessionId,
      userId,
      userProfile: prefs,
      shortTermHistory: history,
      relevantMemories
    };
  }

  /**
   * Cosine Similarity and Ranking Logic
   */
  private rankMemories(memories: MemoryEntry[], queryVec: number[]): MemoryEntry[] {
    const scored = memories.map(mem => {
      const similarity = this.cosineSimilarity(mem.embedding, queryVec);
      
      // Normalize recency (0 to 1 score based on age in days)
      const ageInDays = (Date.now() - new Date(mem.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      const recencyScore = Math.exp(-ageInDays / 7); // Decay over a week

      // Final Score
      const totalScore = (similarity * this.SIMILARITY_WEIGHT) + (recencyScore * this.RECENCY_WEIGHT);
      
      return { ...mem, relevanceScore: totalScore };
    });

    // Filter and Sort
    return scored
      .filter(m => (m.relevanceScore || 0) > 0.5) // Minimum relevance
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))
      .slice(0, 5); // Top 5 relevant memories
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] ** 2;
      normB += vecB[i] ** 2;
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Adds a new memory (fact extraction)
   */
  async remember(userId: string, content: string, type: 'fact' | 'summary' = 'fact') {
    const embedding = await vultrClient.generateEmbedding(content);
    await smartSql.saveMemory(userId, content, embedding, type);
  }

  /**
   * Compiles messages into a prompt format
   */
  formatPrompt(context: MCPContext): ChatMessage[] {
    const systemContent = `
    Identity: Raindrop Voice Agent.
    User Profile: Speaking Rate ${context.userProfile.speakingRate}, Lang ${context.userProfile.language}.
    
    Long Term Memory Context:
    ${context.relevantMemories.map(m => `- ${m.content}`).join('\n')}
    
    Instructions:
    ${context.userProfile.systemPromptOverride || "Be concise, helpful, and futuristic."}
    `;

    const systemMsg: ChatMessage = { role: 'system', content: systemContent };
    return [systemMsg, ...context.shortTermHistory];
  }
}

export const memoryManager = new MemoryManager();
