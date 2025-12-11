import { vultrClient } from '../../utils/vultrClient';
import { memoryHandler } from './memoryHandler';

export class NLUHandler {
  async process(sessionId: string, text: string): Promise<string> {
    // 1. Retrieve Context
    const context = memoryHandler.getContext(sessionId);
    
    // 2. Add User Input to Memory
    memoryHandler.addToHistory(sessionId, 'user', text);

    // 3. Inference
    console.log(`[NLU] Processing for ${sessionId}: ${text.substring(0, 50)}...`);
    
    // Call Vultr SmartInference
    const result = await vultrClient.runInference(text, context.history);

    console.log(`[NLU] Intent: ${result.intent} | Sentiment: ${result.sentiment} | Latency: ${result.latencyMs}ms`);

    // 4. Update Memory with Agent Response (only the conversational text)
    memoryHandler.addToHistory(sessionId, 'agent', result.text);

    // 5. Return conversational text for TTS
    return result.text;
  }
}

export const nluHandler = new NLUHandler();