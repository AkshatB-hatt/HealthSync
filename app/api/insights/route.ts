import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { generateContent } from '@/lib/gemini';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for generating AI health insights (GET /api/insights).

  WHY IT EXISTS:
  Aggregates today's wellness indices, logged meal macros, and active prescription lists,
  submitting them to Gemini to extract customized clinical summaries and warnings.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

export async function GET(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ message: 'Session expired' }, { status: 401 });
    }

    const todayDateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const client = await clientPromise;
    const db = client.db('healthsync');

    // 1. Fetch Today's Wellness Log
    const wellnessLog = await db.collection('wellnessLogs').findOne({
      userId: payload.userId,
      logDate: todayDateStr
    });

    // 2. Fetch Today's Nutrition Logs
    const nutritionLogs = await db.collection('nutritionLogs').find({
      userId: payload.userId,
      logDate: todayDateStr
    }).toArray();

    // 3. Fetch Active Medications
    const activeMeds = await db.collection('userMedications').find({
      userId: payload.userId
    }).toArray();

    // 4. Calculate Aggregate Metrics
    const waterMl = wellnessLog?.waterMl || 0;
    const sleepHours = wellnessLog?.sleepHours || 0;
    const sleepQuality = wellnessLog?.sleepQuality || 0;
    const weightKg = wellnessLog?.weightKg || 0;

    const totalCalories = nutritionLogs.reduce((sum, m) => sum + m.calories, 0);
    const totalProtein = nutritionLogs.reduce((sum, m) => sum + m.protein, 0);
    const totalCarbs = nutritionLogs.reduce((sum, m) => sum + m.carbs, 0);
    const totalFat = nutritionLogs.reduce((sum, m) => sum + m.fat, 0);

    const medNames = activeMeds.map(m => `${m.brandName} (${m.genericName})`).join(', ');

    // 5. Query Gemini to build customized insight reports
    const prompt = `As a clinical health advisor, analyze these stats logged for a user today:
- Date: ${todayDateStr}
- Hydration: ${waterMl} ml (Target: 2500 ml)
- Sleep: ${sleepHours} hours (Quality rating: ${sleepQuality}/5)
- Weight: ${weightKg > 0 ? `${weightKg} kg` : 'Not logged today'}
- Nutrition: ${totalCalories} kcal, Protein: ${totalProtein}g, Carbs: ${totalCarbs}g, Fat: ${totalFat}g
- Active Medications: [${medNames || 'None scheduled'}]

Evaluate these numbers. Recommend 3-4 highly specific, actionable clinical insights. 
For example, if hydration is below 1500ml, emphasize the physiological strain and outline exact water intake targets. If protein is low, suggest specific protein inclusions. If there are active medications, provide general guidance about scheduling consistency.

Format your output in a valid, raw JSON object matching this structure (do not wrap in markdown or backticks):
{
  "summary": "High level summary of today's health compliance.",
  "insights": [
    {
      "category": "Nutrition" | "Sleep" | "Hydration" | "Medications",
      "status": "warning" | "optimal" | "info",
      "text": "Specific clinical insight text."
    }
  ]
}`;

    const insightResponseText = await generateContent(prompt);
    const cleanJson = insightResponseText.replace(/```json/gi, '').replace(/```/g, '').trim();
    const insightsPayload = JSON.parse(cleanJson);

    return NextResponse.json({
      ...insightsPayload,
      metrics: {
        waterMl,
        sleepHours,
        totalCalories,
        totalProtein
      }
    });
  } catch (err: any) {
    console.error('[GET INSIGHTS API ERROR]:', err);
    return NextResponse.json(
      { message: 'Failed to compile AI insights', error: err.message },
      { status: 500 }
    );
  }
}
