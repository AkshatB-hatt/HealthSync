import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { generateContent } from '@/lib/gemini';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for looking up workouts in the local exercise index (GET /api/exercise/search?query=xxx).

  WHY IT EXISTS:
  Queries local database. If not found, calls Gemini to calculate calories burned per minute,
  stores it in MongoDB, and returns the result.
*/

export async function GET(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token || !verifyToken(token)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query') || '';

    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('exercises');

    // 1. Try querying local database exercises
    const queryObj = query 
      ? { exerciseName: { $regex: query, $options: 'i' } }
      : {};

    let matches = await collection.find(queryObj).toArray();

    // 2. If query was entered and no matches exist, run AI fallback
    if (query && matches.length === 0) {
      const prompt = `As a clinical exercise physiologist, provide the average calorie burn profile for: "${query}".
Output a valid, raw JSON array of exactly 1 object containing these fields:
[
  {
    "exerciseName": "Standardized Name of Exercise (e.g. Incline Bench Press)",
    "category": "cardio" | "strength" | "yoga" | "stretching",
    "caloriesPerMin": 7.5
  }
]
Do not output any markdown formatting, backticks, or prose. Just the raw JSON.`;

      try {
        const aiResponseText = await generateContent(prompt);
        const cleanJson = aiResponseText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const generatedExercises = JSON.parse(cleanJson);

        if (Array.isArray(generatedExercises) && generatedExercises.length > 0) {
          await collection.insertMany(generatedExercises);
          matches = generatedExercises;
        }
      } catch (aiErr) {
        console.error('[AI EXERCISE GENERATION ERROR]:', aiErr);
      }
    }

    return NextResponse.json(matches);
  } catch (err: any) {
    console.error('[EXERCISE SEARCH API ERROR]:', err);
    return NextResponse.json(
      { message: 'Failed to search exercise items', error: err.message },
      { status: 500 }
    );
  }
}
