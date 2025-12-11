
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';
import { functionCallHandler } from '../handlers/functionCallHandler';

export class ToolAgent extends BaseAgent {
  name = AgentType.TOOL;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();

    if (!ctx.nluResult.tool_call) {
      return {
        agent: this.name,
        action: 'PROCEED',
        reason: 'No tools required.',
        latency: Date.now() - start,
        confidence: 1.0
      };
    }

    try {
      console.log(`[ToolAgent] Executing: ${ctx.nluResult.tool_call.name}`);
      const output = await functionCallHandler.execute(
        ctx.nluResult.tool_call, 
        ctx.userId
      );
      
      // Add result to context
      ctx.toolOutputs.push(`Tool [${ctx.nluResult.tool_call.name}] Output: ${output}`);
      ctx.scratchpad.push(`Executed tool ${ctx.nluResult.tool_call.name}. Result: ${output}`);

      return {
        agent: this.name,
        action: 'PROCEED',
        reason: 'Tool execution successful.',
        data: { output },
        latency: Date.now() - start,
        confidence: 1.0
      };
    } catch (e) {
      return {
        agent: this.name,
        action: 'MODIFY', // Don't crash, just inform dialog agent of failure
        reason: 'Tool execution failed.',
        data: { error: e },
        latency: Date.now() - start,
        confidence: 1.0
      };
    }
  }
}
