# ClassRescue — AI College Timetable Disruption Recovery

**ClassRescue** helps college timetable coordinators recover from unexpected faculty absences, lab hardware failures, and room shortages using deterministic natural-language parsing, programmatic clash verification, live relational Supabase persistence, and automated student notifications.

## Supabase Database Architecture

All data is fetched from and persisted to PostgreSQL via Supabase (`@supabase/supabase-js`) across 7 relational tables defined in [`supabase/schema.sql`](supabase/schema.sql):

- `public.teachers` — Faculty directory, qualified subjects, free periods, and unavailability windows
- `public.rooms` — Classrooms & computer labs (`room_kind`, `capacity`, `has_pcs`, free periods)
- `public.disruptions` — Natural-language disruption logs, parsed metadata, outcomes, and clash verification audits
- `public.timetable_entries` — Live schedule linked via foreign keys to `teachers`, `rooms`, and `disruptions`
- `public.timetable_changes` — Relational audit trail linking each disruption to every affected timetable entry and evaluated candidates
- `public.student_notifications` — Generated and custom coordinator announcements (`draft` / `sent` status)
- `public.app_settings` — Coordinator profile and deterministic engine constraints

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env.local` (never commit `.env.local` or use a service-role key in frontend):
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
   ```
3. Initialize the Supabase schema:
   - Open your Supabase Dashboard → **SQL Editor**
   - Paste and run [`supabase/schema.sql`](supabase/schema.sql)
   - Start the app and click **Verify & Connect** (initial sample timetable & resources seed automatically into Supabase on first load).

## Development & Verification

```bash
npm run dev       # Start local dev server
npm run test      # Run deterministic engine & Supabase mapper tests
npm run typecheck # Run TypeScript strict type-checking
npm run build     # Build production bundle in dist/
```

## Deployment (Vercel / Netlify)

- Push repository to GitHub (`.gitignore` excludes `.env.local`, `.env`, `node_modules`, and `dist`).
- Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in your hosting provider's Environment Variables.
- Build command: `npm run build` · Output directory: `dist` (`vercel.json` handles SPA routing).
