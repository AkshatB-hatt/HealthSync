import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Standalone script support: Load .env.local if running outside Next.js lifecycle (e.g. CLI testing)
if (!process.env.GEMINI_API_KEY) {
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
    console.warn('[GEMINI] Warning loading .env.local manually:', err.message);
  }
}

/*
  FILE PURPOSE:
  Centralized helper module to communicate with Google's Gemini API.

  WHY IT EXISTS:
  Abstracts prompt delivery and response parsing for AI-powered searches,
  injury safety validations, and metrics analyses.

  NEXT.JS ROLE:
  Runs server-side to hide your GEMINI_API_KEY credentials.

  DATA FLOW:
  Backend API Router -> requestPrompt -> generateText() -> Clean JSON response payload.
*/

const apiKey = process.env.GEMINI_API_KEY;

let genAI: GoogleGenerativeAI | null = null;

if (apiKey) {
  genAI = new GoogleGenerativeAI(apiKey);
}

/**
  Submits a structured prompt to the Gemini-3.6-flash model and retrieves the text response.
  @param prompt The text prompt instruction to submit.
  @returns A promise resolving to the clean text response.
*/
export async function generateContent(prompt: string): Promise<string> {
  if (!genAI) {
    throw new Error('Gemini API is unconfigured. Please define GEMINI_API_KEY in .env.local');
  }

  try {
    // Access the standard production gemini-3.6-flash model recommended in the 2026 API tier
    const model = genAI.getGenerativeModel({ model: 'gemini-3.6-flash' });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    if (!text) {
      throw new Error('Empty response received from Gemini API');
    }
    return text;
  } catch (err: any) {
    console.error('[GEMINI HELPER ERROR]:', err.message);
    throw err;
  }
}
