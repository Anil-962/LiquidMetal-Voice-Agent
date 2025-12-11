
import { AgentContext, AgentType } from './agents/types';
import { SafetyAgent } from './agents/safetyAgent';
import { ToolAgent } from './agents/toolAgent';
import { DialogAgent } from './agents/dialogAgent';
import { PlanningAgent } from './agents/planningAgent';
import { CorrectionAgent } from './agents/correctionAgent';
import { MetaAgent } from './agents/metaAgent';
import { SearchAgent } from './agents/searchAgent';
// Memory Agent is implicitly handled via memoryManager for speed in this demo
import { vultrClient } from '../utils/vultrClient';
import { memoryManager } from './memory/memoryManager';
import { WebSocket } from 'ws';

export class MCPOrchestrator {
  // The Swarm
  private safetyAgent = new SafetyAgent();
  private planningAgent = new PlanningAgent();
  private metaAgent = new MetaAgent();
  private searchAgent = new SearchAgent();
  private toolAgent = new ToolAgent();
  private correctionAgent = new CorrectionAgent();
  private dialogAgent = new DialogAgent();

  async processTurn(
    sessionId: string, 
    userId: string, 
    text: string, 
    ws?: WebSocket
  ): Promise<string> {
    const startTotal = Date.now();
    this.broadcast(ws, 'thought', `[Orchestrator] Turn Started: "${text}"`);

    // 1. Context & NLU
    const [context, nluResult] = await Promise.all([
      memoryManager.buildContext(sessionId, userId, text),
      vultrClient.performNLU(text, [], userId, sessionId)
    ]);

    const ctx: AgentContext = {
      sessionId,
      userId,
      input: text,
      nluResult,
      memoryContext: context,
      toolOutputs: [],
      scratchpad: [],
      iterationCount: 0,
      // @ts-ignore
      startTime: startTotal
    };

    this.broadcast(ws, 'thought', `[NLU] Intent: ${nluResult.intent} (${(nluResult.confidence * 100).toFixed(0)}%)`);

    // --- PIPELINE EXECUTION ---

    // 2. Meta & Safety Check
    await this.metaAgent.process(ctx);
    const safety = await this.safetyAgent.process(ctx);
    if (safety.action === 'HALT') return "Safety violation detected.";

    // 3. Planning
    const planning = await this.planningAgent.process(ctx);
    if (planning.action === 'DELEGATE' && ctx.plan) {
      this.broadcast(ws, 'thought', `[Planning] Strategy: ${ctx.plan.steps.map(s=>s.description).join(' -> ')}`);
    }

    // 4. Search & Tools (Parallel if possible, sequential here for safety)
    await this.searchAgent.process(ctx);
    
    if (ctx.nluResult.tool_call) {
      this.broadcast(ws, 'thought', `[Tool] Invoking ${ctx.nluResult.tool_call.name}...`);
      await this.toolAgent.process(ctx);
    }

    // 5. Correction Loop
    let correction = await this.correctionAgent.process(ctx);
    while (correction.action === 'DELEGATE' && ctx.iterationCount < 2) {
      ctx.iterationCount++;
      this.broadcast(ws, 'thought', `[Correction] Loop ${ctx.iterationCount}: Retrying operation...`);
      // Retry Tool
      await this.toolAgent.process(ctx);
      correction = await this.correctionAgent.process(ctx);
    }

    // 6. Dialog Generation
    this.broadcast(ws, 'thought', `[Dialog] Synthesizing response...`);
    const dialogDecision = await this.dialogAgent.process(ctx);
    
    // Final Metrics
    const totalLatency = Date.now() - startTotal;
    this.broadcast(ws, 'metrics', JSON.stringify({ 
      latency: totalLatency,
      agents_active: 7,
      plan_steps: ctx.plan?.steps.length || 0
    }));

    return dialogDecision.data.text;
  }

  private broadcast(ws: WebSocket | undefined, type: string, content: string) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, content }));
    }
  }
}

export const orchestrator = new MCPOrchestrator();
