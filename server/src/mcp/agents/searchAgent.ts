
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';
import { functionCallHandler } from '../handlers/functionCallHandler';

export class SearchAgent extends BaseAgent {
  name = AgentType.SEARCH;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();

    if (ctx.nluResult.intent === 'search_documents' || ctx.nluResult.intent === 'semantic_search') {
      ctx.scratchpad.push(`[Search] Initiating semantic retrieval for: "${ctx.input}"`);
      
      const result = await functionCallHandler.execute({
        name: 'search_documents',
        arguments: { query: ctx.input }
      }, ctx.userId);

      ctx.toolOutputs.push(result);
      
      return {
        agent: this.name,
        action: 'PROCEED',
        reason: 'Search complete.',
        data: { output: result },
        latency: Date.now() - start,
        confidence: 0.95
      };
    }

    return {
      agent: this.name,
      action: 'PROCEED',
      reason: 'No search required.',
      latency: Date.now() - start,
      confidence: 1.0
    };
  }
}
