import { vultrClient } from '../utils/vultrClient';
import dotenv from 'dotenv';

// Load env vars
dotenv.config();

async function runTest() {
  console.log("=== Vultr SmartInference Test ===");

  const mockHistory = [
    { role: 'user' as const, content: 'Hi, I am looking for a new laptop.' },
    { role: 'agent' as const, content: 'Hello! I can certainly help with that. What will you use it for mostly?' }
  ];

  const transcript = "I mainly do video editing and some 3D rendering.";

  console.log("Sending Transcript:", transcript);
  
  try {
    const response = await vultrClient.runInference(transcript, mockHistory);
    
    console.log("\n=== Response ===");
    console.log(JSON.stringify(response, null, 2));
    
    if (response.intent === 'parsing_error') {
      console.error("Test Failed: JSON parsing error");
    } else {
      console.log("Test Passed: Structured JSON received");
    }

  } catch (error) {
    console.error("Test Failed with Error:", error);
  }
}

runTest();