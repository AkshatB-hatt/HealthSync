import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

/*
  FILE PURPOSE:
  Route Handler for user medication schedules (GET/POST/DELETE /api/medications).

  WHY IT EXISTS:
  Manages the user's custom daily dosing reminder alerts. Stores reminders in MongoDB
  and matches them against the verified user session token.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

// GET: List all active medication reminders for the logged-in user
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

    const client = await clientPromise;
    const db = client.db('healthsync');
    
    const userMeds = await db.collection('userMedications')
      .find({ userId: payload.userId })
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json(userMeds);
  } catch (err: any) {
    console.error('[GET USER MEDS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// POST: Add a new medication and dosing reminders to the schedule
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
    const { brandName, genericName, activeIngredient, reminders } = body;

    if (!brandName || !genericName || !reminders || !Array.isArray(reminders)) {
      return NextResponse.json({ message: 'Invalid request parameters' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const newMedication = {
      userId: payload.userId,
      brandName,
      genericName,
      activeIngredient: activeIngredient || '',
      reminders: reminders.map(rem => ({
        dosage: rem.dosage || '1 tab',
        frequency: rem.frequency || 'Daily',
        times: Array.isArray(rem.times) ? rem.times : ['08:00'],
        isActive: rem.isActive !== undefined ? rem.isActive : true
      })),
      createdAt: new Date()
    };

    const result = await db.collection('userMedications').insertOne(newMedication);

    return NextResponse.json({
      message: 'Medication added successfully',
      success: true,
      id: result.insertedId
    }, { status: 201 });
  } catch (err: any) {
    console.error('[POST USER MEDS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// DELETE: Remove a medication schedule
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
      return NextResponse.json({ message: 'Medication ID is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('healthsync');

    const result = await db.collection('userMedications').deleteOne({
      _id: new ObjectId(id),
      userId: payload.userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ message: 'Medication schedule not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Medication schedule deleted successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[DELETE USER MEDS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
