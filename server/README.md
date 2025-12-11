# Raindrop MCP Backend

This is the Node.js backend for the LiquidMetal Voice Agent, implementing the Raindrop Architecture.

## Architecture

1.  **MCP Server**: Express + WebSocket for real-time handling.
2.  **Handlers**: Modular logic for STT, NLU, TTS, Memory, and Storage.
3.  **SmartBuckets**: Abstraction over Vultr Object Storage.
4.  **SmartInference**: Abstraction over Vultr Serverless Inference (LLM).

## Setup

1.  Navigate to `server/`
2.  `npm install`
3.  Create `.env` based on `utils/config.ts`
4.  `npm run dev`

## Endpoints

### HTTP
- `GET /health`: System status check.

### WebSocket `/`
- Send JSON: `{ "type": "audio", "data": "BASE64_PCM" }`
- Receive JSON: `{ "type": "audio", "data": "BASE64_MP3" }`

## Integration Points
- **Vultr**: Used for Inference and Object Storage.
- **ElevenLabs**: Used for high-quality TTS.
