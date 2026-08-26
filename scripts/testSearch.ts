import clientPromise from '../lib/mongodb';
import { generateContent } from '../lib/gemini';

/*
  FILE PURPOSE:
  Simulates search API route handler logic to verify MongoDB insertion caching behavior.
*/

async function testSearchLogic() {
  const query = 'Thyronom';
  const region = 'IN';

  console.log(`[DEBUG] Simulating search for: "${query}" (Region: ${region})`);
  try {
    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('medicines');

    console.log('[DEBUG] Checking if already in DB...');
    const localMatches = await collection.find({
      region,
      $or: [
        { brandName: { $regex: query, $options: 'i' } },
        { genericName: { $regex: query, $options: 'i' } }
      ]
    }).toArray();

    if (localMatches.length > 0) {
      console.log('[DEBUG] Match found in local DB:', localMatches.map(m => m.brandName));
      return;
    }

    console.log('[DEBUG] Not found in DB. Falling back to Gemini...');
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
    console.log('[DEBUG] Gemini response:', cleanJson);

    const parsedMeds = JSON.parse(cleanJson);
    if (Array.isArray(parsedMeds) && parsedMeds.length > 0) {
      const docsToCache = parsedMeds.map(med => ({
        ...med,
        region,
        source: 'Gemini Search Fallback',
        lastVerifiedAt: new Date()
      }));

      console.log('[DEBUG] Caching Gemini results in DB...');
      const insertRes = await collection.insertMany(docsToCache);
      console.log('[DEBUG SUCCESS] Inserted count:', insertRes.insertedCount);
    } else {
      console.log('[DEBUG] No array records received.');
    }
  } catch (err: any) {
    console.error('[DEBUG FAILED] Error in search test:', err.stack || err.message);
  } finally {
    process.exit(0);
  }
}

testSearchLogic();
