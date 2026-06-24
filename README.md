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
    │   ├── db.js                  # PostgreSQL pool — TODO: set credentials
    │   └── aiConfig.js            # AI provider selection + validation (AGENT_PROVIDER)
    ├── db/
    │   ├── schema.sql              # TODO: run this first to create tables
    │   ├── seed.sql                 # TODO: run this to populate mock data
    │   ├── inventoryQueries.js
    │   ├── rulesQueries.js
    │   └── ordersQueries.js
    ├── services/
    │   ├── aiProvider.js          # Provider router — agentService calls ONLY this
    │   ├── aiPromptShared.js      # Shared prompt + deterministic formula (all providers)
    │   ├── claudeService.js       # Anthropic Claude provider
    │   ├── azureOpenAIService.js  # Azure OpenAI provider — any deployed model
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

### 3. Step 4 AI provider — switch with ONE line

Step 4 ("Generate Fix Actions") supports 3 interchangeable providers,
selected by a single env var in `server/.env`:

```bash
AGENT_PROVIDER=deterministic   # default — no AI call, BR-01/BR-02 formula only
# AGENT_PROVIDER=claude        # Anthropic Claude API
# AGENT_PROVIDER=azure_openai  # Azure OpenAI — any model you've deployed
```

| Provider | What happens | Required env vars |
|---|---|---|
| `deterministic` (default) | BR-01/BR-02 formula applied directly, no AI call | none |
| `claude` | Calls Anthropic's API per flagged SKU | `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` |
| `azure_openai` | Calls your Azure OpenAI deployment per flagged SKU | `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT` |

**Switching providers or models never requires touching code.**
`agentService.js` only ever calls `services/aiProvider.js`, which routes to
whichever provider is configured. Adding a 4th provider later means adding
one new file + one new `case` in `aiProvider.js` — `agentService.js` stays
untouched.

#### Using Azure OpenAI (GPT-5.1, GPT-4o, GPT-4.1, etc.)

```bash
# server/.env
AGENT_PROVIDER=azure_openai
AZURE_OPENAI_ENDPOINT=https://your-resource-name.openai.azure.com
AZURE_OPENAI_API_KEY=your-key-from-azure-portal
AZURE_OPENAI_DEPLOYMENT=your-deployment-name      # <- this is "the model"
AZURE_OPENAI_API_VERSION=2024-08-01-preview
```

`AZURE_OPENAI_DEPLOYMENT` is the deployment name you chose in Azure AI
Studio when you deployed a model — **not** the base model name. To switch
from GPT-5.1 to GPT-4o (or any other deployed model), deploy it in Azure,
then change only this one value and restart the backend:

```bash
AZURE_OPENAI_DEPLOYMENT=gpt-4o-deployment   # was: gpt-5-1-deployment
```

**Security**: the API key is read from `.env` only, sent in the `api-key`
request header (never in a URL or logged), and never reaches the frontend —
`azureOpenAIService.js` only runs server-side. For production, the file has
a documented path to swap the raw key for Azure Managed Identity instead
(see the comment block at the bottom of `server/services/azureOpenAIService.js`).

#### Misconfiguration is visible immediately

On boot, `server.js` calls `validateAiConfig()`, which prints a clear warning
if `AGENT_PROVIDER` is set to `claude`/`azure_openai` but required keys are
missing — and Step 4 still completes safely via the deterministic fallback
rather than crashing the run:

```
⚠ AGENT_PROVIDER=azure_openai but missing: AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_DEPLOYMENT — Step 4 will fall back to deterministic mode
✓ AI provider: azure_openai
```

Without an API key (or with the flag off), the app still works end to end —
order quantities are calculated deterministically and everything downstream
(Step 5 PO creation, audit log, BR-05 DC rerouting) behaves identically.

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
- [ ] `server/.env` — AGENT_PROVIDER (deterministic / claude / azure_openai)
- [ ] `server/.env` — ANTHROPIC_API_KEY (only if using `claude`)
- [ ] `server/.env` — AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_API_KEY / AZURE_OPENAI_DEPLOYMENT (only if using `azure_openai`)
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
- Step 4 AI backend is provider-agnostic (`AGENT_PROVIDER=deterministic |
  claude | azure_openai`), extending beyond spec 9.2's Claude-only mention.
  Spec's reasoning/JSON-output requirements are met identically by every
  provider via the shared prompt in `aiPromptShared.js`.
- Scheduled agent runs (spec 3: "or on a schedule e.g. every 4 hours") —
  manual trigger only; `node-cron` hook documented in `agentService.js`
- `on_hand_qty` is not decremented when a PO is created (spec implies POs
  affect inventory only once *received*, which is out of scope for POC)

❌ **Out of scope (per spec 8.1, unchanged):**
- Real supplier API integration, authentication, notifications, analytics,
  mobile responsiveness, production-grade retry logic
