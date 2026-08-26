import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';
import dns from 'dns';

// Force public Google DNS resolution to resolve SRV Atlas records in Node scripts
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (dnsErr: any) {
  console.warn('[SEEDER] Failed to override DNS servers:', dnsErr.message);
}

/*
  FILE PURPOSE:
  Standalone database seeder script to populate MongoDB with a massive, localized Indian food & exercise dataset.
*/

// Zero-dependency .env.local loader
try {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const value = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
        if (key && !key.startsWith('#')) {
          process.env[key] = value;
        }
      }
    });
  }
} catch (err: any) {
  console.warn('[SEEDER] Warning loading .env.local:', err.message);
}

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('[SEEDER ERROR] MONGODB_URI is not defined in environment variables.');
  process.exit(1);
}

const foodDataset = [
  // --- CARBS, RICE & BREADS ---
  { foodName: "Roti (Plain / Chapati)", servingSize: "1 piece (30g)", calories: 75, protein: 2.5, fat: 0.4, carbs: 15, fiber: 2.2 },
  { foodName: "Roti with Ghee", servingSize: "1 piece (35g)", calories: 100, protein: 2.5, fat: 3.2, carbs: 15, fiber: 2.2 },
  { foodName: "Tandoori Roti (Plain)", servingSize: "1 piece (45g)", calories: 110, protein: 3.5, fat: 0.5, carbs: 22, fiber: 2.8 },
  { foodName: "Tandoori Roti with Butter", servingSize: "1 piece (50g)", calories: 140, protein: 3.5, fat: 4.5, carbs: 22, fiber: 2.8 },
  { foodName: "Plain Naan", servingSize: "1 piece (75g)", calories: 260, protein: 7.8, fat: 5.0, carbs: 42, fiber: 1.8 },
  { foodName: "Butter Naan", servingSize: "1 piece (80g)", calories: 310, protein: 8.5, fat: 9.0, carbs: 48, fiber: 2.0 },
  { foodName: "Garlic Naan", servingSize: "1 piece (85g)", calories: 330, protein: 8.8, fat: 10.0, carbs: 50, fiber: 2.2 },
  { foodName: "Missi Roti", servingSize: "1 piece (50g)", calories: 150, protein: 5.5, fat: 3.5, carbs: 22, fiber: 3.0 },
  { foodName: "Rumali Roti", servingSize: "1 piece (50g)", calories: 130, protein: 3.8, fat: 2.0, carbs: 24, fiber: 1.2 },
  { foodName: "Bajra Roti", servingSize: "1 piece (60g)", calories: 160, protein: 4.8, fat: 2.5, carbs: 30, fiber: 4.0 },
  { foodName: "Makki di Roti", servingSize: "1 piece (60g)", calories: 180, protein: 4.0, fat: 4.5, carbs: 28, fiber: 3.5 },
  { foodName: "Laccha Paratha", servingSize: "1 piece (80g)", calories: 280, protein: 5.0, fat: 12.0, carbs: 38, fiber: 2.2 },
  { foodName: "Plain Paratha", servingSize: "1 piece (60g)", calories: 190, protein: 3.8, fat: 7.0, carbs: 28, fiber: 2.5 },
  { foodName: "Aloo Paratha", servingSize: "1 piece (100g)", calories: 290, protein: 5.5, fat: 11.0, carbs: 42, fiber: 3.5 },
  { foodName: "Paneer Paratha", servingSize: "1 piece (110g)", calories: 340, protein: 12.0, fat: 14.0, carbs: 40, fiber: 3.2 },
  { foodName: "Gobi Paratha", servingSize: "1 piece (100g)", calories: 240, protein: 4.8, fat: 8.5, carbs: 36, fiber: 3.8 },
  { foodName: "Onion / Pyaz Paratha", servingSize: "1 piece (100g)", calories: 250, protein: 5.0, fat: 9.0, carbs: 38, fiber: 3.5 },
  { foodName: "Methi Paratha", servingSize: "1 piece (80g)", calories: 210, protein: 4.8, fat: 8.0, carbs: 30, fiber: 3.0 },
  { foodName: "Puri", servingSize: "1 piece (25g)", calories: 100, protein: 1.8, fat: 6.0, carbs: 10, fiber: 0.8 },
  { foodName: "Bhatura", servingSize: "1 piece (60g)", calories: 220, protein: 4.5, fat: 12.0, carbs: 24, fiber: 1.0 },
  { foodName: "Steamed White Rice", servingSize: "1 bowl (150g)", calories: 205, protein: 4.2, fat: 0.4, carbs: 45, fiber: 0.6 },
  { foodName: "Brown Rice", servingSize: "1 bowl (150g)", calories: 180, protein: 4.5, fat: 1.2, carbs: 38, fiber: 3.0 },
  { foodName: "Jeera Rice", servingSize: "1 bowl (150g)", calories: 240, protein: 4.5, fat: 4.5, carbs: 46, fiber: 1.0 },
  { foodName: "Vegetable Pulao", servingSize: "1 bowl (200g)", calories: 270, protein: 5.2, fat: 6.0, carbs: 48, fiber: 2.5 },
  { foodName: "Veg Biryani", servingSize: "1 plate (300g)", calories: 410, protein: 10.0, fat: 12.0, carbs: 65, fiber: 4.5 },
  { foodName: "Chicken Biryani", servingSize: "1 plate (350g)", calories: 520, protein: 28, fat: 18, carbs: 62, fiber: 3.0 },
  { foodName: "Mutton Biryani", servingSize: "1 plate (350g)", calories: 590, protein: 29, fat: 24, carbs: 64, fiber: 3.0 },
  { foodName: "Egg Biryani", servingSize: "1 plate (300g)", calories: 460, protein: 18.0, fat: 15.0, carbs: 60, fiber: 3.2 },
  { foodName: "Khichdi (Moong Dal & Rice)", servingSize: "1 bowl (200g)", calories: 215, protein: 7.0, fat: 4.5, carbs: 36, fiber: 4.2 },
  { foodName: "Curd Rice", servingSize: "1 bowl (200g)", calories: 230, protein: 6.5, fat: 5.0, carbs: 40, fiber: 1.5 },
  { foodName: "Oatmeal in Water", servingSize: "1 bowl (150g)", calories: 110, protein: 4.0, fat: 2.0, carbs: 20, fiber: 3.5 },
  { foodName: "Dalia (Broken Wheat Khichdi)", servingSize: "1 bowl (200g)", calories: 180, protein: 6.0, fat: 3.0, carbs: 32, fiber: 5.5 },

  // --- DALS, CURRIES & VEGETABLE GRAVIES ---
  { foodName: "Dal Tadka / Yellow Dal", servingSize: "1 bowl (150g)", calories: 150, protein: 8.0, fat: 5.0, carbs: 20, fiber: 5.0 },
  { foodName: "Dal Makhani", servingSize: "1 bowl (150g)", calories: 260, protein: 9.0, fat: 14.0, carbs: 24, fiber: 6.0 },
  { foodName: "Chole Masala / Chickpeas", servingSize: "1 bowl (150g)", calories: 210, protein: 8.5, fat: 7.0, carbs: 28, fiber: 7.2 },
  { foodName: "Rajma Masala / Kidney Beans", servingSize: "1 bowl (150g)", calories: 180, protein: 9.0, fat: 4.5, carbs: 26, fiber: 7.0 },
  { foodName: "Chana Masala", servingSize: "1 bowl (150g)", calories: 190, protein: 9.0, fat: 5.0, carbs: 27, fiber: 7.5 },
  { foodName: "Kadhi Pakora", servingSize: "1 bowl (200g)", calories: 230, protein: 7.5, fat: 12.0, carbs: 22, fiber: 2.5 },
  { foodName: "Paneer Butter Masala", servingSize: "1 bowl (200g)", calories: 340, protein: 12.0, fat: 28.0, carbs: 10, fiber: 1.5 },
  { foodName: "Kadai Paneer", servingSize: "1 bowl (200g)", calories: 290, protein: 14.0, fat: 22.0, carbs: 9, fiber: 2.0 },
  { foodName: "Shahi Paneer", servingSize: "1 bowl (200g)", calories: 360, protein: 11.5, fat: 30.0, carbs: 11, fiber: 1.2 },
  { foodName: "Palak Paneer", servingSize: "1 bowl (200g)", calories: 250, protein: 13.0, fat: 18.0, carbs: 9, fiber: 3.8 },
  { foodName: "Paneer Bhurji", servingSize: "1 bowl (150g)", calories: 270, protein: 16.5, fat: 20.0, carbs: 6, fiber: 1.0 },
  { foodName: "Matar Paneer", servingSize: "1 bowl (200g)", calories: 280, protein: 13.5, fat: 19.0, carbs: 12, fiber: 3.0 },
  { foodName: "Malai Kofta", servingSize: "1 bowl (200g)", calories: 420, protein: 8.5, fat: 34.0, carbs: 18, fiber: 2.0 },
  { foodName: "Aloo Gobi Dry", servingSize: "1 bowl (150g)", calories: 130, protein: 3.0, fat: 6.0, carbs: 16, fiber: 3.2 },
  { foodName: "Aloo Matar", servingSize: "1 bowl (150g)", calories: 145, protein: 3.5, fat: 5.5, carbs: 20, fiber: 3.6 },
  { foodName: "Bhindi Masala Dry", servingSize: "1 bowl (150g)", calories: 115, protein: 2.5, fat: 5.0, carbs: 15, fiber: 4.0 },
  { foodName: "Baingan Bharta", servingSize: "1 bowl (150g)", calories: 125, protein: 2.2, fat: 6.5, carbs: 14, fiber: 4.5 },
  { foodName: "Mix Vegetable Curry", servingSize: "1 bowl (150g)", calories: 140, protein: 3.0, fat: 7.0, carbs: 16, fiber: 4.0 },
  { foodName: "Lauki ki Sabji", servingSize: "1 bowl (150g)", calories: 75, protein: 1.5, fat: 3.5, carbs: 9, fiber: 2.8 },
  { foodName: "Tori ki Sabji", servingSize: "1 bowl (150g)", calories: 70, protein: 1.2, fat: 3.0, carbs: 8, fiber: 2.5 },
  { foodName: "Mushroom Masala", servingSize: "1 bowl (150g)", calories: 130, protein: 4.5, fat: 8.0, carbs: 11, fiber: 3.0 },
  { foodName: "Soya Chaap Curry", servingSize: "1 bowl (200g)", calories: 280, protein: 18.0, fat: 16.0, carbs: 15, fiber: 4.0 },
  { foodName: "Soya Chunks Curry", servingSize: "1 bowl (150g)", calories: 170, protein: 20.0, fat: 4.5, carbs: 12, fiber: 4.0 },

  // --- NON-VEG CURRIES & GRILLS ---
  { foodName: "Chicken Curry (Home style)", servingSize: "1 bowl (200g)", calories: 280, protein: 26.0, fat: 15.0, carbs: 8, fiber: 1.0 },
  { foodName: "Butter Chicken", servingSize: "1 bowl (200g)", calories: 390, protein: 24.0, fat: 28.0, carbs: 10, fiber: 1.0 },
  { foodName: "Chicken Tikka Masala", servingSize: "1 bowl (200g)", calories: 320, protein: 24.0, fat: 18.0, carbs: 10, fiber: 1.0 },
  { foodName: "Tandoori Chicken", servingSize: "1 piece (150g)", calories: 230, protein: 30.0, fat: 10.0, carbs: 4, fiber: 0.5 },
  { foodName: "Chicken Tikka (Dry)", servingSize: "6 pieces (150g)", calories: 210, protein: 28.0, fat: 8.5, carbs: 5, fiber: 0.8 },
  { foodName: "Chicken Malai Tikka", servingSize: "6 pieces (150g)", calories: 290, protein: 26.0, fat: 18.0, carbs: 6, fiber: 0.5 },
  { foodName: "Mutton Seekh Kebab", servingSize: "2 skewers (100g)", calories: 240, protein: 18.0, fat: 17.0, carbs: 3, fiber: 0.2 },
  { foodName: "Mutton Curry", servingSize: "1 bowl (200g)", calories: 360, protein: 28.0, fat: 24.0, carbs: 8, fiber: 0.8 },
  { foodName: "Fish Curry", servingSize: "1 bowl (180g)", calories: 230, protein: 20.0, fat: 13.0, carbs: 7, fiber: 0.5 },
  { foodName: "Fish Tikka", servingSize: "6 pieces (120g)", calories: 180, protein: 22.0, fat: 9.0, carbs: 3, fiber: 0.2 },

  // --- KEBABS & VEG STARTERS ---
  { foodName: "Veg Seekh Kebab", servingSize: "2 skewers (100g)", calories: 155, protein: 6.5, fat: 8.0, carbs: 14, fiber: 3.5 },
  { foodName: "Hara Bhara Kebab", servingSize: "4 pieces (100g)", calories: 180, protein: 5.5, fat: 10.0, carbs: 18, fiber: 4.0 },
  { foodName: "Soya Malai Chaap (Dry)", servingSize: "1 plate (150g)", calories: 320, protein: 16.0, fat: 22.0, carbs: 13, fiber: 3.0 },

  // --- STREET FOODS, SNACKS & FAST FOOD ---
  { foodName: "Samosa", servingSize: "1 piece (80g)", calories: 252, protein: 4.0, fat: 14.0, carbs: 26, fiber: 1.5 },
  { foodName: "Aloo Tikki", servingSize: "1 piece (80g)", calories: 180, protein: 3.0, fat: 9.0, carbs: 22, fiber: 2.0 },
  { foodName: "Paneer Bread Pakora", servingSize: "1 piece (120g)", calories: 310, protein: 9.5, fat: 19.0, carbs: 25, fiber: 1.8 },
  { foodName: "Veg Momos", servingSize: "5 pieces", calories: 175, protein: 4.5, fat: 2.5, carbs: 33, fiber: 2.0 },
  { foodName: "Chicken Momos", servingSize: "5 pieces", calories: 240, protein: 14.0, fat: 6.0, carbs: 32, fiber: 1.5 },
  { foodName: "Pav Bhaji", servingSize: "1 plate (2 pavs)", calories: 510, protein: 10.0, fat: 18.0, carbs: 76, fiber: 5.0 },
  { foodName: "Vada Pav", servingSize: "1 piece (90g)", calories: 295, protein: 5.8, fat: 13.0, carbs: 38, fiber: 2.2 },
  { foodName: "Pani Puri / Golgappa", servingSize: "6 pieces", calories: 150, protein: 2.5, fat: 5.0, carbs: 24, fiber: 1.8 },
  { foodName: "Bhel Puri", servingSize: "1 plate (150g)", calories: 210, protein: 4.0, fat: 6.0, carbs: 35, fiber: 3.0 },
  { foodName: "Dahi Puri", servingSize: "6 pieces", calories: 290, protein: 6.0, fat: 12.0, carbs: 40, fiber: 2.5 },
  { foodName: "Vegetable Chowmein", servingSize: "1 bowl (200g)", calories: 360, protein: 6.0, fat: 12.0, carbs: 58, fiber: 3.5 },
  { foodName: "Chicken Chowmein", servingSize: "1 bowl (200g)", calories: 430, protein: 22.0, fat: 14.0, carbs: 54, fiber: 3.5 },
  { foodName: "Hakka Noodles", servingSize: "1 bowl (200g)", calories: 340, protein: 5.5, fat: 10.0, carbs: 56, fiber: 3.0 },
  { foodName: "Veg Manchurian Dry", servingSize: "1 plate (150g)", calories: 220, protein: 4.0, fat: 12.0, carbs: 24, fiber: 2.0 },
  { foodName: "Chili Paneer Dry", servingSize: "1 plate (150g)", calories: 310, protein: 12.5, fat: 22.0, carbs: 15, fiber: 1.2 },

  // --- SOUTH INDIAN BREAKFASTS ---
  { foodName: "Idli", servingSize: "2 pieces", calories: 120, protein: 3.0, fat: 0.4, carbs: 26, fiber: 2.0 },
  { foodName: "Plain Dosa", servingSize: "1 piece", calories: 160, protein: 3.2, fat: 3.5, carbs: 29, fiber: 1.5 },
  { foodName: "Masala Dosa", servingSize: "1 piece", calories: 350, protein: 6.0, fat: 12.0, carbs: 54, fiber: 3.0 },
  { foodName: "Onion Uttapam", servingSize: "1 piece (120g)", calories: 240, protein: 4.8, fat: 5.0, carbs: 44, fiber: 3.2 },
  { foodName: "Medu Vada", servingSize: "2 pieces (80g)", calories: 210, protein: 5.5, fat: 12.0, carbs: 20, fiber: 3.0 },
  { foodName: "Poha", servingSize: "1 plate (150g)", calories: 220, protein: 3.5, fat: 6.0, carbs: 38, fiber: 2.0 },
  { foodName: "Upma", servingSize: "1 plate (150g)", calories: 185, protein: 4.0, fat: 5.5, carbs: 30, fiber: 2.5 },
  { foodName: "Dhokla", servingSize: "2 pieces (80g)", calories: 140, protein: 4.8, fat: 4.0, carbs: 21, fiber: 1.8 },
  { foodName: "Khandvi", servingSize: "4 pieces (80g)", calories: 120, protein: 3.5, fat: 5.0, carbs: 15, fiber: 1.5 },
  { foodName: "Sabudana Khichdi", servingSize: "1 plate (150g)", calories: 310, protein: 3.0, fat: 11.0, carbs: 50, fiber: 2.0 },

  // --- HEALTH & FITNESS STAPLES ---
  { foodName: "Boiled Whole Egg", servingSize: "1 piece (50g)", calories: 78, protein: 6.3, fat: 5.3, carbs: 0.6, fiber: 0 },
  { foodName: "Boiled Egg White", servingSize: "1 piece (33g)", calories: 17, protein: 3.6, fat: 0.1, carbs: 0.2, fiber: 0 },
  { foodName: "Egg Bhurji", servingSize: "2 eggs plate", calories: 190, protein: 14.0, fat: 13.0, carbs: 3, fiber: 0.5 },
  { foodName: "Omelette (Plain, 2 eggs)", servingSize: "1 plate", calories: 185, protein: 13.0, fat: 14.0, carbs: 1.5, fiber: 0.2 },
  { foodName: "Grilled Chicken Breast", servingSize: "150g", calories: 240, protein: 46.0, fat: 4.5, carbs: 0, fiber: 0 },
  { foodName: "Whey Protein", servingSize: "1 scoop (30g)", calories: 120, protein: 24.0, fat: 1.5, carbs: 3, fiber: 0 },
  { foodName: "Almonds", servingSize: "10 pieces (10g)", calories: 60, protein: 2.2, fat: 5.0, carbs: 2, fiber: 1.2 },
  { foodName: "Walnuts", servingSize: "5 whole (15g)", calories: 98, protein: 2.2, fat: 9.8, carbs: 2, fiber: 1.0 },
  { foodName: "Raw Paneer", servingSize: "100g", calories: 265, protein: 18.3, fat: 20.8, carbs: 1.2, fiber: 0 },
  { foodName: "Tofu", servingSize: "100g", calories: 140, protein: 14.5, fat: 8.0, carbs: 2.5, fiber: 1.5 },
  { foodName: "Double Toned Milk", servingSize: "1 glass (200ml)", calories: 94, protein: 6.4, fat: 3.0, carbs: 9.6, fiber: 0 },
  { foodName: "Full Cream Milk", servingSize: "1 glass (200ml)", calories: 150, protein: 7.0, fat: 8.0, carbs: 11, fiber: 0 },

  // --- FRUITS & DESSERTS ---
  { foodName: "Apple", servingSize: "1 medium (150g)", calories: 80, protein: 0.5, fat: 0.3, carbs: 20, fiber: 4.0 },
  { foodName: "Banana", servingSize: "1 medium (100g)", calories: 90, protein: 1.2, fat: 0.3, carbs: 23, fiber: 2.6 },
  { foodName: "Orange", servingSize: "1 medium (130g)", calories: 62, protein: 1.2, fat: 0.2, carbs: 15, fiber: 3.0 },
  { foodName: "Papaya", servingSize: "1 cup (140g)", calories: 55, protein: 0.8, fat: 0.2, carbs: 14, fiber: 2.5 },
  { foodName: "Gulab Jamun", servingSize: "1 piece (50g)", calories: 175, protein: 2.5, fat: 7.0, carbs: 26, fiber: 0.2 },
  { foodName: "Rasgulla", servingSize: "1 piece (50g)", calories: 125, protein: 2.8, fat: 2.0, carbs: 24, fiber: 0.1 },
  { foodName: "Jalebi", servingSize: "1 piece (30g)", calories: 150, protein: 1.2, fat: 5.5, carbs: 24, fiber: 0.1 },
  { foodName: "Gajar Halwa", servingSize: "1 bowl (100g)", calories: 280, protein: 4.5, fat: 12.0, carbs: 38, fiber: 1.5 },
  { foodName: "Rice Kheer", servingSize: "1 bowl (150ml)", calories: 230, protein: 5.0, fat: 6.5, carbs: 38, fiber: 0.3 },
  { foodName: "Masala Chai", servingSize: "1 cup (150ml)", calories: 75, protein: 2.0, fat: 2.5, carbs: 11, fiber: 0 }
];

const exerciseDataset = [
  { exerciseName: "Running (Moderate Pace)", category: "cardio", caloriesPerMin: 10 },
  { exerciseName: "Walking (Brisk)", category: "cardio", caloriesPerMin: 4.5 },
  { exerciseName: "Cycling (Leisure)", category: "cardio", caloriesPerMin: 6.0 },
  { exerciseName: "Swimming", category: "cardio", caloriesPerMin: 8.5 },
  { exerciseName: "Push Ups", category: "strength", caloriesPerMin: 7.0 },
  { exerciseName: "Bodyweight Squats", category: "strength", caloriesPerMin: 6.0 },
  { exerciseName: "Plank Hold", category: "strength", caloriesPerMin: 4.0 },
  { exerciseName: "Bench Press", category: "strength", caloriesPerMin: 6.5 },
  { exerciseName: "Bicep Curls", category: "strength", caloriesPerMin: 4.5 },
  { exerciseName: "Deadlift", category: "strength", caloriesPerMin: 8.0 },
  { exerciseName: "Hatha Yoga", category: "yoga", caloriesPerMin: 3.0 },
  { exerciseName: "Surya Namaskar", category: "yoga", caloriesPerMin: 7.0 },
  { exerciseName: "Stretching Routine", category: "stretching", caloriesPerMin: 2.5 }
];

async function runSeeder() {
  console.log('[SEEDER] Connecting to MongoDB Atlas...');
  const client = new MongoClient(MONGODB_URI as string);

  try {
    await client.connect();
    console.log('[SEEDER] Connected successfully.');
    const db = client.db('healthsync');

    // Seed Food References
    console.log('[SEEDER] Seeding local food items...');
    const foodCol = db.collection('foods');
    await foodCol.deleteMany({});
    await foodCol.insertMany(foodDataset);
    await foodCol.createIndex({ foodName: 'text' });

    // Seed Exercise References
    console.log('[SEEDER] Seeding local exercise catalog...');
    const exerciseCol = db.collection('exercises');
    await exerciseCol.deleteMany({});
    await exerciseCol.insertMany(exerciseDataset);
    await exerciseCol.createIndex({ exerciseName: 'text' });

    console.log(`[SEEDER SUCCESS] Seeding completed. Registered ${foodDataset.length} foods and ${exerciseDataset.length} exercises.`);
  } catch (err: any) {
    console.error('[SEEDER FAILED] Error seeding datasets:', err.message);
  } finally {
    await client.close();
  }
}

runSeeder();
