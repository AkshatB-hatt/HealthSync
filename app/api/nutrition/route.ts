import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

/*
  FILE PURPOSE:
  Route Handler for user daily nutrition logs (GET/POST/DELETE /api/nutrition).

  WHY IT EXISTS:
  Manages daily meals logs (calories, protein, fats, carbs, fiber) mapped to individual users.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

// GET: Retrieve meals logged for a given date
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

    const logs = await db.collection('nutritionLogs')
      .find({ userId: payload.userId, logDate: date })
      .toArray();

    return NextResponse.json(logs);
  } catch (err: any) {
    console.error('[GET NUTRITION LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// POST: Log a new meal item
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
    const { foodName, calories, protein, fat, carbs, fiber, servingSize, mealType, logDate } = body;

    if (!foodName || !calories || !mealType || !logDate) {
      return NextResponse.json({ message: 'Invalid request parameters' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const newLog = {
      userId: payload.userId,
      foodName,
      calories: Number(calories),
      protein: Number(protein || 0),
      fat: Number(fat || 0),
      carbs: Number(carbs || 0),
      fiber: Number(fiber || 0),
      servingSize: servingSize || '1 portion',
      mealType,
      logDate,
      createdAt: new Date()
    };

    const result = await db.collection('nutritionLogs').insertOne(newLog);

    return NextResponse.json({
      message: 'Meal logged successfully',
      success: true,
      id: result.insertedId
    }, { status: 201 });
  } catch (err: any) {
    console.error('[POST NUTRITION LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// DELETE: Remove a logged meal item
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

    const result = await db.collection('nutritionLogs').deleteOne({
      _id: new ObjectId(id),
      userId: payload.userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ message: 'Meal log not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Meal log removed successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[DELETE NUTRITION LOGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
