import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/*
  FILE PURPOSE:
  Route Handler for fitness goal target calculators (GET /api/goals).

  WHY IT EXISTS:
  Calculates target calories intake/burn dynamically depending on user preferences,
  comparing them to today's active food & exercise logs, and outputs compliance percentages.

  NEXT.JS ROLE:
  This is a Route Handler.
*/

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

    // 1. Fetch user to read fitnessGoal and biometrics
    const user = await db.collection('users').findOne({ _id: new ObjectId(payload.userId) });
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const goal = user.profile?.fitnessGoal || 'maintain';
    
    // Set targets based on goal
    let targetIntake = 2000;
    let targetProtein = 120;
    let targetCarbs = 250;
    let targetFat = 70;
    let targetBurn = 250;

    if (goal === 'lose_weight') {
      targetIntake = 1700;
      targetProtein = 130;
      targetCarbs = 180;
      targetFat = 55;
      targetBurn = 400;
    } else if (goal === 'gain_weight') {
      targetIntake = 2600;
      targetProtein = 140;
      targetCarbs = 340;
      targetFat = 80;
      targetBurn = 200;
    } else if (goal === 'build_muscle') {
      targetIntake = 2800;
      targetProtein = 160;
      targetCarbs = 320;
      targetFat = 90;
      targetBurn = 300;
    }

    // 2. Fetch logs for today (Kolkata time zone)
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const nutritionLogs = await db.collection('nutritionLogs').find({
      userId: payload.userId,
      logDate: todayStr
    }).toArray();

    const exerciseLogs = await db.collection('exerciseLogs').find({
      userId: payload.userId,
      logDate: todayStr
    }).toArray();

    const actualIntake = nutritionLogs.reduce((sum, item) => sum + (item.calories || 0), 0);
    const actualProtein = nutritionLogs.reduce((sum, item) => sum + (item.protein || 0), 0);
    const actualCarbs = nutritionLogs.reduce((sum, item) => sum + (item.carbs || 0), 0);
    const actualFat = nutritionLogs.reduce((sum, item) => sum + (item.fat || 0), 0);
    const actualBurn = exerciseLogs.reduce((sum, item) => sum + (item.caloriesBurned || 0), 0);

    // 3. Compile past 3 days compliance history
    const pastDays: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      pastDays.push(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
    }

    const history = [];
    for (const dStr of pastDays) {
      const dayMeals = await db.collection('nutritionLogs').find({ userId: payload.userId, logDate: dStr }).toArray();
      const dayWorkouts = await db.collection('exerciseLogs').find({ userId: payload.userId, logDate: dStr }).toArray();

      const intakeTotal = dayMeals.reduce((sum, item) => sum + (item.calories || 0), 0);
      const burnTotal = dayWorkouts.reduce((sum, item) => sum + (item.caloriesBurned || 0), 0);

      history.push({
        date: dStr,
        intake: intakeTotal,
        burn: burnTotal,
        intakeTarget: targetIntake,
        burnTarget: targetBurn
      });
    }

    return NextResponse.json({
      goal,
      targets: {
        intake: targetIntake,
        protein: targetProtein,
        carbs: targetCarbs,
        fat: targetFat,
        burn: targetBurn
      },
      today: {
        intake: actualIntake,
        protein: actualProtein,
        carbs: actualCarbs,
        fat: actualFat,
        burn: actualBurn
      },
      history
    });
  } catch (err: any) {
    console.error('[GET GOALS ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
