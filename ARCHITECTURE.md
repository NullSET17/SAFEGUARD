# ARCHITECTURE.md — SAFEGUARD (`NullSET17/SAFEGUARD`) Technical Contract

**Project:** SAFEGUARD — Stealth Crisis Triage & Zero-Trace Dispatch Platform  
**Team:** NullSET  
**Target Region:** India (`112` Police, `1098` Childline, `181` Women Helpline, `14567` Elder Line, `14416` Tele-MANAS, & Local NGOs)

---

## 1. System Architecture & Zero-Footprint Rules

- **Strict Client-Side Volatile RAM-Only State:**
  - Strictly forbidden to use `localStorage`, `sessionStorage`, `IndexedDB`, or cookies on the victim client (`/`).
  - All user states, pre-cached GPS coordinates, selected demographic/scenario, and ephemeral chat messages reside strictly in volatile browser RAM (`useState` / in-memory JS variables).
  - Tapping `Quick Exit (X)` or completing an SOS immediately wipes all RAM state and executes `window.location.replace('https://www.google.com')`.
  - The browser URL must remain `/` throughout `Decoy Utility` and `Silent Triage` so browser history never logs `/sos` or `/portal`.
- **Server-Side-Only Execution:**
  - Never trigger `mailto:` or `sms:` links on the victim's device.
  - All Supabase database writes (`SUPABASE_SERVICE_ROLE_KEY`), reverse-geocoding, automated Email dispatches (Nodemailer / Resend), and SMS dispatches (Twilio / Fast2SMS) execute strictly inside `src/app/api/**`.
  - All external network/API calls must enforce `AbortController` timeouts (`<= 9000ms`), `zod` input validation, safe IP extraction (`x-forwarded-for`), and `checkRateLimit(ip)`.

---

## 2. Locked 3-Page Interface Blueprint

1. **`Decoy Utility` (`/`):**
   - Real-time Weather & AQI camouflage (via Open-Meteo).
   - Silent GPS pre-caching in RAM via `navigator.geolocation` on load under the pretext of fetching local weather.
   - Secret unlock trigger: 3 rapid taps on the weather header/icon OR entering `112` in the city search box swaps to `Silent Triage` in RAM without changing the URL.
2. **`Silent Triage` (RAM-swapped over `/` with zero URL change):**
   - **Top Bar:** Pinned `Quick Exit (X)` button (wipes RAM + `window.location.replace('https://www.google.com')`).
   - **Center Grid:**
     - 4 demographic visual cards: `Child`, `Woman`, `Senior Citizen`, `Adult`.
     - 4 visual scenario tiles per demographic (2–3 words max).
     - Urgent / Physical Danger tiles fire `POST /api/dispatch` silently and snap back to `Decoy Utility`.
     - Non-immediate / Mental Health tiles open an ephemeral real-time chat drawer (RAM-only, auto-wiped on exit or 60s inactivity) + 1-field `"Safe Cover Story / Callback Window"` input.
   - **Bottom Dock:** Pinned full-width pulsing RED `SOS` button (1-tap immediate `112` Police dispatch bypassing categories).
3. **`Command Center` (`/command`):**
   - Protected 3-column responder dashboard (authenticated via `HttpOnly`, `Secure` session cookie):
     - **Left Column (35%):** Live Incident Queue (sorted by urgency & timestamp).
     - **Center Column (40%):** GPS Pin & Automated Dispatch Log (latitude, longitude, resolved address, cover story, Email/SMS status).
     - **Right Column (25%):** Live Ephemeral Counselor Chat Console.

---

## 3. Exact API Endpoints & Request/Response JSON Payloads

All endpoints return JSON and never leak raw stack traces, SQL errors, or internal file paths.

### `GET /api/health`
- **Response (`200`):**
  ```json
  {
    "status": "ok",
    "timestamp": "2026-12-10T13:45:00.000Z",
    "readiness": {
      "aiKeyPresent": true,
      "supabasePresent": true
    }
  }
  ```

### `POST /api/dispatch`
- **Purpose:** Receives silent triage or SOS payload, performs server-side reverse-geocoding, inserts into Supabase `incidents`, triggers automated Email (with Google Maps pin) & SMS alerts, and returns dispatch confirmation.
- **Request Body:**
  ```json
  {
    "caseId": "optional-uuid-for-idempotency",
    "category": "CHILD | WOMAN | SENIOR | ADULT | SOS_DIRECT",
    "scenario": "Domestic Violence",
    "urgencyLevel": "CRITICAL_SOS | URGENT_DISPATCH | COUNSELOR_OUTREACH",
    "latitude": 28.6139,
    "longitude": 77.209,
    "coverStory": "Free health checkup",
    "timestamp": "2026-12-10T13:45:00.000Z"
  }
  ```
- **Response (`200`):**
  ```json
  {
    "success": true,
    "caseId": "NS-112-8492",
    "assignedHelpline": "112",
    "dispatchStatus": "DISPATCHED"
  }
  ```

### `GET /api/incidents`
- **Purpose:** Authenticated responder endpoint for `/command` returning active and historical incidents sorted by urgency (`CRITICAL_SOS` first) and `created_at` descending.
- **Auth:** Requires valid `HttpOnly`, `Secure` responder session cookie.
- **Response (`200`):**
  ```json
  {
    "incidents": [
      {
        "id": "uuid",
        "case_code": "NS-112-8492",
        "category": "WOMAN",
        "scenario": "Domestic Violence",
        "urgency_level": "CRITICAL_SOS",
        "assigned_helpline": "112",
        "latitude": 28.6139,
        "longitude": 77.209,
        "resolved_address": "Connaught Place, New Delhi",
        "cover_story": null,
        "email_dispatched": true,
        "sms_dispatched": true,
        "status": "OPEN",
        "created_at": "2026-12-10T13:45:00.000Z"
      }
    ]
  }
  ```

### `PATCH /api/incidents/[id]`
- **Purpose:** Updates incident status and responder notes from `/command`.
- **Auth:** Requires valid `HttpOnly`, `Secure` responder session cookie.
- **Request Body:**
  ```json
  {
    "status": "DISPATCHED | COUNSELOR_CONNECTED | RESOLVED",
    "responderNotes": "Optional responder note"
  }
  ```
- **Response (`200`):**
  ```json
  {
    "success": true,
    "incident": {
      "id": "uuid",
      "status": "COUNSELOR_CONNECTED"
    }
  }
  ```

### `POST /api/chat/message`
- **Purpose:** Sends a real-time ephemeral message persisted on the server (`ephemeral_messages`) and broadcast via Supabase Realtime without client storage.
- **Request Body:**
  ```json
  {
    "caseId": "uuid-or-case-code",
    "senderRole": "VICTIM | RESPONDER",
    "content": "Safe message text (<= 2000 chars)",
    "timestamp": "2026-12-10T13:46:00.000Z"
  }
  ```
- **Response (`200`):**
  ```json
  {
    "success": true,
    "messageId": "uuid"
  }
  ```

### `POST /api/auth/command`
- **Purpose:** Verifies responder credentials against `responder_accounts` and sets an `HttpOnly`, `Secure`, `SameSite=Strict` session cookie for `/command` access.
- **Request Body:**
  ```json
  {
    "email": "responder@ngo.org",
    "password": "secret"
  }
  ```
- **Response (`200`):**
  ```json
  {
    "success": true,
    "responder": {
      "organizationName": "Delhi Women Cell",
      "role": "POLICE | NGO | COUNSELOR"
    }
  }
  ```

---

## 4. Exact Supabase Table Schemas (PostgreSQL + Realtime)

### `incidents`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `case_code` | `text` | `UNIQUE NOT NULL` |
| `category` | `text` | `CHECK (category IN ('CHILD', 'WOMAN', 'SENIOR', 'ADULT', 'SOS_DIRECT'))` |
| `scenario` | `text` | `NOT NULL` |
| `urgency_level` | `text` | `CHECK (urgency_level IN ('CRITICAL_SOS', 'URGENT_DISPATCH', 'COUNSELOR_OUTREACH'))` |
| `assigned_helpline` | `text` | `NOT NULL` (`112`, `1098`, `181`, `14567`, `14416`) |
| `latitude` | `double precision` | `NOT NULL` |
| `longitude` | `double precision` | `NOT NULL` |
| `resolved_address` | `text` | `NOT NULL DEFAULT ''` |
| `cover_story` | `text` | `NULLABLE` |
| `email_dispatched` | `boolean` | `NOT NULL DEFAULT false` |
| `sms_dispatched` | `boolean` | `NOT NULL DEFAULT false` |
| `status` | `text` | `CHECK (status IN ('OPEN', 'DISPATCHED', 'COUNSELOR_CONNECTED', 'RESOLVED')) DEFAULT 'OPEN'` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |

### `ephemeral_messages`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `incident_id` | `uuid` | `REFERENCES incidents(id) ON DELETE CASCADE NOT NULL` |
| `sender_role` | `text` | `CHECK (sender_role IN ('VICTIM', 'RESPONDER')) NOT NULL` |
| `content` | `text` | `NOT NULL` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |

### `responder_accounts`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `email` | `text` | `UNIQUE NOT NULL` |
| `password_hash` | `text` | `NOT NULL` |
| `organization_name` | `text` | `NOT NULL` |
| `role` | `text` | `CHECK (role IN ('POLICE', 'NGO', 'COUNSELOR')) NOT NULL` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |

### Row-Level Security (RLS) & Realtime Publication
- **RLS Enabled:** `ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;`, `ALTER TABLE ephemeral_messages ENABLE ROW LEVEL SECURITY;`, `ALTER TABLE responder_accounts ENABLE ROW LEVEL SECURITY;`.
- **Access Policy:** All client `anon` direct table writes/reads are denied by default. All mutations and privileged reads execute server-side in `src/app/api/**` using `SUPABASE_SERVICE_ROLE_KEY` (never exposed to client bundles).
- **Supabase Realtime Publication:** Add `incidents` and `ephemeral_messages` to `supabase_realtime` (`ALTER PUBLICATION supabase_realtime ADD TABLE incidents, ephemeral_messages;`) so `/command` and the `Silent Triage` chat drawer receive instant live updates.
