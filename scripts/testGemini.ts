import { generateContent } from '../lib/gemini';

/*
  FILE PURPOSE:
  Verifies that your GEMINI_API_KEY can communicate with Google AI Studio and fetch responses.
*/

// Zero-dependency .env.local loader
import fs from 'fs';
import path from 'path';
try {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const value = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
        if (key && !key.startsWith('#')) {
          process.env[key] = value;
        }
      }
    });
  }
} catch (err: any) {
  console.warn('Warning loading .env.local:', err.message);
}

async function testGemini() {
  console.log('[DEBUG] Testing Gemini API integration...');
  try {
    const response = await generateContent('Say hello back if you can hear me!');
    console.log('[DEBUG SUCCESS] Gemini responded:', response);
  } catch (err: any) {
    console.error('[DEBUG FAILED] Gemini API call threw an error:', err.stack || err.message);
  } finally {
    process.exit(0);
  }
}

testGemini();
