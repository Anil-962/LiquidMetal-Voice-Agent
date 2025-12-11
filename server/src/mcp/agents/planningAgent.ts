
import { BaseAgent, AgentType, AgentDecision, AgentContext, ExecutionPlan } from './types';

export class PlanningAgent extends BaseAgent {
  name = AgentType.PLANNING;

  async process(ctx: AgentContext): Promise<AgentDecision> {
    const start = Date.now();
    
    // Heuristic: If intent suggests complex task, generate plan
    const complexIntents = ['generate_action_plan', 'automate_research_topic', 'write_code_snippet'];
    
    if (complexIntents.includes(ctx.nluResult.intent) && !ctx.plan) {
      
      const plan: ExecutionPlan = {
        goal: ctx.nluResult.intent,
        steps: [
          { id: '1', description: 'Search for relevant information', agent: AgentType.SEARCH, status: 'pending' },
          { id: '2', description: 'Retrieve context from memory', agent: AgentType.MEMORY, status: 'pending' },
          { id: '3', description: 'Execute necessary tools', agent: AgentType.TOOL, status: 'pending' },
          { id: '4', description: 'Synthesize final response', agent: AgentType.DIALOG, status: 'pending' }
        ]
      };

      ctx.plan = plan;
      ctx.scratchpad.push(`[Planning] Created 4-step execution plan for "${ctx.input}"`);

      return {
        agent: this.name,
        action: 'DELEGATE',
        reason: 'Complex task detected. Plan created.',
        data: { plan },
        latency: Date.now() - start,
        confidence: 0.95
      };
    }

    return {
      agent: this.name,
      action: 'PROCEED',
      reason: 'No complex planning required.',
      latency: Date.now() - start,
      confidence: 1.0
    };
  }
}
