import clientPromise from '../lib/mongodb';

/*
  FILE PURPOSE:
  Database connection test verification script.

  WHY IT EXISTS:
  Allows verification that the credentials inside `.env.local` can connect
  and query your MongoDB database before building API route flows.

  DATA FLOW:
  lib/mongodb (reads .env.local) -> Resolves connection promise -> db.admin().ping() -> Logs status.
*/

async function testConnection() {
  console.log('[TEST] Attempting to connect to MongoDB...');
  try {
    const client = await clientPromise;
    const db = client.db('healthsync');
    
    console.log('[TEST] Connected. Pinging admin system...');
    const result = await db.admin().ping();
    console.log('[TEST] Admin Ping response:', result);
    
    console.log('[TEST SUCCESS] Connection pool established. HealthSync can successfully communicate with your MongoDB cluster!');
  } catch (err: any) {
    console.error('[TEST FAILED] MongoDB connection error:', err.message);
  } finally {
    process.exit(0);
  }
}

testConnection();
