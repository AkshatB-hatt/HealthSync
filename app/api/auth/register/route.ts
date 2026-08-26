import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { hashPassword, signToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for user registration (POST /api/auth/register) with detailed debug responses.
*/

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { message: 'Email and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { message: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db('healthsync');
    const usersCollection = db.collection('users');

    const existingUser = await usersCollection.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { message: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    const result = await usersCollection.insertOne({
      email: email.toLowerCase(),
      passwordHash,
      preferredRegion: 'IN',
      profile: null,
      createdAt: now,
      updatedAt: now
    });

    const userId = result.insertedId.toString();
    const token = signToken({ userId, email: email.toLowerCase() });

    const cookieStore = await cookies();
    cookieStore.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    return NextResponse.json(
      { message: 'User registered successfully', success: true },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[REGISTRATION API ERROR]:', err);
    // Return detailed error specs for debugging remote Node environments
    return NextResponse.json(
      { 
        message: 'An error occurred during registration.', 
        error: err.message, 
        stack: err.stack 
      },
      { status: 500 }
    );
  }
}
