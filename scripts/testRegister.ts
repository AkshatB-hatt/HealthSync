import clientPromise from '../lib/mongodb';
import { hashPassword, signToken } from '../lib/auth';

/*
  FILE PURPOSE:
  Isolates and tests registration backend logic to debug the 500 error.
*/

async function testRegister() {
  console.log('[DEBUG] Testing password hashing...');
  try {
    const password = 'testpassword123';
    const hash = await hashPassword(password);
    console.log('[DEBUG] Hash generated successfully:', hash);

    console.log('[DEBUG] Testing DB insert...');
    const client = await clientPromise;
    const db = client.db();
    const usersCollection = db.collection('users');

    const testEmail = `test-${Date.now()}@healthsync.com`;
    const result = await usersCollection.insertOne({
      email: testEmail,
      passwordHash: hash,
      preferredRegion: 'IN',
      profile: null,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    console.log('[DEBUG SUCCESS] Insert succeeded. Document ID:', result.insertedId);

    // Clean up test document
    await usersCollection.deleteOne({ _id: result.insertedId });
    console.log('[DEBUG] Test document cleaned up.');
  } catch (err: any) {
    console.error('[DEBUG FAILED] Error in register logic:', err.stack || err.message);
  } finally {
    process.exit(0);
  }
}

testRegister();
