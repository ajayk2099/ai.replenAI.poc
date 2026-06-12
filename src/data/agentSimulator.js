// ─── Agent Log Generator ──────────────────────────────────────────────────────
// Simulates the 6-step agentic loop with mock data.
// TODO (Phase 3): Replace with real Claude API call in Step 4
//   POST https://api.anthropic.com/v1/messages
//   model: "claude-sonnet-4-20250514", max_tokens: 1000
//   System: "You are a retail replenishment analyst. Given flagged SKU data and
//            active business rules, output a JSON action plan."
//   User:   flagged SKU object + active rules array
//   Output: { rootCause, orderQty, action, urgency, reasoning }
//   IMPORTANT: Instruct model to return ONLY valid JSON — no markdown fences.
//   Wrap in try/catch — if Claude returns malformed JSON, fall back to
//   deterministic calculation below.

export function buildAgentLogs(inventory, rules) {
  const activeRules = rules.filter(r => r.is_active).map(r => r.id)
  const flagged     = inventory.filter(i => i.status !== "ok")
  const runId       = "RUN-" + Math.random().toString(36).substr(2, 8).toUpperCase()
  const logs        = []

  // ── Step 1: Scan Signals ──────────────────────────────────────────────────
  logs.push({ step: 1, type: "info",    text: `Agent run ${runId} started` })
  logs.push({ step: 1, type: "info",    text: `Scanning inventory across 3 stores...` })
  logs.push({ step: 1, type: "warn",    text: `Found ${flagged.length} items requiring attention ` +
    `(${inventory.filter(i=>i.status==="oos").length} OOS, ` +
    `${inventory.filter(i=>i.status==="critical").length} Critical, ` +
    `${inventory.filter(i=>i.status==="at-risk").length} At-Risk)` })
  logs.push({ step: 1, type: "success", text: `Step 1 complete — ${flagged.length} SKUs flagged for diagnosis` })

  // ── Step 2: Diagnose Root Cause ───────────────────────────────────────────
  flagged.slice(0, 6).forEach(item => {
    const poAge = item.last_replen_order_date
      ? Math.floor((new Date("2026-06-11") - new Date(item.last_replen_order_date)) / 86400000)
      : null
    const cause = !item.last_replen_order_date ? "NO_PO"
      : poAge > 14 ? "STALE_PO"
      : item.on_hand_qty < 5 ? "DC_LOCK"
      : "VELOCITY_GAP"
    logs.push({ step: 2, type: "info", text: `[${item.sku_id}] ${item.sku_name} — diagnosing...` })
    logs.push({ step: 2, type: cause === "NO_PO" || cause === "STALE_PO" ? "warn" : "info",
      text: `[${item.sku_id}] Root cause: ${cause} | On-hand: ${item.on_hand_qty} / Safety: ${item.safety_stock_qty}` })
  })
  logs.push({ step: 2, type: "success", text: `Step 2 complete — all flagged SKUs classified` })

  // ── Step 3: Apply Business Rules ──────────────────────────────────────────
  logs.push({ step: 3, type: "info", text: `Loading active rules: ${activeRules.join(", ")}` })
  if (!activeRules.includes("BR-04"))
    logs.push({ step: 3, type: "warn", text: `BR-04 disabled — stale POs will NOT be auto-cancelled` })
  logs.push({ step: 3, type: "success", text: `Step 3 complete — ${activeRules.length} rules applied to action plan` })

  // ── Step 4: Generate Fix Actions (Claude API) ─────────────────────────────
  logs.push({ step: 4, type: "info", text: `Calling Claude API (claude-sonnet-4-20250514)...` })
  logs.push({ step: 4, type: "info", text: `// TODO: Replace mock reasoning with real Anthropic API call` })

  flagged.slice(0, 5).forEach(item => {
    const orderQty = calcOrderQty(item)
    const action   = item.last_replen_order_date === null ? "create_po" : "resubmit_po"
    const urgency  = item.status === "oos" ? "HIGH" : item.status === "critical" ? "MEDIUM" : "LOW"
    // TODO: This mock JSON will be replaced by actual Claude API JSON output
    logs.push({ step: 4, type: "ai",
      text: `[AI] ${item.sku_id}: action=${action}, orderQty=${orderQty}, urgency=${urgency}, dc=${item.primary_dc_id}` })
  })
  logs.push({ step: 4, type: "success", text: `Step 4 complete — action plan generated for ${flagged.length} SKUs` })

  // ── Step 5: Execute Actions ───────────────────────────────────────────────
  flagged.forEach(item => {
    const qty = calcOrderQty(item)
    logs.push({ step: 5, type: "success",
      text: `PO created — ${item.sku_id} · Qty: ${qty} units · DC: ${item.primary_dc_id} → ${item.store_id}` })
  })
  logs.push({ step: 5, type: "success", text: `Step 5 complete — ${flagged.length} purchase orders created` })

  // ── Step 6: Audit Log ─────────────────────────────────────────────────────
  // TODO: Replace with POST /api/audit — write all actions to audit table
  logs.push({ step: 6, type: "info",    text: `Writing ${flagged.length} audit records for run ${runId}...` })
  logs.push({ step: 6, type: "success", text: `Step 6 complete — run ${runId} finished successfully` })

  // ── Build mock orders ─────────────────────────────────────────────────────
  const orders = flagged.map(item => ({
    po_id:         "PO-" + Math.random().toString(36).substr(2, 6).toUpperCase(),
    sku_id:        item.sku_id,
    store_id:      item.store_id,
    order_qty:     calcOrderQty(item),
    status:        "pending",
    dc_id:         item.primary_dc_id,
    rules_applied: activeRules,
    created_at:    new Date().toISOString(),
    agent_run_id:  runId,
  }))

  return {
    logs,
    orders,
    runId,
    posCreated:       flagged.length,
    flaggedCount:     flagged.length,
    activeRulesCount: activeRules.length,
  }
}

// ─── Deterministic order quantity (BR-01 formula) ─────────────────────────────
// Falls back to this if Claude returns malformed JSON in Step 4
export function calcOrderQty(item, leadTimeDays = 9) {
  return Math.max(0, (item.safety_stock_qty * 2) - item.on_hand_qty)
    + Math.round(item.avg_daily_sales * leadTimeDays)
}
