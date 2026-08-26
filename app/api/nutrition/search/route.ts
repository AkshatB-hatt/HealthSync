import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { generateContent } from '@/lib/gemini';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for looking up foods in the local catalog (GET /api/nutrition/search?query=xxx).

  WHY IT EXISTS:
  Queries local database first. If not found, calls Gemini to compute calorie and macronutrient profiles,
  stores the newly discovered food in the database collection, and returns the details.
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

    if (!query) {
      return NextResponse.json([]);
    }

    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('foods');

    // 1. Try querying the local collection using regex
    let matches = await collection.find({
      foodName: { $regex: query, $options: 'i' }
    }).toArray();

    // 2. If no matches exist, trigger Gemini to generate the macros, and seed it!
    if (matches.length === 0) {
      const prompt = `As a clinical nutrition database generator, provide the nutritional profile for: "${query}".
Output a valid, raw JSON array of exactly 1 object containing these fields:
[
  {
    "foodName": "Standardized Name of Food (e.g. Veg Seekh Kebab)",
    "servingSize": "Typical serving (e.g. 2 skewers or 1 piece (100g))",
    "calories": 180,
    "protein": 6.5,
    "fat": 8.0,
    "carbs": 18.0,
    "fiber": 3.0
  }
]
Do not output any markdown formatting, backticks, or prose. Just the raw JSON.`;

      try {
        const aiResponseText = await generateContent(prompt);
        const cleanJson = aiResponseText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const generatedFoods = JSON.parse(cleanJson);

        if (Array.isArray(generatedFoods) && generatedFoods.length > 0) {
          // Save to local collection so it is available next time
          await collection.insertMany(generatedFoods);
          matches = generatedFoods;
        }
      } catch (aiErr) {
        console.error('[AI NUTRITION GENERATION ERROR]:', aiErr);
      }
    }

    return NextResponse.json(matches);
  } catch (err: any) {
    console.error('[NUTRITION SEARCH API ERROR]:', err);
    return NextResponse.json(
      { message: 'Failed to search nutrition items', error: err.message },
      { status: 500 }
    );
  }
}
