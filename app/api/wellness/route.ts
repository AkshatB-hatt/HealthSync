import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for logging daily wellness telemetry (GET/POST /api/wellness).

  WHY IT EXISTS:
  Coordinates saving and retrieving user physical tracking data (sleep duration, sleep quality,
  hydration amounts, and body weight) on a daily basis.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

// GET: Retrieve wellness logs for a specific date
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

    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date');

    if (!date) {
      return NextResponse.json({ message: 'Date parameter (YYYY-MM-DD) is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const log = await db.collection('wellnessLogs').findOne({
      userId: payload.userId,
      logDate: date
    });

    return NextResponse.json(log || { logDate: date, waterMl: 0, sleepHours: 0, sleepQuality: 0 });
  } catch (err: any) {
    console.error('[GET WELLNESS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// POST: Add or update daily telemetry metrics
export async function POST(req: NextRequest) {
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

    const body = await req.json();
    const { logDate, waterMl, sleepHours, sleepQuality, weightKg } = body;

    if (!logDate) {
      return NextResponse.json({ message: 'logDate is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');
    const collection = db.collection('wellnessLogs');

    // Build update parameters dynamically based on fields provided
    const updateFields: any = {};
    if (waterMl !== undefined) updateFields.waterMl = Number(waterMl);
    if (sleepHours !== undefined) updateFields.sleepHours = Number(sleepHours);
    if (sleepQuality !== undefined) updateFields.sleepQuality = Number(sleepQuality);
    if (weightKg !== undefined) updateFields.weightKg = Number(weightKg);

    const result = await collection.findOneAndUpdate(
      { userId: payload.userId, logDate },
      { 
        $set: { 
          ...updateFields,
          updatedAt: new Date()
        } 
      },
      { upsert: true, returnDocument: 'after' }
    );

    return NextResponse.json({
      message: 'Wellness metrics updated successfully',
      success: true,
      data: result
    });
  } catch (err: any) {
    console.error('[POST WELLNESS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
