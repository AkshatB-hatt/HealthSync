# HealthSync — Unified Clinical Wellness Hub

HealthSync is a modern, high-performance, full-stack clinical wellness application built with **Next.js 15 (App Router)**, **TypeScript**, and **MongoDB**. It offers a unified portal for tracking biometrics, health objectives, nutrition intake, exercise logs, daily medications, and wellness telemetry. 

Additionally, HealthSync includes an integrated **Google Gemini AI Assistant** for automated clinical safety flags, personalized dietary guidance, and a geo-aware locator for nearby health services (Hospitals, Pharmacies, Clinics, and Gyms) utilizing public geocoding APIs.

---

## 🚀 Key Features

* **Real-time Daily Snapshot**: Visual water jar SVG filling animations, radial calorie progress meters, and dynamic BMI gauge bars.
* **Unified Profile & Settings**: Consolidated biometrics parameters (age, height, weight, physical injuries) and regional preferences in a single view.
* **Smart Wellness Telemetry**: Log scale weights, daily hydration metrics with subtraction options, and tracked sleep patterns.
* **Dosing & Medication Scheduler**: Search regional catalogs (US FDA vs Indian standard), schedule times, and receive safety warning indicators.
* **Dynamic Health Objectives**: Set goals (Weight Loss, Weight Gain, Muscle Building, Maintain Fit) which instantly recalculate intake limits client-side and server-side.
* **Free Geo-Aware Nearby Services**: Auto GPS detection search (Hospitals, Pharmacies, Clinics, Gyms) using OpenStreetMap (Nominatim & Overpass) with no API keys required.
* **AI Wellness Observation Engine**: Gemini-powered conversational interface, custom seeders for missing exercises, and automatic warnings matching logged musculoskeletal injuries.
* **High-Performance MongoDB Handler**: Global singleton pattern caching resolved replica-set URLs in memory to bypass slow ISP/DNS resolution and speed up page loads.

---

## 🛠️ Architecture & Data Flow

### 1. Fast Database Reconnection Flow
Next.js serverless functions often execute on networks where standard MongoDB `mongodb+srv://` SRV DNS records fail or resolve slowly.
1. The driver checks the global memory cache (`global._cachedStandardUri`).
2. If absent, it resolves SRV endpoints via **Google DNS-over-HTTPS (DoH)** to bypass local network DNS blocks.
3. Reconstructs a standard sharded replication URL (e.g. `mongodb://host1,host2:27017/?ssl=true`).
4. Caches the URI in global memory so subsequent database operations connect in **~30-50ms**.

### 2. User Profile Setup & Update Flow
1. User registers or modifies profile settings at `/dashboard/profile`.
2. Biometric inputs are sanitized client-side. Empty inputs are kept clean instead of defaulting to `0` or `NaN`.
3. The API fetches the user document and safely merges new inputs into the existing `profile` subdocument, preventing database errors if the profile is initially `null`.
4. Recalculated targets instantly refresh on the page without full reloads.

---

## 📁 Repository Structure

```
Healthsync/
├── app/                             # Next.js App Router root
│   ├── (auth)/                      # Authentication Pages (Login, Register, Reset)
│   ├── (dashboard)/                 # Authenticated Layout & Navigation
│   │   └── dashboard/               # Core Feature Pages
│   │       ├── ai-assistant/        # Conversational Gemini assistant
│   │       ├── exercise/            # Dynamic workout logger
│   │       ├── goals/               # Client-side target recalculator
│   │       ├── health-history/      # Aggregated daily logs view
│   │       ├── insights/            # AI-generated observations
│   │       ├── medications/         # Scheduler with Indian/US directories
│   │       ├── nearby-services/     # OSM Locator (Hospitals, Gyms)
│   │       ├── nutrition/           # Indian staples & global meal logger
│   │       ├── profile/             # Profile & Settings combined dashboard
│   │       └── wellness/            # Hydration jar, sleep & weight logs
│   ├── api/                         # Backend Serverless API routes
│   └── globals.css                  # Unified CSS Day/Night variables
├── components/                      # Shared layouts, cards, charts
├── lib/                             # Shared utility wrappers (Auth, MongoDB)
├── scripts/                         # Database catalog seeders
├── package.json
└── tsconfig.json
```

---

## 🔌 API Documentation

### Authentication `/api/auth`
* **`POST /api/auth/register`**: Registers accounts, hashes passwords (bcryptjs), and sets session JWT cookies.
* **`POST /api/auth/login`**: Validates credentials and generates session tokens.
* **`POST /api/auth/logout`**: Clears authorization headers and tokens.

### Settings & Profile `/api/settings`
* **`GET /api/settings`**: Retrieves the authenticated user document.
* **`POST /api/settings`**: Merges biometrics (age, height, weight, injuries) and unit preferences into the database.

### Goals `/api/goals`
* **`GET /api/goals`**: Recalculates intake targets and aggregates today's logs.

### Nearby Services (External)
* **Nominatim Geocoding**: `https://nominatim.openstreetmap.org/search` (Resolves Local localities, bounded by preferred country).
* **Overpass API**: `https://overpass-api.de/api/interpreter` (Queries nearby elements: hospital, pharmacy, leisure=fitness_centre).

---

## ⚙️ Setup Instructions

### Prerequisites
* Node.js v18+
* MongoDB Atlas Database
* Gemini API Key

### Environment Variables (`.env.local`)
Create a `.env.local` file in the root directory:
```env
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_google_gemini_api_key
AUTH_SECRET=your_jwt_auth_secret_key
```

### Installation
1. Install dependencies:
   ```bash
   npm install
   ```
2. Populate the database catalogs:
   ```bash
   npm run seed           # Seed medications directory
   npm run seed-health    # Seed nutrition & exercise catalogs
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```
<img width="1866" height="831" alt="Screenshot 2026-08-26 230949" src="https://github.com/user-attachments/assets/1970cf5c-f6c8-43a5-aa8e-04cbea9e8c0a" />
<img width="1905" height="892" alt="Screenshot 2026-08-26 231812" src="https://github.com/user-attachments/assets/9961f424-84d6-4424-9cad-1b47116f1d1c" />
<img width="1916" height="832" alt="Screenshot 2026-08-26 231036" src="https://github.com/user-attachments/assets/7cd5058c-305e-4288-8742-6a18cfbebd71" />
<img width="1913" height="877" alt="Screenshot 2026-08-26 231144" src="https://github.com/user-attachments/assets/de71185c-478b-440c-9359-dca3b975349e" />
<img width="1077" height="885" alt="Screenshot 2026-08-26 231310" src="https://github.com/user-attachments/assets/9ea131b1-9a10-4885-aeb7-5bf415c82013" />
<img width="1905" height="899" alt="Screenshot 2026-08-26 231501" src="https://github.com/user-attachments/assets/8296c4a0-89c4-4c30-b3d8-9b11526bb0b0" />
<img width="1919" height="868" alt="Screenshot 2026-08-26 231516" src="https://github.com/user-attachments/assets/bd7211d6-5f41-4728-8034-acb1f7568632" />
<img width="1918" height="903" alt="Screenshot 2026-08-26 230900" src="https://github.com/user-attachments/assets/65a76932-485a-4717-b62f-dff01e3eb371" />
<img width="1905" height="896" alt="Screenshot 2026-08-26 230918" src="https://github.com/user-attachments/assets/0dd6aed8-bb44-40a5-8e77-7778b401b995" />
<img width="1695" height="631" alt="Screenshot 2026-08-26 230925" src="https://github.com/user-attachments/assets/6b6d2b9b-99cb-4ec8-bafa-ab7575466e58" />
<img width="1919" height="892" alt="Screenshot 2026-08-26 231008" src="https://github.com/user-attachments/assets/e6c2d27e-b7b8-4eb4-9c95-8e2b254e0518" />
