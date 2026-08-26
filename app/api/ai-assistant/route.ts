import { NextRequest, NextResponse } from 'next/server';
import { generateContent } from '@/lib/gemini';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for the HealthSync AI Chatbot (POST /api/ai-assistant).

  WHY IT EXISTS:
  Manages conversation history and executes safety triage checks before calling Gemini AI.
  If life-safety emergency signals (e.g. chest pain, stroke, major trauma) are detected,
  it immediately intercepts the request and issues emergency warnings.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

const EMERGENCY_KEYWORDS = [
  'chest pain', 'heart attack', 'cardiac arrest', 'angina',
  'breathing difficulty', 'shortness of breath', 'difficulty breathing', 'choking',
  'heavy bleeding', 'hemorrhage', 'severe bleeding', 'uncontrolled bleeding',
  'stroke', 'numbness on one side', 'slurred speech', 'facial drooping',
  'unconscious', 'passed out', 'fainted', 'loss of consciousness',
  'poisoning', 'swallowed poison', 'chemical exposure',
  'suicide', 'kill myself', 'end my life', 'harm myself'
];

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token || !verifyToken(token)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { messages } = await req.json();
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ message: 'Conversation history is required' }, { status: 400 });
    }

    // 1. Extract the user's latest query
    const latestMessage = messages[messages.length - 1];
    const userQuery = (latestMessage.content || '').toLowerCase();

    // 2. Perform Emergency Triage keyword safety validation
    const hasEmergency = EMERGENCY_KEYWORDS.some(keyword => userQuery.includes(keyword));

    if (hasEmergency) {
      return NextResponse.json({
        emergency: true,
        content: `🚨 **CRITICAL LIFE-SAFETY ALERT** 🚨\n\nYour message indicates symptoms that could be a life-threatening medical emergency. \n\n**Please take immediate action:**\n* **In India:** Call **112** (All-in-one Emergency) or **102** (Ambulance) immediately.\n* **In the US:** Call **911** immediately.\n* If possible, have someone drive you to the nearest hospital emergency room (ER).\n\n*HealthSync AI cannot diagnose or treat emergencies. Please do not wait for a response.*`
      });
    }

    // 3. Construct the clinical context prompt
    const systemInstruction = `You are the HealthSync clinical-grade AI Assistant. 
Your goal is to provide concise, scientifically accurate, and educational health advice.
Rules:
- Never prescribe specific dosages of prescription drugs.
- Recommend visiting a doctor or health provider for clinical diagnoses.
- Use bullet points, bold text, and clean formatting for readability.
- Maintain a professional, empathetic, and encouraging tone.

Conversation history so far:
${messages.map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')}

Assistant:`;

    const aiResponse = await generateContent(systemInstruction);

    return NextResponse.json({
      emergency: false,
      content: aiResponse
    });
  } catch (err: any) {
    console.error('[AI ASSISTANT ERROR]:', err);
    return NextResponse.json(
      { message: 'Error communicating with AI engine', error: err.message },
      { status: 500 }
    );
  }
}
