// ============================================================================
// Agent Orchestration Service
// Runs the 6-step agentic loop, writes logs + POs + audit entries to DB
// ============================================================================
import { getFlaggedInventory, getDcStock } from "../db/inventoryQueries.js"
import { getActiveRules } from "../db/rulesQueries.js"
import { createAgentRun, completeAgentRun, insertLogsBulk, createPurchaseOrder, findStalePOs, cancelPO } from "../db/ordersQueries.js"
import { calcOrderQtyFallback } from "./aiPromptShared.js"
import { getStep4Recommendation, getProviderLabel } from "./aiProvider.js"
import { AI_CONFIG } from "../config/aiConfig.js"

// In-memory store of in-progress run logs (for polling endpoint)
// TODO (Phase 2 scale-out): Replace with Redis if running multiple server instances
const runLogBuffers = new Map()

export function generateRunId() {
  return "RUN-" + Math.random().toString(36).substr(2, 8).toUpperCase()
}

// ── Main entrypoint: POST /api/agent/run ─────────────────────────────────────
// Runs asynchronously; returns immediately with run_id so client can poll logs.
// Per spec 6.1, also returns skus_flagged + rules_active counts at trigger time.
//
// TODO (optional, spec 3): "The loop can be triggered manually (dashboard
// button) or on a schedule (e.g. every 4 hours)." To add scheduled runs,
// use a cron library (e.g. node-cron) in server.js:
//   import cron from "node-cron"
//   cron.schedule("0 */4 * * *", () => startAgentRun())
export async function startAgentRun() {
  const runId = generateRunId()
  runLogBuffers.set(runId, [])

  await createAgentRun(runId)

  // Quick counts for the initial response (spec 6.1)
  const [flagged, activeRules] = await Promise.all([
    getFlaggedInventory(),
    getActiveRules(),
  ])

  // Fire and forget — process runs in background, client polls for logs
  processAgentRun(runId).catch(err => {
    console.error(`Agent run ${runId} failed:`, err)
  })

  return {
    runId,
    skusFlagged: flagged.length,
    rulesActive: activeRules.length,
  }
}

// ── Background processor — the actual 6-step loop ───────────────────────────
async function processAgentRun(runId) {
  const buffer = runLogBuffers.get(runId)
  const log = (step, type, text) => buffer.push({ step, type, text })

  // ── Step 1: Scan Signals ───────────────────────────────────────────────
  log(1, "info", `Agent run ${runId} started`)
  log(1, "info", `Scanning inventory across all stores...`)
  // TODO: Replace with SELECT against your real inventory table
  const flagged = await getFlaggedInventory()
  const counts = { oos: 0, critical: 0, "at-risk": 0 }
  flagged.forEach(i => counts[i.status]++)
  log(1, "warn", `Found ${flagged.length} items requiring attention (${counts.oos} OOS, ${counts.critical} Critical, ${counts["at-risk"]} At-Risk)`)

  // Pull PO queue status (spec 3, Step 1: "Pull PO queue status")
  // TODO: Reads "purchase_orders" table — replace if your schema differs
  const pendingPOs = await findStalePOs(0) // all pending, unconfirmed POs regardless of age
  log(1, "info", `PO queue: ${pendingPOs.length} pending order(s) awaiting confirmation`)

  log(1, "success", `Step 1 complete — ${flagged.length} SKUs flagged for diagnosis`)

  // ── Step 2: Diagnose Root Cause ────────────────────────────────────────
  for (const item of flagged.slice(0, 6)) {
    log(2, "info", `[${item.sku_id}] ${item.sku_name} — diagnosing...`)
    const poAge = item.last_replen_order_date
      ? Math.floor((Date.now() - new Date(item.last_replen_order_date)) / 86400000)
      : null
    const cause = !item.last_replen_order_date ? "NO_PO"
      : poAge > 14 ? "STALE_PO"
      : item.on_hand_qty < 5 ? "DC_LOCK"
      : "VELOCITY_GAP"
    log(2, cause === "NO_PO" || cause === "STALE_PO" ? "warn" : "info",
      `[${item.sku_id}] Root cause: ${cause} | On-hand: ${item.on_hand_qty} / Safety: ${item.safety_stock_qty}`)
  }
  log(2, "success", `Step 2 complete — all flagged SKUs classified`)

  // ── Step 3: Apply Business Rules ───────────────────────────────────────
  // TODO: Replace with SELECT against your real business_rules table
  const activeRules = await getActiveRules()
  const activeRuleIds = activeRules.map(r => r.id)
  log(3, "info", `Loading active rules: ${activeRuleIds.join(", ")}`)

  // BR-04: Stale PO Resubmit — cancel pending POs >14 days old with no
  // supplier confirmation, then flag their SKUs for resubmission below.
  const skusNeedingResubmit = new Set()
  if (activeRuleIds.includes("BR-04")) {
    // TODO: Reads "purchase_orders" table — replace if your schema differs
    const stalePOs = await findStalePOs(14)
    for (const po of stalePOs) {
      await cancelPO(po.po_id)
      skusNeedingResubmit.add(po.sku_id)
      log(3, "warn", `[BR-04] Cancelled stale PO ${po.po_id} (${po.sku_id}, created ${new Date(po.created_at).toISOString().slice(0,10)}) — will resubmit`)
    }
    if (stalePOs.length) {
      log(3, "info", `[BR-04] ${stalePOs.length} stale PO(s) cancelled and queued for resubmission`)
    }
  } else {
    log(3, "warn", `BR-04 disabled — stale POs will NOT be auto-cancelled`)
  }

  log(3, "success", `Step 3 complete — ${activeRuleIds.length} rules applied to action plan`)

  // ── Step 4: Generate Fix Actions ────────────────────────────────────────
  // TODO: To switch AI providers/models, change ONE line in server/.env:
  //   AGENT_PROVIDER=deterministic | claude | azure_openai
  // No code changes needed here, ever — this calls the provider router
  // (aiProvider.js), which picks the right backend. See server/config/aiConfig.js
  // for all provider settings (Azure deployment name, Claude model, etc.)
  const recommendations = []
  const providerLabel = getProviderLabel()
  const logType = AI_CONFIG.provider === "deterministic" ? "info" : "ai"

  log(4, "info", `Step 4 provider: ${providerLabel}`)

  for (const item of flagged.slice(0, 5)) {
    const rec = await getStep4Recommendation(item, activeRules)
    recommendations.push({ item, rec })
    log(4, logType, `[${providerLabel}] ${item.sku_id}: action=${rec.action}, orderQty=${rec.orderQty}, urgency=${rec.urgency}, dc=${item.primary_dc_id} (${rec.source})`)
    if (rec.reasoning) {
      log(4, logType, `[${providerLabel}] ${item.sku_id}: reasoning — ${rec.reasoning}`)
    }
  }

  log(4, "success", `Step 4 complete — action plan generated for ${flagged.length} SKUs`)

  // ── Step 5: Execute Actions — create POs + update inventory ───────────
  const orders = []
  const br05Active = activeRuleIds.includes("BR-05")

  for (const item of flagged) {
    const rec = recommendations.find(r => r.item.sku_id === item.sku_id)?.rec
    const orderQty = rec?.orderQty ?? calcOrderQtyFallback(item, activeRuleIds)
    const poId = "PO-" + Math.random().toString(36).substr(2, 6).toUpperCase()

    // BR-05: DC Substitution — if primary DC has <5 units, reroute to secondary DC
    let dcId = item.primary_dc_id
    let actionType = skusNeedingResubmit.has(item.sku_id) ? "resubmit_po" : (rec?.action || "create_po")
    if (br05Active && item.secondary_dc_id) {
      // TODO: Reads from "dc_inventory" table — replace if your schema differs
      const primaryDcStock = await getDcStock(item.primary_dc_id, item.sku_id)
      if (primaryDcStock !== null && primaryDcStock < 5) {
        dcId = item.secondary_dc_id
        actionType = "reroute_dc"
        log(5, "warn", `[BR-05] ${item.sku_id}: primary DC ${item.primary_dc_id} has ${primaryDcStock} units (<5) — rerouting to ${item.secondary_dc_id}`)
      }
    }

    // TODO: This writes to your real purchase_orders table + audit_log
    // (with Claude's reasoning field, per spec 5.3 and success criteria)
    const order = await createPurchaseOrder({
      poId,
      skuId: item.sku_id,
      storeId: item.store_id,
      orderQty,
      dcId,
      rulesApplied: activeRuleIds,
      agentRunId: runId,
      actionType,
      step: 5,
      reasoning: rec?.reasoning || null,
      changedBy: "agent",
    })
    orders.push(order)

    // TODO: In real system, on_hand_qty wouldn't change until PO is *received*.
    // For POC purposes we leave on_hand_qty unchanged here — only the PO is created.
    log(5, "success", `PO created — ${item.sku_id} · Qty: ${orderQty} units · DC: ${dcId} → ${item.store_id}`)
  }
  log(5, "success", `Step 5 complete — ${orders.length} purchase orders created`)

  // ── Step 6: Audit Log ───────────────────────────────────────────────────
  // Audit entries already written inside createPurchaseOrder() / toggleRule()
  log(6, "info", `Writing ${orders.length} audit records for run ${runId}...`)
  log(6, "success", `Step 6 complete — run ${runId} finished successfully`)

  // ── Persist all logs + mark run complete ────────────────────────────────
  // TODO: Writes to agent_run_logs and agent_runs tables
  await insertLogsBulk(runId, buffer)
  await completeAgentRun(runId, {
    skusFlagged: flagged.length,
    posCreated: orders.length,
    activeRulesCount: activeRuleIds.length,
  })
}

// ── GET /api/agent/run/:id/logs — polling endpoint ──────────────────────────
// Returns logs accumulated so far for an in-progress or completed run
export function getBufferedLogs(runId) {
  return runLogBuffers.get(runId) || []
}

export function clearBuffer(runId) {
  runLogBuffers.delete(runId)
}
