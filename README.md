# Hôtel Césarée — Digital Hospitality Platform & PMS

**Cherchell, Wilaya de Tipasa, Algeria · *Histoire et Culture***

An independent, production-oriented heritage luxury hospitality platform and Hotel Property Management System (PMS) engineered specifically for **Hôtel Césarée** in Cherchell.

## Architecture Overview

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, Leaflet Interactive Map.
- **Backend:** Express 4 REST API + Server-Sent Events (SSE) AI Concierge + dynamic XML Sitemap (`/sitemap.xml`).
- **Persistence:** Dual-mode `DbClient` using Node built-in `node:sqlite` (`data/cesaree_hotel.db`, WAL mode) locally and Turso (`@libsql/client`) for serverless production (`api/index.ts` + `vercel.json`).
- **Authentication & RBAC:** Salted `scrypt` password hashing, HMAC-SHA256 signed `HttpOnly` cookie sessions (`cs_admin_session`), session revocation table, 7 staff roles, 28 granular permissions, and immutable `activity_logs`.
- **Multilingual & RTL:** Full editorial French (`fr`), genuine RTL Arabic (`ar`, `Amiri` + `Tajawal`), and English (`en`), with persistent preference, per-language SEO metadata, and JSON-LD `Hotel` structured data.

## Core Modules

1. **Public Heritage Website:** Home (`/`), Heritage & Story (`/heritage`), Rooms & Detail (`/rooms`, `/rooms/:slug`), Restaurant & Café / Salon de Thé (`/dining`), Events & Conferences (`/events`), Photo Gallery & Lightbox (`/gallery`), Live Booking Engine (`/booking`), Contact & Cherchell Map (`/contact`), and Legal/Policies (`/policies`).
2. **Real Booking Engine:** Night-by-night rate calculation (base rates, Algerian Friday/Saturday weekend rates, seasonal pricing overrides, date blocking, add-ons, promo code validation, VAT), atomic room assignment with idempotency, printable confirmation receipt (`CS-YYMMDD-XXXX`), online reservation lookup, date modification, and self-cancellation.
3. **AI Text & Voice Concierge:** Integrated Hôtel Césarée widget with streaming SSE responses, rich room/quote/map cards, speech-to-text & spoken replies (Gemini Live via `/api/live-token` when `GEMINI_API_KEY` is configured, with seamless browser Web Speech API fallback), and direct Reception Handover tickets.
4. **Hotel Administration & PMS (`/admin`):** Executive Dashboard with Owner Approval Checklist, Reservations & 14-day Tape Chart, Front Desk Check-In / Check-Out, Room Categories & Physical Inventory + Seasonal Pricing, Housekeeping Board & Tasks, Guest CRM, Restaurant/Café & Events Management, Promotions & Review Moderation, Finance & Reports, Multilingual CMS (Draft/Publish) & Media Upload, AI Concierge Admin, RBAC Staff, Audit Logs, and Settings.

## Running Locally

```bash
npm install
npm run dev
```

Default local port: `http://localhost:3005` (configurable via `PORT` in `.env.local`).

## Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local`. Never commit secrets.

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | Optional (`3005`) | HTTP port |
| `DEEPSEEK_API_KEY` | Optional | Enables Cloud LLM streaming + tool calling for Text Concierge. When omitted, runs a grounded live-DB streaming fallback. |
| `GEMINI_API_KEY` | Optional | Enables realtime audio token issuance via `/api/live-token`. When omitted, Voice Concierge runs seamlessly via Web Speech API + grounded backend. |
| `CESAREE_SESSION_SECRET` | Recommended (Prod) | 64-char random hex secret signing admin cookies |
| `ADMIN_INITIAL_PASSWORD` | Recommended (Prod) | Initial director password (`direction@hotel-cesaree.dz`, dev default `Cesaree@2026!`) |
| `STAFF_INITIAL_PASSWORD` | Recommended (Prod) | Initial staff password (`manager@`, `reception@`, `housekeeping@`, `finance@hotel-cesaree.dz`) |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Required (Vercel) | Persistent cloud LibSQL database |

## Content Requiring Owner Approval in CMS

All verified architectural visuals and core historical facts (Cherchell location, early 20th-century legacy ca. 1910, September 2024 reopening) are distinguished from provisional operational settings editable in `/admin`:
- Final room tariffs and exact room inventory counts (`Chambres & Tarifs`)
- Official Restaurant & Salon de Thé opening hours and seasonal menu items (`Table & Événements`)
- Official Event space capacities (`Table & Événements`)
- Official hotel email address and social media URLs (`Paramètres`)
