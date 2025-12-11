
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';

export class CorrectionAgent extends BaseAgent {
  name = AgentType.CORRECTION;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();
    const lastOutput = ctx.toolOutputs[ctx.toolOutputs.length - 1] || "";
    
    // Mock Hallucination Detection
    // In production, this calls a dedicated Vultr inference model trained on fact-checking
    const hasHallucination = lastOutput.includes("time machine") || lastOutput.includes("flux capacitor");
    const hasError = lastOutput.startsWith("Error:");

    if (hasHallucination) {
      ctx.scratchpad.push(`[Correction] Detected hallucination in output. Rewriting...`);
      return {
        agent: this.name,
        action: 'MODIFY',
        reason: 'Hallucination detected.',
        data: { correction: "I cannot verify that information physically." },
        latency: Date.now() - start,
        confidence: 0.9
      };
    }

    if (hasError && ctx.iterationCount < 3) {
      ctx.scratchpad.push(`[Correction] Tool error detected. Requesting retry (Attempt ${ctx.iterationCount + 1})...`);
      return {
        agent: this.name,
        action: 'DELEGATE', // Loop back to Tool Agent
        reason: 'Error retry strategy engaged.',
        latency: Date.now() - start,
        confidence: 0.85
      };
    }

    return {
      agent: this.name,
      action: 'PROCEED',
      reason: 'Output verifies as safe and accurate.',
      latency: Date.now() - start,
      confidence: 0.99
    };
  }
}
