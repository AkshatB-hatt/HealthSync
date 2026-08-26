import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

/*
  FILE PURPOSE:
  Route Handler to configure user biometric profile parameters (POST /api/auth/profile-setup).

  WHY IT EXISTS:
  Takes onboarding questionnaire fields, verifies the active user session cookie,
  and updates the user document profile structure in MongoDB.

  NEXT.JS ROLE:
  This is a Route Handler (server API). Decodes user details from cookies.

  DATA FLOW:
  POST Request Body { age, gender, height, weight, activityLevel, fitnessGoal, injuries }
             ↓
  Read 'auth_token' cookie -> verifyToken() -> Get userId
             ↓
  Update user document in MongoDB collection 'users'
             ↓
  JSON Response { success: true }
*/

export async function POST(req: NextRequest) {
  try {
    // 1. Retrieve and verify the session cookie
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json(
        { message: 'Authentication required. Please sign in.' },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { message: 'Session expired or invalid. Please sign in again.' },
        { status: 401 }
      );
    }

    // 2. Parse request body biometrics
    const body = await req.json();
    const {
      age,
      gender,
      height,
      weight,
      activityLevel,
      fitnessGoal,
      injuries
    } = body;

    // Validate required fields
    if (!age || !gender || !height || !weight || !activityLevel || !fitnessGoal) {
      return NextResponse.json(
        { message: 'Please complete all required fields.' },
        { status: 400 }
      );
    }

    // 3. Connect to database
    const client = await clientPromise;
    const db = client.db('healthsync');
    const usersCollection = db.collection('users');

    // 4. Update the user document's profile object
    const updateResult = await usersCollection.updateOne(
      { _id: new ObjectId(payload.userId) },
      {
        $set: {
          profile: {
            age: Number(age),
            gender,
            height: Number(height),
            weight: Number(weight),
            activityLevel,
            fitnessGoal,
            dietaryPreference: 'none', // Default placeholder
            injuries: injuries || '',
            allergies: '',
            medicalConditions: ''
          },
          updatedAt: new Date()
        }
      }
    );

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'User account not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Profile setup completed successfully',
      success: true
    });
  } catch (err: any) {
    console.error('[PROFILE SETUP API ERROR]:', err);
    return NextResponse.json(
      { 
        message: 'An error occurred while saving your profile.', 
        error: err.message, 
        stack: err.stack 
      },
      { status: 500 }
    );
  }
}
