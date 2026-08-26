import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/*
  FILE PURPOSE:
  Route Handler for user profile, unit settings, and account deletion (GET/POST/DELETE /api/settings).

  WHY IT EXISTS:
  Manages regional preference toggle records, biometrics setup, and secure account deletion.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

// GET: Fetch current user profile metrics and preferences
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

    const user = await db.collection('users').findOne(
      { _id: new ObjectId(payload.userId) },
      { projection: { password: 0 } }
    );

    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (err: any) {
    console.error('[GET SETTINGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// POST: Update user profile metrics and settings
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
    const { age, weight, height, preferredRegion, weightUnit, fitnessGoal, gender, injuries } = body;

    const client = await clientPromise;
    const db = client.db('healthsync');

    const user = await db.collection('users').findOne({ _id: new ObjectId(payload.userId) });
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    // Safely construct profile object (handles user.profile = null case seamlessly)
    const existingProfile = user.profile || {};
    const updatedProfile = {
      ...existingProfile,
      ...(age !== undefined && age !== null && age !== '' ? { age: Number(age) } : {}),
      ...(weight !== undefined && weight !== null && weight !== '' ? { weight: Number(weight) } : {}),
      ...(height !== undefined && height !== null && height !== '' ? { height: Number(height) } : {}),
      ...(gender !== undefined ? { gender } : {}),
      ...(injuries !== undefined ? { injuries } : {}),
      ...(fitnessGoal !== undefined ? { fitnessGoal } : {}),
    };

    const updateDoc: any = {
      profile: updatedProfile,
      updatedAt: new Date()
    };

    if (preferredRegion !== undefined) updateDoc.preferredRegion = preferredRegion;
    if (weightUnit !== undefined) updateDoc.weightUnit = weightUnit;

    await db.collection('users').updateOne(
      { _id: new ObjectId(payload.userId) },
      { $set: updateDoc }
    );

    return NextResponse.json({
      message: 'Profile settings updated successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[POST SETTINGS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}

// DELETE: Securely delete the user account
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

    const client = await clientPromise;
    const db = client.db('healthsync');

    // 1. Delete user record
    await db.collection('users').deleteOne({ _id: new ObjectId(payload.userId) });

    // 2. Clear related user data logs (optional, but clean)
    await db.collection('nutritionLogs').deleteMany({ userId: payload.userId });
    await db.collection('wellnessLogs').deleteMany({ userId: payload.userId });
    await db.collection('exerciseLogs').deleteMany({ userId: payload.userId });
    await db.collection('userMedications').deleteMany({ userId: payload.userId });

    // 3. Clear auth cookie
    cookieStore.delete('auth_token');

    return NextResponse.json({
      message: 'Account deleted successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[DELETE ACCOUNT ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
