// ============================================================================
// API Client — all backend calls go through here
// TODO: Set VITE_API_BASE_URL in .env to your deployed backend URL
//       e.g. VITE_API_BASE_URL=https://your-backend.onrender.com/api
// ============================================================================

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed: ${res.status}`)
  }
  return res.json()
}

// ─── Inventory ────────────────────────────────────────────────────────────
// TODO: GET /api/inventory -> SELECT * FROM inventory
export function fetchInventory(status = null) {
  const qs = status ? `?status=${status}` : ""
  return request(`/inventory${qs}`).then(r => r.items)
}

// ─── Business Rules ───────────────────────────────────────────────────────
// TODO: GET /api/rules -> SELECT * FROM business_rules
export function fetchRules() {
  return request("/rules").then(r => r.rules)
}

// TODO: PATCH /api/rules/:id -> UPDATE business_rules SET is_active = NOT is_active
export function toggleRuleApi(ruleId, updatedBy = "user") {
  return request(`/rules/${ruleId}`, {
    method: "PATCH",
    body: JSON.stringify({ updated_by: updatedBy }),
  })
}

// ─── Agent ────────────────────────────────────────────────────────────────
// TODO: POST /api/agent/run -> starts 6-step loop, writes to agent_runs table
export function startAgentRun() {
  return request("/agent/run", { method: "POST" })
}

// TODO: GET /api/agent/run/:id/logs -> poll for streaming logs
export function fetchAgentRunLogs(runId) {
  return request(`/agent/run/${runId}/logs`)
}
