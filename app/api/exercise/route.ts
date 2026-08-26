import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

/*
  FILE PURPOSE:
  Route Handler for user daily exercise logs (GET/POST/DELETE /api/exercise).

  WHY IT EXISTS:
  Manages daily user workout routines, logging durations and computed calorie burns.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

// GET: Retrieve logged workouts for a specific date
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

    const logs = await db.collection('exerciseLogs')
      .find({ userId: payload.userId, logDate: date })
      .toArray();

    return NextResponse.json(logs);
  } catch (err: any) {
    console.error('[GET EXERCISE LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// POST: Log a new exercise routine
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
    const { exerciseName, durationMinutes, caloriesBurned, category, logDate } = body;

    if (!exerciseName || !durationMinutes || !caloriesBurned || !logDate) {
      return NextResponse.json({ message: 'Invalid request parameters' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const newLog = {
      userId: payload.userId,
      exerciseName,
      durationMinutes: Number(durationMinutes),
      caloriesBurned: Number(caloriesBurned),
      category: category || 'cardio',
      logDate,
      createdAt: new Date()
    };

    const result = await db.collection('exerciseLogs').insertOne(newLog);

    return NextResponse.json({
      message: 'Exercise logged successfully',
      success: true,
      id: result.insertedId
    }, { status: 201 });
  } catch (err: any) {
    console.error('[POST EXERCISE LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// DELETE: Remove a logged exercise routine
export async function DELETE(req: NextRequest) {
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
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ message: 'Log ID is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const result = await db.collection('exerciseLogs').deleteOne({
      _id: new ObjectId(id),
      userId: payload.userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ message: 'Exercise log not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Exercise log removed successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[DELETE EXERCISE LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
