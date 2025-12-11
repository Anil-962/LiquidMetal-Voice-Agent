
import { BaseAgent, AgentType, AgentDecision, AgentContext } from './types';

export class MetaAgent extends BaseAgent {
  name = AgentType.META;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();

    // Reflection Loop: specific logic for "optimize_task_list" intent
    // If the pipeline is taking too long (>2s), the MetaAgent simplifies the plan
    const currentDuration = Date.now() - (ctx as any).startTime || 0;
    
    if (currentDuration > 2000 && ctx.plan) {
      ctx.scratchpad.push(`[Meta] Pipeline latency high (${currentDuration}ms). Optimizing plan...`);
      // Prune steps
      ctx.plan.steps = ctx.plan.steps.filter(s => s.status !== 'completed').slice(0, 1);
      
      return {
        agent: this.name,
        action: 'MODIFY',
        reason: 'Latency Optimization Protocol engaged.',
        latency: Date.now() - start,
        confidence: 0.9
      };
    }

    return {
      agent: this.name,
      action: 'PROCEED',
      reason: 'System operating within nominal parameters.',
      latency: Date.now() - start,
      confidence: 1.0
    };
  }
}
