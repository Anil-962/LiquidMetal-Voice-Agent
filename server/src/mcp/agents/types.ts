
import { MCPContext, NLUAnalysis } from '../../utils/types';

export enum AgentType {
  SAFETY = 'SAFETY',
  MEMORY = 'MEMORY',
  SEARCH = 'SEARCH',
  TOOL = 'TOOL',
  PLANNING = 'PLANNING',
  DIALOG = 'DIALOG',
  CORRECTION = 'CORRECTION',
  META = 'META'
}

export interface AgentDecision {
  agent: AgentType;
  action: 'PROCEED' | 'HALT' | 'MODIFY' | 'RESPOND' | 'DELEGATE';
  reason: string;
  data?: any;
  latency: number;
  confidence: number;
}

export interface AgentContext {
  sessionId: string;
  userId: string;
  input: string;
  nluResult: NLUAnalysis;
  memoryContext: MCPContext;
  toolOutputs: string[];
  scratchpad: string[]; 
  plan?: ExecutionPlan; // From PlanningAgent
  iterationCount: number; // For self-correction loops
}

export interface ExecutionStep {
  id: string;
  description: string;
  agent: AgentType;
  status: 'pending' | 'completed' | 'failed';
  result?: string;
}

export interface ExecutionPlan {
  goal: string;
  steps: ExecutionStep[];
}

export abstract class BaseAgent {
  abstract name: AgentType;
  abstract process(ctx: AgentContext): Promise<AgentDecision>;
}
