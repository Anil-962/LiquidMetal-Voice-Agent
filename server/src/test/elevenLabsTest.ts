
import { elevenLabsClient } from '../utils/elevenLabsClient';
import { Buffer } from 'node:buffer';
import fs from 'fs';
import path from 'path';

// Run with: ts-node src/test/elevenLabsTest.ts

async function runTests() {
  console.log("=== ElevenLabs Integration Test ===");

  const TEST_TEXT = "This is a test of the LiquidMetal Raindrop audio system.";
  
  // 1. Test TTS Streaming
  console.log("\n1. Testing TTS Stream...");
  try {
    const start = Date.now();
    const { stream, characterCount, fromCache } = await elevenLabsClient.textToSpeechStream(TEST_TEXT);
    
    console.log(`   Started stream. Chars: ${characterCount}, Cache: ${fromCache}`);
    
    let totalBytes = 0;
    const chunks: Buffer[] = [];
    
    for await (const chunk of stream) {
      totalBytes += chunk.length;
      chunks.push(Buffer.from(chunk));
      // process.stdout.write('.'); // Removed to avoid type error
    }
    console.log(`\n   Stream complete. Size: ${totalBytes} bytes. Time: ${Date.now() - start}ms`);

    // Verify Output is valid MP3 (basic header check)
    const fullAudio = Buffer.concat(chunks);
    if (fullAudio.length > 0 && fullAudio.toString('hex', 0, 2) === 'fff3') { 
        // Note: MP3 sync word is typically 0xFFF3 or 0xFFFB
        console.log("   Valid MP3 header detected.");
    }

  } catch (e) {
    console.error("   TTS Test Failed:", e);
  }

  // 2. Test Caching
  console.log("\n2. Testing Cache Logic...");
  try {
    const start = Date.now();
    const { fromCache } = await elevenLabsClient.textToSpeechStream(TEST_TEXT);
    console.log(`   Cache Hit: ${fromCache} (Expected: true)`);
    console.log(`   Time: ${Date.now() - start}ms (Should be < 10ms)`);
  } catch (e) {
    console.error("   Cache Test Failed:", e);
  }

  // 3. Test STT
  // Only run if a dummy file exists or we create one
  console.log("\n3. Testing STT (Mocking File)...");
  try {
    // In a real test, load a small WAV file
    // const mockAudio = fs.readFileSync(path.join(__dirname, 'test_audio.wav'));
    // const text = await elevenLabsClient.speechToText(mockAudio);
    console.log("   [Skipped] Requires actual .wav file for valid API response.");
  } catch (e) {
    console.error("   STT Test Failed:", e);
  }
}

runTests();
