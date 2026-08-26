import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { comparePasswords, signToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for user credentials verification (POST /api/auth/login) with detailed debug responses.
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

    const client = await clientPromise;
    const db = client.db('healthsync');
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ email: email.toLowerCase() });
    if (!user) {
      return NextResponse.json(
        { message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const isMatch = await comparePasswords(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const userId = user._id.toString();
    const token = signToken({ userId, email: user.email });

    const cookieStore = await cookies();
    cookieStore.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    const hasProfile = user.profile !== null && user.profile !== undefined;

    return NextResponse.json({
      message: 'Login successful',
      success: true,
      user: {
        id: userId,
        email: user.email,
        hasProfile
      }
    });
  } catch (err: any) {
    console.error('[LOGIN API ERROR]:', err);
    return NextResponse.json(
      { 
        message: 'An error occurred during sign in.', 
        error: err.message, 
        stack: err.stack 
      },
      { status: 500 }
    );
  }
}
