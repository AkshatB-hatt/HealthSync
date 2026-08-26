import clientPromise from '../lib/mongodb';

/*
  FILE PURPOSE:
  Queries the live medicines collection to count documents and verify cached entries.
*/

async function checkMedicines() {
  console.log('[DEBUG] Querying medicines collection...');
  try {
    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('medicines');

    // 1. Get total count
    const totalCount = await collection.countDocuments({});
    console.log('[DEBUG] Total documents in "medicines" collection:', totalCount);

    // 2. Query for cached items (where source is Gemini Search Fallback)
    const cachedItems = await collection.find({ source: 'Gemini Search Fallback' }).toArray();
    console.log('[DEBUG] Total dynamic cached medicines:', cachedItems.length);
    if (cachedItems.length > 0) {
      console.log('[DEBUG] Cached names list:', cachedItems.map(m => m.brandName));
    }

    // 3. Print 3 random items from the database
    const sample = await collection.find({}).limit(3).toArray();
    console.log('[DEBUG] Sample documents in DB:', JSON.stringify(sample, null, 2));

  } catch (err: any) {
    console.error('[DEBUG FAILED] Error querying collection:', err.message);
  } finally {
    process.exit(0);
  }
}

checkMedicines();
