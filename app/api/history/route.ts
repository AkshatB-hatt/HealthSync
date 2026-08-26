import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { cookies } from 'next/headers';

/*
  FILE PURPOSE:
  Route Handler for retrieving user logs timeline history (GET /api/history).

  WHY IT EXISTS:
  Aggregates user database records for nutrition logs, exercise logs, and wellness logs,
  returning a consolidated list sorted by date.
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

    // Fetch lists
    const nutrition = await db.collection('nutritionLogs')
      .find({ userId: payload.userId })
      .sort({ logDate: -1 })
      .limit(20)
      .toArray();

    const exercises = await db.collection('exerciseLogs')
      .find({ userId: payload.userId })
      .sort({ logDate: -1 })
      .limit(20)
      .toArray();

    const wellness = await db.collection('wellnessLogs')
      .find({ userId: payload.userId })
      .sort({ logDate: -1 })
      .limit(20)
      .toArray();

    // Map into shared format
    const timeline: any[] = [];

    nutrition.forEach(n => {
      timeline.push({
        id: n._id.toString(),
        type: 'nutrition',
        title: `Ate ${n.foodName}`,
        detail: `${n.calories} kcal • P: ${n.protein}g | C: ${n.carbs}g | F: ${n.fat}g`,
        date: n.logDate
      });
    });

    exercises.forEach(e => {
      timeline.push({
        id: e._id.toString(),
        type: 'exercise',
        title: `Logged Workout: ${e.exerciseName}`,
        detail: `${e.durationMinutes} mins • ${e.caloriesBurned} kcal burned`,
        date: e.logDate
      });
    });

    wellness.forEach(w => {
      if (w.waterMl > 0) {
        timeline.push({
          id: `${w._id.toString()}-water`,
          type: 'wellness',
          title: `Drank Water`,
          detail: `${w.waterMl} ml`,
          date: w.logDate
        });
      }
      if (w.sleepHours > 0) {
        timeline.push({
          id: `${w._id.toString()}-sleep`,
          type: 'wellness',
          title: `Logged Sleep`,
          detail: `${w.sleepHours} hours (Quality: ${w.sleepQuality}/5)`,
          date: w.logDate
        });
      }
    });

    // Sort by date descending
    timeline.sort((a, b) => b.date.localeCompare(a.date));

    return NextResponse.json(timeline);
  } catch (err: any) {
    console.error('[GET HISTORY ERROR]:', err);
    return NextResponse.json({ message: 'Internal server error', error: err.message }, { status: 500 });
  }
}
