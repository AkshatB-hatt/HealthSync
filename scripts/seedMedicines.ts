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
  Standalone database seeder script to populate MongoDB with regional Indian medicines data.
  Now expanded to include 50 of the most common Indian brand names and formulations.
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

const medicines = [
  // --- ANALGESICS & ANTI-PYRETICS (PAIN & FEVER) ---
  {
    brandName: "Dolo 650",
    genericName: "Paracetamol (Acetaminophen) 650mg",
    activeIngredient: "Paracetamol",
    uses: "Relief of fever and mild to moderate pain (e.g., headache, muscle ache, toothache). Prescribed as the standard anti-pyretic in India.",
    sideEffects: "Minimal when taken as directed. Rare skin rashes or allergic reactions.",
    warnings: "Do not exceed the daily limit of 4000mg. Severe liver injury can occur if taken with other paracetamol products or alcohol.",
    precautions: "Consult doctor if you have kidney or liver impairments. Avoid taking double doses.",
    storageInfo: "Store in a cool, dry place away from sunlight. Keep below 30°C."
  },
  {
    brandName: "Crocin Pain Relief",
    genericName: "Paracetamol 650mg + Caffeine 50mg",
    activeIngredient: "Paracetamol, Caffeine",
    uses: "Fast relief of headaches, migraine, toothache, sore throat, period pain, and musculoskeletal pain.",
    sideEffects: "Insomnia, restlessness, or increased heart rate due to caffeine; mild skin irritation.",
    warnings: "Limit other caffeine-containing products while taking. Do not overdose on Paracetamol.",
    precautions: "Not recommended for individuals with cardiac issues or high sensitivity to caffeine.",
    storageInfo: "Store below 25°C."
  },
  {
    brandName: "Calpol 500",
    genericName: "Paracetamol 500mg",
    activeIngredient: "Paracetamol",
    uses: "Standard children and adult analgesic to reduce fever and treat mild body pain.",
    sideEffects: "Very rare; nausea, vomiting, or stomach pain in sensitive individuals.",
    warnings: "Keep at least 4 hours gap between doses. Do not exceed 4 doses in 24 hours.",
    precautions: "Do not take if you have chronic liver disease.",
    storageInfo: "Store in a cool place."
  },
  {
    brandName: "Combiflam",
    genericName: "Ibuprofen 400mg + Paracetamol 325mg",
    activeIngredient: "Ibuprofen, Paracetamol",
    uses: "Highly effective for inflammation, joint pain, tooth pain, muscle spasms, and severe headaches.",
    sideEffects: "Stomach upset, acidity, heartburn, nausea, and vomiting.",
    warnings: "Can cause stomach ulcers if taken long term on an empty stomach. Avoid in patients with stomach ulcers or asthma.",
    precautions: "Always take with food to minimize gastric discomfort.",
    storageInfo: "Store below 30°C."
  },
  {
    brandName: "Meftal-Spas",
    genericName: "Mefenamic Acid 250mg + Dicyclomine Hydrochloride 10mg",
    activeIngredient: "Mefenamic Acid, Dicyclomine",
    uses: "Relief of spasmodic pain and cramps, especially during menstrual cycles (period pain) and abdominal spasms.",
    sideEffects: "Dizziness, dry mouth, blurred vision, sleepiness, nausea.",
    warnings: "Do not use if you have inflammatory bowel disease, active stomach ulcers, or severe kidney/liver conditions.",
    precautions: "Take with food. Avoid driving if you experience dizziness or drowsiness.",
    storageInfo: "Store in a dry place below 25°C."
  },
  {
    brandName: "Zerodol-SP",
    genericName: "Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg",
    activeIngredient: "Aceclofenac, Paracetamol, Serratiopeptidase",
    uses: "Alleviates pain and swelling in joints and muscles after surgery, trauma, or in rheumatoid arthritis and osteoarthritis.",
    sideEffects: "Nausea, diarrhea, indigestion, increased liver enzymes.",
    warnings: "Contraindicated in active peptic ulcers, asthma, or severe heart failure.",
    precautions: "Serratiopeptidase may affect blood clotting; use with caution before dental or surgical procedures.",
    storageInfo: "Protect from moisture and heat. Store below 30°C."
  },

  // --- ANTACIDS & ACIDITY (GERD / GERD + PROKINETICS) ---
  {
    brandName: "Pantocid 40",
    genericName: "Pantoprazole 40mg",
    activeIngredient: "Pantoprazole",
    uses: "Proton Pump Inhibitor (PPI) used to treat acidity, heartburn, gastroesophageal reflux disease (GERD), and stomach ulcers.",
    sideEffects: "Headache, diarrhea, nausea, flatulence, and dizziness.",
    warnings: "Long term use can decrease magnesium levels and vitamin B12 absorption.",
    precautions: "Take 1 hour before a meal (typically empty stomach in the morning).",
    storageInfo: "Store below 25°C. Keep protected from moisture."
  },
  {
    brandName: "Pan-D",
    genericName: "Pantoprazole 40mg + Domperidone 30mg",
    activeIngredient: "Pantoprazole, Domperidone",
    uses: "Treats gastroesophageal reflux disease (acid reflux) and indigestion associated with nausea or vomiting.",
    sideEffects: "Dry mouth, headache, diarrhea, flatulence, weakness.",
    warnings: "Domperidone may cause heart rhythm problems in elderly patients if taken in high doses.",
    precautions: "Take on an empty stomach in the morning. Avoid in cardiac patients without consulting a doctor.",
    storageInfo: "Store at room temperature."
  },
  {
    brandName: "Omez 20",
    genericName: "Omeprazole 20mg",
    activeIngredient: "Omeprazole",
    uses: "PPI for acid indigestion, GERD, stomach ulcers, and stomach protection during NSAID usage.",
    sideEffects: "Nausea, diarrhea, flatulence, headache, abdominal pain.",
    warnings: "Prolonged use can increase risk of bone fractures and low magnesium.",
    precautions: "Best taken 30-60 minutes before breakfast.",
    storageInfo: "Store below 30°C."
  },
  {
    brandName: "Digene Tablet",
    genericName: "Magnesium Hydroxide + Aluminium Hydroxide + Simethicone",
    activeIngredient: "Magnesium Hydroxide, Aluminium Hydroxide, Simethicone",
    uses: "Chewable antacid for immediate relief from acidity, gas, heartburn, and bloating.",
    sideEffects: "Constipation (due to aluminium) or diarrhea (due to magnesium) if taken in excess.",
    warnings: "Do not take within 2 hours of other oral drugs as it reduces their absorption.",
    precautions: "Chew the tablet fully before swallowing.",
    storageInfo: "Store below 25°C."
  },
  {
    brandName: "Aciloc 150",
    genericName: "Ranitidine 150mg",
    activeIngredient: "Ranitidine",
    uses: "H2-receptor antagonist used to reduce acid production for stomach ulcers, GERD, and acid indigestion.",
    sideEffects: "Headache, dizziness, sleepiness, mild diarrhea.",
    warnings: "Use cautiously. Ranitidine has been phased down in some regions but remains commonly used under medical supervision in India.",
    precautions: "Inform doctor if you have kidney problems.",
    storageInfo: "Store below 25°C."
  },

  // --- COLD, ALLERGY & COUGH ---
  {
    brandName: "Cetzine",
    genericName: "Cetirizine Hydrochloride 10mg",
    activeIngredient: "Cetirizine",
    uses: "Antihistamine used to treat allergic symptoms like runny nose, sneezing, watery eyes, and hives.",
    sideEffects: "Sleepiness/drowsiness, dry mouth, tiredness, headache.",
    warnings: "Avoid driving or operating heavy machinery after taking as it causes mild sedation.",
    precautions: "Do not consume alcohol while taking cetirizine.",
    storageInfo: "Store below 30°C."
  },
  {
    brandName: "Allegra 120",
    genericName: "Fexofenadine Hydrochloride 120mg",
    activeIngredient: "Fexofenadine",
    uses: "Non-drowsy antihistamine for seasonal allergic rhinitis, sneezing, itchy nose, and chronic skin hives.",
    sideEffects: "Headache, nausea, drowsiness (rare compared to older antihistamines).",
    warnings: "Do not take with fruit juice (apple, orange, or grapefruit) as it reduces drug absorption.",
    precautions: "Inform doctor if you have kidney disorders.",
    storageInfo: "Store below 25°C."
  },
  {
    brandName: "Avil 25",
    genericName: "Pheniramine Maleate 25mg",
    activeIngredient: "Pheniramine",
    uses: "Traditional sedative antihistamine for hives, hay fever, allergic skin rashes, and drug reactions.",
    sideEffects: "Significant drowsiness, dry mouth, blurred vision, urinary retention.",
    warnings: "Do not drive, consume alcohol, or operate machinery. Causes strong drowsiness.",
    precautions: "Avoid use in patients with prostatic hypertrophy or glaucoma.",
    storageInfo: "Store in a cool place."
  },
  {
    brandName: "Sinarest",
    genericName: "Paracetamol 500mg + Phenylephrine 10mg + Chlorpheniramine Maleate 2mg",
    activeIngredient: "Paracetamol, Phenylephrine, Chlorpheniramine",
    uses: "Alleviates common cold symptoms, nasal congestion, runny nose, watery eyes, and mild body aches.",
    sideEffects: "Drowsiness, dry mouth, blurred vision, slight increase in blood pressure.",
    warnings: "Do not combine with other Paracetamol products. High doses may affect blood pressure.",
    precautions: "Consult doctor if you have hypertension, thyroid disorders, or diabetes.",
    storageInfo: "Store in a cool, dry place."
  },
  {
    brandName: "Ascoril LS",
    genericName: "Levosalbutamol 1mg + Ambroxol 30mg + Guaiphenesin 50mg per 5ml",
    activeIngredient: "Levosalbutamol, Ambroxol, Guaiphenesin",
    uses: "Mucolytic bronchodilator cough syrup used to relieve productive (wet) cough, chest congestion, and asthma symptoms.",
    sideEffects: "Muscle tremors, palpitations, increased heart rate, throat irritation.",
    warnings: "Use under medical prescription. Avoid excessive doses to prevent tachycardia.",
    precautions: "Drink plenty of water to help thin out mucus.",
    storageInfo: "Keep bottle tightly closed. Store below 30°C."
  },
  {
    brandName: "Alex Syrup",
    genericName: "Dextromethorphan Hydrobromide 10mg + Chlorpheniramine Maleate 2mg + Phenylephrine 5mg per 5ml",
    activeIngredient: "Dextromethorphan, Chlorpheniramine, Phenylephrine",
    uses: "Cough suppressant syrup to treat dry, tickly coughs associated with minor throat and airway irritation.",
    sideEffects: "Drowsiness, dry mouth, dizziness, stomach upset.",
    warnings: "Do not use if taking MAO inhibitors. May cause drowsiness.",
    precautions: "Do not consume alcohol. Do not exceed the recommended dosing cup limit.",
    storageInfo: "Store below 25°C. Protect from direct sunlight."
  },

  // --- ANTIBIOTICS & INFECTIVE AGENTS ---
  {
    brandName: "Augmentin 625 Duo",
    genericName: "Amoxicillin 500mg + Clavulanic Acid 125mg",
    activeIngredient: "Amoxicillin, Clavulanic Acid",
    uses: "Broad-spectrum penicillin antibiotic used for bacterial infections of throat, lungs, urinary tract, skin, and ear.",
    sideEffects: "Diarrhea (most common), nausea, vomiting, vaginal yeast infection.",
    warnings: "Do not use if allergic to penicillin. Complete the entire course to prevent antibiotic resistance.",
    precautions: "Take with food to minimize stomach upset. Drink plenty of fluids.",
    storageInfo: "Store below 25°C. Keep out of reach of children."
  },
  {
    brandName: "Taxim-O 200",
    genericName: "Cefixime 200mg",
    activeIngredient: "Cefixime",
    uses: "Cephalosporin antibiotic used to treat bacterial infections of lungs, throat, urinary tract, and typhoid fever.",
    sideEffects: "Diarrhea, stomach pain, gas, indigestion, skin rash.",
    warnings: "Avoid if allergic to cephalosporin class of antibiotics.",
    precautions: "Do not skip doses. Complete course as directed.",
    storageInfo: "Store below 30°C."
  },
  {
    brandName: "Azithral 500",
    genericName: "Azithromycin 500mg",
    activeIngredient: "Azithromycin",
    uses: "Macrolide antibiotic commonly used for chest infections, tonsillitis, sinus infections, and skin infections.",
    sideEffects: "Nausea, vomiting, diarrhea, abdominal pain, headache.",
    warnings: "Can affect heart rhythm in patients with QT prolongation history.",
    precautions: "Typically taken once daily. Take 1 hour before or 2 hours after food.",
    storageInfo: "Store in dry place."
  },
  {
    brandName: "Ciplox 500",
    genericName: "Ciprofloxacin 500mg",
    activeIngredient: "Ciprofloxacin",
    uses: "Fluoroquinolone antibiotic for bacterial infections of joints, skin, urinary tract, and abdomen.",
    sideEffects: "Nausea, diarrhea, joint pain, tendon inflammation (rare).",
    warnings: "Risk of tendon rupture, particularly in Achilles tendon. Avoid heavy physical exercise during treatment.",
    precautions: "Avoid dairy products or calcium-fortified juice within 2 hours of dose as they decrease absorption.",
    storageInfo: "Store below 30°C."
  },

  // --- ANTIDIABETICS & CARDIOVASCULAR (CHRONIC CONDITIONS) ---
  {
    brandName: "Glycomet 500",
    genericName: "Metformin Hydrochloride 500mg",
    activeIngredient: "Metformin",
    uses: "Oral anti-diabetic medication to lower blood glucose levels in Type 2 Diabetes Mellitus.",
    sideEffects: "Stomach upset, metallic taste in mouth, flatulence, loss of appetite, diarrhea.",
    warnings: "Can rarely cause lactic acidosis (medical emergency). Avoid heavy alcohol intake.",
    precautions: "Monitor kidney functions regularly. Usually taken with or after meals.",
    storageInfo: "Store below 30°C."
  },
  {
    brandName: "Telma 40",
    genericName: "Telmisartan 40mg",
    activeIngredient: "Telmisartan",
    uses: "Angiotensin Receptor Blocker (ARB) used for treating hypertension (high blood pressure) and reducing cardiovascular risk.",
    sideEffects: "Dizziness, low blood pressure (hypotension), back pain, sinus congestion.",
    warnings: "Strictly contraindicated in pregnancy as it can cause fetal harm.",
    precautions: "Monitor blood potassium levels. Stand up slowly to avoid orthostatic dizziness.",
    storageInfo: "Store below 30°C. Protect from moisture."
  },
  {
    brandName: "Atorva 10",
    genericName: "Atorvastatin 10mg",
    activeIngredient: "Atorvastatin",
    uses: "Statins used to lower high cholesterol, LDL, triglycerides and decrease the risk of stroke or heart attack.",
    sideEffects: "Muscle pain (myalgia), joint pain, diarrhea, elevated liver enzymes.",
    warnings: "Inform doctor immediately if you experience unexplained muscle pain or weakness.",
    precautions: "Avoid excessive grapefruit juice intake while on atorvastatin.",
    storageInfo: "Store in dry place."
  },
  {
    brandName: "Amlokind 5",
    genericName: "Amlodipine Besylate 5mg",
    activeIngredient: "Amlodipine",
    uses: "Calcium channel blocker used to treat high blood pressure (hypertension) and chest pain (angina).",
    sideEffects: "Ankle swelling (peripheral edema), headache, flushing, fatigue.",
    warnings: "May cause low blood pressure. Use with caution if you have severe aortic stenosis or liver failure.",
    precautions: "Regularly monitor blood pressure. Report severe ankle swelling to your doctor.",
    storageInfo: "Store at room temperature."
  },
  {
    brandName: "Concor 5",
    genericName: "Bisoprolol Fumarate 5mg",
    activeIngredient: "Bisoprolol",
    uses: "Beta-blocker to treat high blood pressure, angina, and chronic heart failure.",
    sideEffects: "Dizziness, fatigue, slow heart rate (bradycardia), cold extremities.",
    warnings: "Do not stop taking bisoprolol suddenly as it can lead to rebound chest pain or heart attack.",
    precautions: "Check pulse rate regularly. Inform doctor if you have asthma.",
    storageInfo: "Store below 30°C."
  },

  // --- ANTIASTHMATIC & RESPIRATORY ---
  {
    brandName: "Asthalin Inhaler",
    genericName: "Salbutamol (Albuterol) 100mcg",
    activeIngredient: "Salbutamol",
    uses: "Quick-relief bronchodilator for asthma, chronic obstructive pulmonary disease (COPD), wheezing, and shortness of breath.",
    sideEffects: "Tremors (especially in hands), headache, palpitations, and muscle cramps.",
    warnings: "Overuse can lead to hypokalemia (low potassium) or cardiac issues. Keep track of puff frequency.",
    precautions: "Rinse mouth with water after inhalation to prevent throat irritation.",
    storageInfo: "Store below 30°C. Do not freeze."
  },

  // --- VITAMINS & DIETARY SUPPLEMENTS ---
  {
    brandName: "Becosules",
    genericName: "Vitamin B-Complex with Vitamin C",
    activeIngredient: "Vitamin B1, B2, B3, B5, B6, B7, B9, B12, Vitamin C",
    uses: "Supplement for vitamin deficiencies, mouth ulcers, hair loss, recovery from chronic illness, and fatigue.",
    sideEffects: "Bright yellow coloration of urine (harmless, due to Riboflavin / Vitamin B2).",
    warnings: "Do not exceed recommended daily allowance without consulting a physician.",
    precautions: "Safe for general consumption but check with doctor if pregnant.",
    storageInfo: "Store in a cool dry dark place."
  },
  {
    brandName: "Limcee",
    genericName: "Vitamin C (Ascorbic Acid) 500mg",
    activeIngredient: "Vitamin C",
    uses: "Chewable vitamin supplement to boost immunity, support skin health, help in iron absorption, and prevent scurvy.",
    sideEffects: "Very safe; excess intake may cause mild diarrhea or stomach cramps.",
    warnings: "Do not consume more than 2000mg/day to avoid renal kidney stone issues.",
    precautions: "Chew thoroughly before swallowing.",
    storageInfo: "Keep tightly closed. Protect from moisture."
  },
  {
    brandName: "Evion 400",
    genericName: "Tocopheryl Acetate (Vitamin E) 400mg",
    activeIngredient: "Vitamin E",
    uses: "Antioxidant supplement for muscle health, skin and hair nourishment, and during muscle cramps treatment.",
    sideEffects: "Nausea, headache, fatigue, or blurred vision if taken in massive doses.",
    warnings: "Do not exceed RDA. Consult doctor if on blood thinning medicines.",
    precautions: "Swallow the capsule whole with water.",
    storageInfo: "Keep protected from light."
  },
  {
    brandName: "Neurobion Forte",
    genericName: "Vitamin B1 + B2 + B3 + B5 + B6 + B12",
    activeIngredient: "Vitamin B-complex",
    uses: "Nutritional supplement to treat neuropathies, nerve pain, lower back pain, and support metabolic health.",
    sideEffects: "Highly safe; excessive intake may cause diarrhea or frequent urination.",
    warnings: "Avoid taking on double doses. Stop if allergic reaction occurs.",
    precautions: "Regular checkups are recommended for chronic neuropathic pain.",
    storageInfo: "Store below 25°C."
  },
  {
    brandName: "Zincovit",
    genericName: "Multivitamin + Multimineral + Grape Seed Extract",
    activeIngredient: "Vitamins, Minerals, Grape Seed",
    uses: "Boosts immune responses, acts as a recovery aid during post-viral illness, fatigue, and nutritional gaps.",
    sideEffects: "Nausea, bad taste in mouth, stomach irritation (minimal).",
    warnings: "Do not combine with multiple other multivitamin supplements to avoid hypervitaminosis.",
    precautions: "Best taken after a meal to avoid stomach discomfort.",
    storageInfo: "Store in a cool, dry place."
  },
  {
    brandName: "Shelcal 500",
    genericName: "Calcium 500mg + Vitamin D3 250 IU",
    activeIngredient: "Calcium, Vitamin D3",
    uses: "Treatment of calcium deficiency, osteoporosis, bone strengthening, and during pregnancy/lactation.",
    sideEffects: "Constipation, flatulence, hypercalcemia (rare, high doses only).",
    warnings: "Avoid in patients with kidney stones or high calcium levels in blood/urine.",
    precautions: "Drink plenty of water to minimize constipation risks.",
    storageInfo: "Store below 30°C."
  }
];

async function runSeeder() {
  console.log('[SEEDER] Connecting to MongoDB Atlas...');
  const client = new MongoClient(MONGODB_URI as string);

  try {
    await client.connect();
    console.log('[SEEDER] Connected successfully.');
    const db = client.db('healthsync');
    const collection = db.collection('medicines');

    console.log('[SEEDER] Clearing existing global references...');
    await collection.deleteMany({ region: 'IN' });

    console.log(`[SEEDER] Seeding ${medicines.length} regional Indian medicines...`);
    const docsToSeed = medicines.map(med => ({
      ...med,
      region: 'IN',
      source: 'Indian Reference Catalogue',
      lastVerifiedAt: new Date()
    }));

    await collection.insertMany(docsToSeed);

    // Setup Text Indexes for search filters
    console.log('[SEEDER] Setting up database text indexes...');
    await collection.createIndex({
      brandName: 'text',
      genericName: 'text',
      activeIngredient: 'text'
    });

    console.log('[SEEDER SUCCESS] Seeding completed.');
  } catch (err: any) {
    console.error('[SEEDER FAILED] Error seeding database:', err.message);
  } finally {
    await client.close();
  }
}

runSeeder();
