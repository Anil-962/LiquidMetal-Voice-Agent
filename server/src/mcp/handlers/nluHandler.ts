
import { vultrClient } from '../../utils/vultrClient';
import { memoryManager } from '../memory/memoryManager';
import { functionCallHandler } from './functionCallHandler';
import { smartSql } from '../../utils/smartSql';

export class NLUHandler {
  
  async process(sessionId: string, userId: string, text: string): Promise<string> {
    
    // 1. Build Context (RAG)
    const context = await memoryManager.buildContext(sessionId, userId, text);

    // 2. Log User Input
    await smartSql.logMessage(sessionId, 'user', text);
    
    // Prepare prompt history
    const history = memoryManager.formatPrompt(context);

    // 3. Perform NLU (Intent, Entities, Response Generation)
    const analysis = await vultrClient.performNLU(text, history, userId, sessionId);
    
    let finalText = analysis.response_text;

    // 4. Handle Tool/Function Calls
    if (analysis.tool_call) {
      const toolResult = await functionCallHandler.execute(analysis.tool_call, userId);
      
      // Optionally rerank or regenerate response based on tool result?
      // For speed, we just append or replace.
      // A more advanced system would feed the tool result back into the LLM.
      
      // Simple logic: If tool output is descriptive, prioritize it.
      if (toolResult.length > 20) {
        finalText = toolResult; // Or combine: `${analysis.response_text} \n\n${toolResult}`;
      }
    }

    // 5. Log Metadata & Response
    await smartSql.logMessage(sessionId, 'assistant', finalText);
    console.log(`[NLU] Intent: ${analysis.intent} | Sentiment: ${analysis.sentiment} | Conf: ${analysis.confidence}`);

    // 6. Auto-Memory Extraction
    if (analysis.intent === 'general_chat' && analysis.confidence > 0.8 && text.length > 20) {
       this.extractMemory(userId, text, analysis.topic).catch(console.error);
    }

    return finalText;
  }

  private async extractMemory(userId: string, text: string, topic: string) {
    if (Math.random() > 0.7) {
       await memoryManager.remember(userId, `User mentioned ${topic}: ${text}`, 'fact');
    }
  }
}

export const nluHandler = new NLUHandler();
