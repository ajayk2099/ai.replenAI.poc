# ReplenAI — Full Stack (POC v2.0)

Agentic AI dashboard for retail out-of-stock prevention.
React + Vite frontend, Node/Express backend, PostgreSQL database, Claude API integration.

All placeholder values (DB credentials, table names, API keys, URLs) are marked `// TODO` —
search for `TODO` across the project to find every spot to swap in real values.

---

## Project Structure

```
replenai/
├── index.html
├── package.json                  # Frontend deps
├── vite.config.js
├── .env.example                  # Frontend env template
├── src/                           # React frontend
│   ├── main.jsx
│   ├── App.jsx
│   ├── data/
│   │   ├── apiClient.js          # All fetch() calls to backend — set VITE_API_BASE_URL
│   │   └── mockData.js           # UI-only config (colours, step labels)
│   ├── hooks/
│   │   └── useAgent.js           # Polls /api/agent/run/:id/logs
│   ├── styles/global.css
│   └── components/...
│
└── server/                        # Express backend
    ├── server.js                  # Entry point
    ├── package.json               # Backend deps
    ├── .env.example               # Backend env template (DB, Claude API key, etc.)
    ├── config/
    │   └── db.js                  # PostgreSQL pool — TODO: set credentials
    ├── db/
    │   ├── schema.sql              # TODO: run this first to create tables
    │   ├── seed.sql                 # TODO: run this to populate mock data
    │   ├── inventoryQueries.js
    │   ├── rulesQueries.js
    │   └── ordersQueries.js
    ├── services/
    │   ├── claudeService.js       # TODO: set ANTHROPIC_API_KEY — Step 4 reasoning
    │   └── agentService.js        # 6-step orchestration loop
    ├── controllers/
    │   ├── inventoryController.js
    │   ├── rulesController.js
    │   └── agentController.js
    └── routes/
        └── index.js
```

---

## Setup

### 1. Database (PostgreSQL)

```bash
# Create your database first
createdb replenai_db   # TODO: replace "replenai_db" with your actual DB name

cd server
cp .env.example .env
# TODO: edit .env -> set DB_HOST, DB_USER, DB_PASSWORD, DB_NAME

# Create tables + seed mock data
psql -U <your_db_user> -d <your_db_name> -f db/schema.sql
psql -U <your_db_user> -d <your_db_name> -f db/seed.sql
```

### 2. Backend

```bash
cd server
npm install
npm run dev
# Runs on http://localhost:5000 (TODO: change PORT in .env if needed)
# Check http://localhost:5000/health for DB connection status
```

### 3. Claude API (optional but recommended)

```bash
# In server/.env, set:
# TODO: get your key at https://console.anthropic.com/settings/keys
ANTHROPIC_API_KEY=sk-ant-api03-xxxxxxxx
CLAUDE_MODEL=claude-sonnet-4-20250514
```

Without a key, Step 4 falls back to a deterministic formula (BR-01) — the app still works end to end..

### 4. Frontend

```bash
cp .env.example .env
# TODO: edit .env -> set VITE_API_BASE_URL=http://localhost:5000/api

npm install
npm run dev
# Open http://localhost:5173
```

---

## API Endpoints

| Method | Endpoint | Description | DB Table(s) |
|---|---|---|---|
| GET | `/api/inventory` | List inventory, optional `?status=oos` | `inventory` |
| GET | `/api/inventory/:skuId/:storeId` | Single SKU | `inventory` |
| GET | `/api/rules` | List all business rules | `business_rules` |
| PATCH | `/api/rules/:id` | Toggle rule active/inactive — writes audit entry | `business_rules`, `audit_log` |
| POST | `/api/agent/run` | Start 6-step agent run (async) | `agent_runs` |
| GET | `/api/agent/run/:id/logs` | Poll logs/status/orders | `agent_run_logs`, `purchase_orders` |

---

## How rule toggling persists to the database

1. User clicks toggle in **Business Rules** tab.
2. Frontend optimistically flips the UI, then calls `PATCH /api/rules/:id`.
3. `rulesController.patchRule` → `rulesQueries.toggleRule`:
   - Reads current row (`is_active`, `version`)
   - `UPDATE business_rules SET is_active = NOT is_active, version = version + 1, updated_by = ..., updated_at = NOW()`
   - Inserts a row into `audit_log` with old/new values
4. Updated row is returned and replaces the optimistic state.
5. On the next `POST /api/agent/run`, Step 3 re-reads `business_rules` so the new state is applied immediately.

---

## Replacing placeholders — checklist

- [ ] `server/.env` — DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
- [ ] `server/.env` — ANTHROPIC_API_KEY
- [ ] `server/.env` — FRONTEND_URL (CORS, for production)
- [ ] `.env` (frontend root) — VITE_API_BASE_URL
- [ ] `server/db/schema.sql` — rename tables if needed (search/replace consistently across `db/*Queries.js`)
- [ ] Redis (Phase 2) — `server/.env` REDIS_URL, wire into `agentService.js` run-log buffer

---

## Tech Stack (per spec 2.2)

| Component | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| Cache (Phase 2) | Redis |
| AI / LLM | Anthropic Claude API (claude-sonnet-4-20250514) |

---

## Spec Compliance Summary

✅ **Fully implemented:**
- 3-tab UI (Dashboard, Business Rules, Agent Console) — spec 7
- All 6 agentic loop steps, including PO queue pull (Step 1) and stale-PO
  cancel/resubmit (Step 3 / BR-04) — spec 3
- All 6 starter business rules (BR-01–BR-06) — spec 4.1
  - BR-01/BR-02 toggle changes order quantity formula in real time
  - BR-04 cancels + flags resubmission for stale pending POs
  - BR-05 reroutes to secondary DC when primary DC stock < 5 (uses new
    `dc_inventory` table)
- All 8 endpoints from spec 6, including `/api/orders` (GET + POST) as a
  forward-compatible placeholder not wired to any UI tab
- `POST /api/agent/run` response shape matches spec 6.1
  (`run_id`, `status: 'started'`, `skus_flagged`, `rules_active`)
- Audit log schema matches spec 5.3 (`step`, `sku_id`, `action_type`,
  `action_detail`, `rules_applied`, `reasoning`, `timestamp`) — Claude's
  reasoning is persisted and visible in `audit_log.reasoning`
- Rule toggle persists to DB + audit trail, survives page refresh
- Polling-based log streaming (800ms) per spec 7.1

⚠️ **Documented deviations (POC-reasonable, noted in code):**
- IDs use human-readable formats (`PO-XXXXXX`, `RUN-XXXXXXXX`) instead of
  raw UUIDs (spec 5.2/5.3 say "UUID") — consistent across the whole system
- Claude API called via native `fetch()` instead of `@anthropic-ai/sdk`
  (spec 9.2) — functionally equivalent, no extra dependency
- Scheduled agent runs (spec 3: "or on a schedule e.g. every 4 hours") —
  manual trigger only; `node-cron` hook documented in `agentService.js`
- `on_hand_qty` is not decremented when a PO is created (spec implies POs
  affect inventory only once *received*, which is out of scope for POC)

❌ **Out of scope (per spec 8.1, unchanged):**
- Real supplier API integration, authentication, notifications, analytics,
  mobile responsiveness, production-grade retry logic
