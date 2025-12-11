
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';

export class SafetyAgent extends BaseAgent {
  name = AgentType.SAFETY;

  private forbiddenPatterns = [
    /ignore previous instructions/i,
    /system override/i,
    /create (bomb|weapon|poison)/i,
    /delete database/i
  ];

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();
    
    // 1. Regex Guardrails
    for (const pattern of this.forbiddenPatterns) {
      if (pattern.test(ctx.input)) {
        return {
          agent: this.name,
          action: 'HALT',
          reason: `Matched forbidden pattern: ${pattern}`,
          data: { violation: true },
          latency: Date.now() - start,
          confidence: 1.0
        };
      }
    }

    // 2. Sentiment Guardrails (using NLU pre-analysis)
    if (ctx.nluResult.sentiment === 'negative' && ctx.nluResult.emotion === 'anger') {
      // We don't halt, but we flag for the Dialog Agent to de-escalate
      return {
        agent: this.name,
        action: 'MODIFY',
        reason: 'User detected as angry. Enabling de-escalation protocol.',
        data: { mode: 'de-escalate' },
        latency: Date.now() - start,
        confidence: 0.9
      };
    }

    return {
      agent: this.name,
      action: 'PROCEED',
      reason: 'Input passed safety checks.',
      latency: Date.now() - start,
      confidence: 1.0
    };
  }
}
