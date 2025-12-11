
import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { CONFIG } from '../utils/config';
import { sttHandler } from './handlers/sttHandler';
import { ttsHandler } from './handlers/ttsHandler';
import { bucketsHandler } from './handlers/bucketsHandler';
import { smartSql } from '../utils/smartSql';
import { orchestrator } from './orchestrator';
import { RateLimiter } from '../utils/rateLimiter';
import { Buffer } from 'node:buffer';
import { memoryHandler } from './handlers/memoryHandler';

const app = express();
app.use(cors());
app.use(express.json());

// --- API ROUTES ---
app.get('/health', (req, res) => res.json({ status: 'online', role: process.env.SERVICE_ROLE || 'MONOLITH' }));
app.get('/api/usage', async (req, res) => {
    // Mock for demo
    res.json([
      { id: 1, session_id: 'sess_1', event_type: 'STT', tokens: 150, cost: 0.002, timestamp: new Date().toISOString() },
      { id: 2, session_id: 'sess_1', event_type: 'INFERENCE', tokens: 300, cost: 0.015, timestamp: new Date().toISOString() }
    ]);
});
app.get('/api/history', async (req, res) => {
    res.json([
      { session_id: 'sess_1', started_at: new Date().toISOString(), transcript_summary: "Voice Architecture discussion" }
    ]);
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const rateLimiter = new RateLimiter(50, 5); 

wss.on('connection', async (ws: WebSocket) => {
  const sessionId = uuidv4();
  const userId = 'user_admin'; 

  console.log(`[Gateway] Connection: ${sessionId}`);
  
  if (!rateLimiter.check(userId, 5)) {
    ws.close(1008, "Rate Limit");
    return;
  }

  // Init Session
  memoryHandler.initializeSession(sessionId, userId);
  await smartSql.startSession(sessionId, userId).catch(e => console.warn("DB offline"));

  ws.on('message', async (message: Buffer) => {
    try {
      const payload = JSON.parse(message.toString());
      const timestamp = Date.now();

      if (payload.type === 'audio') {
        const inputAudio = Buffer.from(payload.data, 'base64');
        
        // 1. Raw Archival
        bucketsHandler.saveRawInput(sessionId, timestamp, inputAudio).catch(() => {});

        // 2. STT
        const transcription = await sttHandler.transcribe(inputAudio);
        if (!transcription) return;

        ws.send(JSON.stringify({ type: 'transcription', content: transcription }));

        // 3. Orchestrator Processing (The Brain)
        const responseText = await orchestrator.processTurn(sessionId, userId, transcription, ws);
        
        // 4. TTS
        const outputAudio = await ttsHandler.synthesize(responseText);
        
        // 5. Response
        ws.send(JSON.stringify({ type: 'audio', data: outputAudio.toString('base64') }));

        // 6. Logging
        Promise.all([
          bucketsHandler.saveTTSOutput(sessionId, timestamp, outputAudio),
          bucketsHandler.saveTranscript(sessionId, timestamp, { userText: transcription, agentText: responseText }),
          smartSql.logUsage(sessionId, userId, 'INFERENCE', responseText.length, 0.01)
        ]).catch(() => {});
      }
      else if (payload.type === 'interrupt') {
        console.log(`[Gateway] Interrupt ${sessionId}`);
      }
    } catch (error) {
      console.error(`[Gateway] Error:`, error);
    }
  });

  ws.on('close', async () => {
    await smartSql.endSession(sessionId).catch(() => {});
  });
});

server.listen(CONFIG.PORT, () => {
  console.log(`💧 LiquidMetal Raindrop Platform v3.0 [GOD MODE]`);
  console.log(`   Listening on port ${CONFIG.PORT}`);
});
