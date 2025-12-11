
import dotenv from 'dotenv';
dotenv.config();

export const CONFIG = {
  PORT: process.env.PORT || 3000,
  VULTR_API_KEY: process.env.VULTR_API_KEY || '',
  VULTR_INFERENCE_URL: process.env.VULTR_INFERENCE_URL || 'https://api.vultr.com/v2/inference',
  ELEVENLABS_API_KEY: process.env.ELEVENLABS_API_KEY || '',
  RAINDROP_BUCKET_NAME: process.env.RAINDROP_BUCKET_NAME || 'liquidmetal-logs',
  MCP_AUTH_TOKEN: process.env.MCP_AUTH_TOKEN || 'default-dev-token',
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/raindrop_db',
  VOICE_ID: process.env.DEFAULT_VOICE_ID || '21m00Tcm4TlvDq8ikWAM', // Rachel
  MODEL_ID: 'zephyr-7b-beta-Q5_K_M', // Vultr Model
};

if (!CONFIG.ELEVENLABS_API_KEY) console.warn("WARNING: ELEVENLABS_API_KEY is not set.");
