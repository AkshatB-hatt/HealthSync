import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { generateContent } from '@/lib/gemini';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for searching medicines (GET /api/medications/search?query=xxx&region=IN|US).

  WHY IT EXISTS:
  Coordinates region-aware searches. Queries local database references first, and triggers
  Gemini prompts to fetch clinical specifications (uses, warnings, side effects) if local entries are missing.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

const LOCAL_US_FALLBACK = [
  {
    brandName: "Tylenol",
    genericName: "Acetaminophen 500mg",
    activeIngredient: "Acetaminophen",
    uses: "Temporarily relieves minor aches and pains due to headache, muscular aches, backache, minor arthritis, or common colds; reduces fever.",
    sideEffects: "Minimal side effects when taken as directed. Severe liver injury can occur if overdosed.",
    warnings: "Do not exceed 4000mg of Acetaminophen in 24 hours. Avoid combining with alcohol.",
    precautions: "Ask a doctor before use if you have liver or kidney impairments.",
    storageInfo: "Store at 20-25°C (68-77°F). Protect from moisture."
  },
  {
    brandName: "Advil",
    genericName: "Ibuprofen 200mg",
    activeIngredient: "Ibuprofen",
    uses: "NSAID used for temporary relief of headaches, toothaches, joint inflammation, muscular cramps, and fever reduction.",
    sideEffects: "Heartburn, stomach discomfort, nausea, or potential gastric bleeding on empty stomach.",
    warnings: "May cause severe stomach bleeding. NSAIDs increase the risk of heart attack or stroke.",
    precautions: "Always take with food. Consult doctor if you have asthma or cardiac history.",
    storageInfo: "Store below 25°C."
  }
];

export async function GET(req: NextRequest) {
  try {
    // 1. Authorize session
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token || !verifyToken(token)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query');
    const region = searchParams.get('region') || 'IN';

    if (!query) {
      return NextResponse.json({ message: 'Query parameter is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('medicines');

    // 2. Query local database references first
    // Uses text index or simple case-insensitive regex search
    const localMatches = await collection.find({
      region,
      $or: [
        { brandName: { $regex: query, $options: 'i' } },
        { genericName: { $regex: query, $options: 'i' } },
        { activeIngredient: { $regex: query, $options: 'i' } }
      ]
    }).toArray();

    if (localMatches.length > 0) {
      return NextResponse.json(localMatches);
    }

    // 3. Fallback to Gemini dynamic generation if not found in database catalog
    try {
      const prompt = `Search details for the medicine (region: ${region}, query name: "${query}").
Return a JSON array of up to 3 matching medicines, each matching this exact structure:
[
  {
    "brandName": "Brand Name",
    "genericName": "Generic Name (Active Ingredients)",
    "activeIngredient": "Primary Active Ingredient",
    "uses": "Clear clinical indications and usages of the medicine.",
    "sideEffects": "Common and serious adverse symptoms or side effects.",
    "warnings": "Contraindications and warning notices.",
    "precautions": "Safety precautions (e.g. pregnancy, kidney/liver issues).",
    "storageInfo": "Storage instructions."
  }
]
Respond with ONLY the valid raw JSON array (do not wrap in markdown, backticks, or write explanations).`;

      const responseText = await generateContent(prompt);
      const cleanJson = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsedMeds = JSON.parse(cleanJson);
      
      if (Array.isArray(parsedMeds) && parsedMeds.length > 0) {
        // Cache Gemini results in database for future search hits
        const docsToCache = parsedMeds.map(med => ({
          ...med,
          region,
          source: 'Gemini Search Fallback',
          lastVerifiedAt: new Date()
        }));
        await collection.insertMany(docsToCache);
        return NextResponse.json(parsedMeds);
      }
    } catch (geminiErr: any) {
      console.warn('[MEDICATION SEARCH GEMINI FALLBACK FAILED]:', geminiErr.message);
    }

    // 4. Final safety local mock fallback
    const mockMatches = LOCAL_US_FALLBACK.filter(med =>
      med.brandName.toLowerCase().includes(query.toLowerCase()) ||
      med.genericName.toLowerCase().includes(query.toLowerCase())
    );

    return NextResponse.json(mockMatches);
  } catch (err: any) {
    console.error('[MEDICINE SEARCH API ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
