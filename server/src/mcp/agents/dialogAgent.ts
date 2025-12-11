
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';
import { vultrClient } from '../../utils/vultrClient';
import { memoryManager } from '../memory/memoryManager';

export class DialogAgent extends BaseAgent {
  name = AgentType.DIALOG;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();

    // 1. Construct System Prompt based on Persona + Scratchpad
    const persona = ctx.memoryContext.userProfile.systemPromptOverride || "You are LiquidMetal, a helpful AI.";
    const memories = ctx.memoryContext.relevantMemories.map(m => `[Memory]: ${m.content}`).join('\n');
    const tools = ctx.toolOutputs.join('\n');
    
    const augmentedInput = `
    ${persona}
    
    Relevant Memories:
    ${memories}
    
    Tool Outputs:
    ${tools}
    
    Context:
    ${ctx.scratchpad.join('\n')}
    
    User Input: ${ctx.input}
    
    Generate a concise, spoken response.
    `;

    // 2. Inference
    const history = memoryManager.formatPrompt(ctx.memoryContext);
    // We override the last message or system prompt for the generation phase
    // For simplicity in this demo, we re-ask Vultr with the augmented context
    
    // Note: In a real system, we'd use a dedicated 'generation' call distinct from NLU
    // Here we reuse vultrClient but logically it's the "Generation" phase
    
    const response = await vultrClient.rerankResponses(augmentedInput, [ctx.nluResult.response_text]); 
    // ^ Mocking generation by re-verifying NLU response against tool outputs, 
    // or typically we'd do a fresh generation call. 
    // For this hackathon architecture, let's assume NLU gave us a draft, 
    // and if tools ran, we modify it.
    
    let finalResponse = ctx.nluResult.response_text;
    if (ctx.toolOutputs.length > 0) {
       // Naive concatenation for demo stability
       finalResponse = `${ctx.toolOutputs[0]} ${finalResponse}`; 
    }

    return {
      agent: this.name,
      action: 'RESPOND',
      reason: 'Response generated.',
      data: { text: finalResponse },
      latency: Date.now() - start,
      confidence: 1.0
    };
  }
}
