# ARCHITECTURE.md — Team NullSET Living API & Database Contract

**Project:** Stealth Crisis Triage & Zero-Trace Dispatch Platform  
**Target Region:** India (`112` Police, `1098` Childline, `181` Women Helpline, `14567` Elder Line, `14416` Tele-MANAS, & Local NGOs)

---

## 1. Strict Privacy & Zero-Footprint Architecture
- **No Client-Side Persistence:** Strictly forbidden to use `localStorage`, `sessionStorage`, `IndexedDB`, or cookies on the victim's device. All user states, GPS coordinates, and chat messages reside strictly in volatile browser RAM (`useState` / in-memory JS variables).
- **No Device-Native Alerts:** Never trigger `mailto:` or `sms:` links on the user's phone. The client sends a single silent JSON `POST` request to the backend; the server executes all emails, SMS alerts, and helpline routing.
- **History Overwrite & Camouflage:** The URL must stay on `/` during client triage (swapping views in RAM) so browser history never logs `/sos` or `/portal`. Tapping "Quick Exit" or completing an SOS immediately clears RAM and executes `window.location.replace('https://google.com')`.

---

## 2. 3-Page Interface Contract
1. **Page 1 — Decoy Camouflage Screen (`/`):**
   - Functional Daily Weather & AQI Widget (temperature, air quality, 3-day forecast).
   - Pre-cached GPS via `navigator.geolocation` on load under the pretext of "Fetching local weather" (stored strictly in RAM).
   - Secret Unlock Trigger: Tapping the weather header/icon 3 times rapidly OR entering `112` in the city search box unlocks Page 2 in RAM without changing the browser URL.
2. **Page 2 — Stealth Triage & Ephemeral Chat Portal (rendered over `/` via RAM state):**
   - **Top Bar (15% height):** High-contrast `QUICK EXIT (X)` button pinned top-right (wipes RAM + `window.location.replace('https://google.com')`).
   - **Center Grid (65% height):**
     - Step 1 (Demographic Selection): 4 large visual cards — `Child`, `Woman`, `Senior Citizen`, `Adult`.
     - Step 2 (Visual Scenario Tiles, `<100ms` swap, 2–3 words max):
       - `Child`: Physical Abuse, School Bullying, Feeling Sad / Alone, Unsafe Touch
       - `Woman`: Domestic Violence, Stalking / Followed, Workplace Harassment, Dowry / Forced Act
       - `Senior Citizen`: Neglect / No Food, Medical Emergency, Property / Money Threat, Verbal / Physical Abuse
       - `Adult`: Severe Stress / Crisis, Extortion / Blackmail, Family Pressure, Threat to Life
     - Step 3 (Action Routing):
       - Urgent / Physical Danger Tiles: Immediately fires silent backend dispatch with GPS + scenario and snaps back to the Decoy Weather screen.
       - Non-Immediate / Mental Health Tiles: Opens Ephemeral Live WebSocket Chat Drawer (RAM-only, auto-wiped on exit or 60s inactivity) + optional 1-field `"Safe Cover Story / Callback Window"` input (e.g., `"Free health checkup"`, `"School survey"`).
   - **Bottom Dock (20% height):** Full-width, pulsing RED `SOS` button pinned permanently at the bottom (1-Tap Immediate `112` / Police Dispatch bypassing all categories).
3. **Page 3 — Responder & NGO Live Command Dashboard (`/command`):**
   - **Left Column (35% — Live Incident Queue):** Real-time WebSocket feed sorted by urgency (`CRITICAL SOS` flashing red at top, `NGO / Therapist Outreach` in amber), displaying Case ID, demographic badge, scenario icon, timestamp, and auto-assigned Indian helpline (`112`, `1098`, `181`, `14567`, `14416`).
   - **Center Column (40% — GPS Pin & Dispatch Log):** Interactive map/location card with exact latitude/longitude, reverse-geocoded address, requested cover story, and live status of server-side Email/SMS dispatches.
   - **Right Column (25% — Live Ephemeral Chat Console):** Real-time WebSocket chat window for volunteer counselors / NGO responders to message a victim using the silent chat drawer.

---

## 3. API Endpoints Contract
- `GET /api/health`
  - Response: `{ status: "ok", timestamp: string, readiness: { aiKeyPresent: boolean, supabasePresent: boolean } }`
- `POST /api/dispatch` (Planned — Person A)
  - Body: `{ category, scenario, lat, lng, coverStory?, timestamp }` (validated with `zod`, rate-limited via `checkRateLimit(ip)`).
  - Response: `ApiResponse<{ caseId: string; assignedHelpline: string; dispatchStatus: string }>`
- **WebSocket / Socket.io** (Planned — Person A)
  - Broadcasts new incidents to `/command` and relays ephemeral chat messages between `/` and `/command`.

---

## 4. Database Schema (Supabase — Planned)
- `incidents` (RLS enabled, server-side `SUPABASE_SERVICE_ROLE_KEY` only):
  - `id` (uuid, PK), `case_id` (text), `category` (text), `scenario` (text), `urgency` (text), `helpline` (text), `lat` (double precision), `lng` (double precision), `cover_story` (text, nullable), `dispatch_status` (text), `created_at` (timestamptz)
- `ephemeral_messages` (RLS enabled, server-side only):
  - `id` (uuid, PK), `case_id` (text), `sender` (`'victim' | 'responder'`), `message` (text), `created_at` (timestamptz)
