# EcoMate — Smart Waste Management System (SWMS)

An end-to-end smart municipal waste management and citizen engagement platform built for municipal councils. It combines a real-time **React Administrative Dashboard** with a trilingual **Flutter Mobile Application** for citizens and collectors, powered by a scalable **Supabase (PostgreSQL & Realtime)** backend.

---

## 📑 Table of Contents
- [Overview](#-overview)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [Repository Structure](#-repository-structure)
- [Prerequisites](#-prerequisites)
- [Database Setup (Supabase)](#-database-setup-supabase)
- [Web Admin Portal Setup](#-web-admin-portal-setup)
- [Mobile Application Setup (Flutter)](#-mobile-application-setup-flutter)
- [Default Testing Credentials](#-default-testing-credentials)
- [Localization (Trilingual Engine)](#-localization-trilingual-engine)
- [Troubleshooting & FAQs](#-troubleshooting--faqs)

---

## 🌟 Overview

EcoMate transforms urban waste logistics into an automated, transparent, and gamified public utility:
- **Citizens** track live garbage trucks, access collection timetables, submit bulk truck requests, report illegal dumping with photo evidence, and earn Eco-Points with daily streaks.
- **Collectors (Truck Drivers)** log into their dedicated mobile portal, broadcast live GPS telemetry during work shifts, and manage collection routes in real time.
- **Municipal Administrators** operate an emerald-themed web management console to schedule routes, dispatch trucks, approve citizen requests, investigate reported waste issues, publish news bulletins, and manage collector accounts.

---

## 🚀 Key Features

### 1. Citizen Mobile Experience
- **Interactive Collection Calendar**: Monthly & weekly views of municipal truck schedules filtered by waste type (Organic, Plastic, Paper, Glass/Metal, General).
- **Live OpenStreetMap Route Tracking**: Visual tracking of collection vehicles (`TRK-001` through `TRK-004`) with real-time status and route boundaries.
- **Special Waste Truck Requests**: On-demand truck booking for community cleanups, events, or bulky waste.
- **Waste Problem Reporting**: Instant reporting of overflowing bins, illegal dumping, or hazardous waste with photo evidence and GPS location.
- **Eco-Rewards & Gamification**: Streak counters (+5 to +10 daily bonus), rank badges, and Eco-Points ledger for eco-friendly behavior.
- **News Feed & Notification Bell**: Live municipal announcements with unread badge counters and mark-as-read controls.
- **Trilingual Accessibility**: One-tap toggle between **English**, **සිංහල (Sinhala)**, and **தமிழ் (Tamil)** across all screens.

### 2. Collector Mobile Portal
- **Shift & Telemetry Control**: "Start Work / End Work" switch with real-time GPS telemetry broadcast (coordinates & speed).
- **Truck Selector**: Switch between designated municipal trucks (`TRK-001` – `TRK-004`).
- **Live Assigned Routes Feed**: Real-time sync with Supabase schedules assigned by municipal supervisors.
- **Action Workflow**: "Start Route" (updates status to *In Progress* and turns on GPS), "Navigate on Live Map", and "Mark Completed".

### 3. Municipal Web Administration Portal
- **KPI Command Center**: Live counters for total requests, active issues, scheduled collections, and field personnel.
- **Dynamic Scheduling Console**: Interactive calendar grid and tabular views with real-time Supabase replication.
- **Citizen Request Approval**: Review special waste truck requests and reply with approval/rejection notes.
- **Issue Resolution Desk**: Review citizen waste reports, view attached photos, and update resolution statuses.
- **News & Notice Publisher**: Draft and broadcast municipal notices to the mobile app in real time.
- **Collector & Personnel Management**: Create collector accounts, allocate trucks (`TRK-001` – `TRK-004`), generate badge IDs (`COL-XXX`), and assign collection routes directly.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Web Portal** | React 19, Vite, React Router v7, i18next, `@supabase/supabase-js`, OpenStreetMap / Leaflet canvas |
| **Mobile App** | Flutter SDK (Dart 3.x), `supabase_flutter`, `flutter_svg`, Material 3 design |
| **Backend & Database** | Supabase, PostgreSQL 15+, Supabase Realtime (WebSockets), Row Level Security (RLS) |
| **Styling & Assets** | Emerald Design System (`#10b981`, `#0D7C4D`), Glassmorphism, Google Fonts (Inter) |

---

## 📂 Repository Structure

```text
SWMS/
├── supabase/
│   └── schema.sql                  # Complete PostgreSQL schema, RLS policies & publications
├── web/                            # React Admin Web Application
│   ├── public/                     # Static icons, logos & SVGs
│   ├── src/
│   │   ├── components/             # Admin modules (Dashboard, Scheduling, Requests, Reports, News, Users, RoutesMap)
│   │   ├── assets/                 # Web image assets
│   │   ├── App.jsx                 # Routing, layout & role-based sidebar
│   │   ├── main.jsx                # React DOM entry point
│   │   ├── i18n.js                 # Web localization configuration (en, si, ta)
│   │   ├── supabaseClient.js       # Configured Supabase clients (standard & non-session admin)
│   │   └── index.css               # Emerald styling & glassmorphic classes
│   ├── .env                        # Web environment credentials
│   ├── package.json                # Web dependencies & build scripts
│   └── vite.config.js              # Vite configuration
├── mobile/                         # Flutter Mobile Application (Citizens & Collectors)
│   ├── assets/                     # App vector graphics, background illustrations & logos
│   ├── lib/
│   │   ├── main.dart               # App entry point, theme, AuthGate & trilingual dictionary
│   │   ├── login_screen.dart       # Unified sign-in for Citizens and Collectors
│   │   ├── signup_screen.dart      # Citizen account registration
│   │   ├── citizen_portal.dart     # Citizen dashboard & quick actions
│   │   ├── collector_portal.dart   # Collector portal, live GPS radar & route feed
│   │   ├── schedule_calendar_screen.dart # Interactive waste collection timetable
│   │   ├── routes_map_screen.dart  # OpenStreetMap route tracking with live vehicle positions
│   │   ├── request_report_screen.dart    # Truck request & problem report submission forms
│   │   ├── history_screen.dart     # History ledger with status tracking & council feedback
│   │   ├── profile_screen.dart     # Eco-points, streaks, rank badges & personal details
│   │   ├── news_feed_screen.dart   # Municipal announcements stream
│   │   ├── notifications_screen.dart # In-app notification center with unread badges
│   │   ├── eco_points_service.dart # Real-time streak & points calculation engine
│   │   ├── live_gps_service.dart   # Truck GPS broadcasting simulator / live tracker
│   │   └── notification_service.dart# Push notification dispatcher
│   └── pubspec.yaml                # Flutter dependencies & asset declarations
├── .env                            # Root Supabase credentials
└── README.md                       # Master setup & architecture guide
```

---

## 📋 Prerequisites

Ensure the following tools are installed on your workstation:

1. **Node.js**: v18.0.0 or higher ([Download Node.js](https://nodejs.org/))
2. **Flutter SDK**: v3.19.0 or higher with Dart 3.x ([Install Flutter](https://docs.flutter.dev/get-started/install))
3. **Android Studio** (for Android Emulator) or **Xcode** (for macOS/iOS Simulator)
4. **Git**: Installed and configured on your terminal

---

## 🗄️ Database Setup (Supabase)

The system uses Supabase for database storage, real-time WebSocket subscriptions, and authentication.

1. Log into your [Supabase Dashboard](https://supabase.com/dashboard) and create a new project.
2. Open the **SQL Editor** from the left navigation panel.
3. Open `supabase/schema.sql` from this repository, copy its entire contents, paste it into the Supabase SQL editor, and click **Run**.
4. This will create and configure all necessary tables, constraints, RLS policies, and real-time publications:
   - `public.users` (Personnel, Collectors, Citizens)
   - `public.schedules` (Collection dates, routes, trucks, collectors, statuses)
   - `public.requests` (Citizen truck requests)
   - `public.reports` (Citizen waste problem reports)
   - `public.news` (Municipal announcements)
   - `public.notifications` (In-app notifications)
   - `public.eco_points` (Gamification points, streaks, badges)
5. Retrieve your **Project URL** and **Anon Public Key** from **Project Settings > API**.

---

## 💻 Web Admin Portal Setup

The administrative dashboard allows council supervisors to manage all field operations.

### 1. Install Dependencies
Open a terminal and navigate to the `web` folder:
```bash
cd web
npm install
```

### 2. Configure Environment Variables
Verify or update `web/.env`:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-anon-key
```

### 3. Run the Development Server
```bash
npm run dev
```
The application will launch at:
```text
http://localhost:5173
```

### 4. Build for Production
To create an optimized production bundle in `web/dist/`:
```bash
npm run build
```

---

## 📱 Mobile Application Setup (Flutter)

The mobile application runs on Android, iOS, macOS desktop, or Chrome Web.

### 1. Install Dependencies
Open a terminal and navigate to the `mobile` folder:
```bash
cd mobile
flutter pub get
```

### 2. Verify Supabase Configuration
Check `mobile/lib/main.dart` around line 614 to confirm your Supabase project URL and anon key:
```dart
await Supabase.initialize(
  url: 'https://your-project-id.supabase.co',
  anonKey: 'your-supabase-publishable-anon-key',
);
```

### 3. Run the Mobile App
Ensure an emulator or physical device is connected:
```bash
# Check connected devices
flutter devices

# Run on your default connected device/emulator
flutter run

# Or target a specific platform
flutter run -d chrome      # Web
flutter run -d macos       # macOS Desktop
flutter run -d android     # Android Emulator
flutter run -d ios         # iOS Simulator
```

---

## 🔑 Default Testing Credentials

| Portal | Role | Email | Password | Access |
|---|---|---|---|---|
| **Web Admin** | Administrator | `admin@ecomate.com` | `admin1234` | Full access to all council modules |
| **Web Admin** | Supervisor | `supervisor@ecomate.com` | `supervisor1234` | Route schedules, requests & reports |
| **Mobile App** | Collector | Created via Admin Console *(e.g. `kamal@ecomate.com`)* | Set by Admin *(e.g. `col1234`)* | Collector Portal, GPS broadcast & route execution |
| **Mobile App** | Citizen | Self-register via **Sign Up** | User chosen | Citizen Portal, schedules, requests, reports & rewards |

> [!TIP]
> To create new collectors, log into the Web Portal as an Administrator, open **Manage Users**, and click **"Create Collector Account"**. Specify the name, login email, password, badge ID (`COL-XXX`), and assigned truck (`TRK-001` – `TRK-004`).

---

## 🌐 Localization (Trilingual Engine)

EcoMate provides trilingual support for Sri Lanka's national languages:

| Language | Code | Translation Storage |
|---|---|---|
| **English** | `en` | `web/src/i18n.js` & `mobile/lib/main.dart` |
| **සිංහල (Sinhala)** | `si` | `web/src/i18n.js` & `mobile/lib/main.dart` |
| **தமிழ் (Tamil)** | `ta` | `web/src/i18n.js` & `mobile/lib/main.dart` |

In both Web and Mobile apps, you can switch the active language instantly from the header dropdown without losing active form inputs or screen state.

---

## ❓ Troubleshooting & FAQs

### 1. A new collector is created in Web Admin, but cannot log into the mobile app
- Ensure `supabase/schema.sql` was executed in your Supabase SQL Editor.
- The mobile app includes a direct fallback that checks `public.users` table for `role == 'Collector'`, ensuring login succeeds even if email verification is pending in Supabase Auth.

### 2. Route schedules are not appearing in real time on mobile
- Verify that Supabase Realtime replication is enabled for `public.schedules`. Run this snippet in Supabase SQL editor:
  ```sql
  ALTER PUBLICATION supabase_realtime ADD TABLE public.schedules;
  ```

### 3. Flutter asset errors on build
- Ensure you have run `flutter pub get` from inside the `mobile` directory.
- Check that the paths under `flutter: assets:` in `mobile/pubspec.yaml` match the filenames in `mobile/assets/`.

---

## 📄 License
This project is proprietary software developed for the Smart Waste Management System (SWMS) municipal initiative.
