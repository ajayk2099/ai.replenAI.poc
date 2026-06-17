// ============================================================================
// Purchase Orders + Agent Runs + Logs data access layer
// TODO: Table names "purchase_orders", "agent_runs", "agent_run_logs"
//       — replace if your schema uses different names
// ============================================================================
import { pool } from "../config/db.js"

// ─── Agent Runs ──────────────────────────────────────────────────────────

export async function createAgentRun(runId) {
  const { rows } = await pool.query(
    `INSERT INTO agent_runs (run_id, status, started_at)
     VALUES ($1, 'running', NOW())
     RETURNING *`,
    [runId]
  )
  return rows[0]
}

export async function completeAgentRun(runId, { skusFlagged, posCreated, activeRulesCount }) {
  const { rows } = await pool.query(
    `UPDATE agent_runs
     SET status = 'completed',
         skus_flagged = $1,
         pos_created = $2,
         active_rules_count = $3,
         completed_at = NOW()
     WHERE run_id = $4
     RETURNING *`,
    [skusFlagged, posCreated, activeRulesCount, runId]
  )
  return rows[0]
}

export async function getAgentRun(runId) {
  const { rows } = await pool.query(
    `SELECT * FROM agent_runs WHERE run_id = $1`,
    [runId]
  )
  return rows[0] || null
}

// ─── Agent Run Logs ──────────────────────────────────────────────────────

export async function insertLog(runId, step, logType, message) {
  await pool.query(
    `INSERT INTO agent_run_logs (run_id, step, log_type, message)
     VALUES ($1, $2, $3, $4)`,
    [runId, step, logType, message]
  )
}

// Bulk insert for performance
export async function insertLogsBulk(runId, logs) {
  if (!logs.length) return
  const values = []
  const placeholders = logs.map((log, i) => {
    const base = i * 4
    values.push(runId, log.step, log.type, log.text)
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`
  }).join(", ")

  await pool.query(
    `INSERT INTO agent_run_logs (run_id, step, log_type, message) VALUES ${placeholders}`,
    values
  )
}

// Used by GET /api/agent/run/:id/logs — for polling/streaming
export async function getLogsForRun(runId, sinceId = 0) {
  const { rows } = await pool.query(
    `SELECT id, step, log_type AS type, message AS text, created_at
     FROM agent_run_logs
     WHERE run_id = $1 AND id > $2
     ORDER BY id ASC`,
    [runId, sinceId]
  )
  return rows
}

// ─── Purchase Orders ─────────────────────────────────────────────────────

export async function createPurchaseOrder({ poId, skuId, storeId, orderQty, dcId, rulesApplied, agentRunId, actionType = "create_po", step = 5, reasoning = null, changedBy = "agent" }) {
  const { rows } = await pool.query(
    `INSERT INTO purchase_orders (po_id, sku_id, store_id, order_qty, status, dc_id, rules_applied, agent_run_id)
     VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7)
     RETURNING *`,
    [poId, skuId, storeId, orderQty, dcId, rulesApplied, agentRunId]
  )

  // Audit log entry — spec 5.3: agent_run_id, step, sku_id, action_type,
  // action_detail, rules_applied, reasoning, timestamp
  await pool.query(
    `INSERT INTO audit_log (agent_run_id, step, sku_id, action_type, action_detail, rules_applied, reasoning, changed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      agentRunId,
      step,
      skuId,
      actionType,
      JSON.stringify(rows[0]),
      JSON.stringify(rulesApplied || []),
      reasoning,
      changedBy,
    ]
  )

  return rows[0]
}

export async function getOrdersByRun(runId) {
  const { rows } = await pool.query(
    `SELECT * FROM purchase_orders WHERE agent_run_id = $1 ORDER BY created_at`,
    [runId]
  )
  return rows
}

export async function getAllOrders() {
  const { rows } = await pool.query(
    `SELECT * FROM purchase_orders ORDER BY created_at DESC LIMIT 50`
  )
  return rows
}

// ── BR-04: Stale PO Resubmit ─────────────────────────────────────────────
// Find pending POs older than `maxAgeDays` with no supplier confirmation
// TODO: Replace table name "purchase_orders" if your schema differs
export async function findStalePOs(maxAgeDays = 14) {
  const { rows } = await pool.query(
    `SELECT * FROM purchase_orders
     WHERE status = 'pending'
       AND confirmed_at IS NULL
       AND created_at < NOW() - INTERVAL '1 day' * $1`,
    [maxAgeDays]
  )
  return rows
}

// Cancel a stale PO (BR-04 step 1: cancel)
export async function cancelPO(poId) {
  const { rows } = await pool.query(
    `UPDATE purchase_orders SET status = 'cancelled' WHERE po_id = $1 RETURNING *`,
    [poId]
  )
  return rows[0] || null
}

// Used by GET /api/inventory/:skuId/:storeId — PO history for a SKU (spec 6)
export async function getOrdersBySku(skuId, storeId) {
  const { rows } = await pool.query(
    `SELECT * FROM purchase_orders WHERE sku_id = $1 AND store_id = $2 ORDER BY created_at DESC`,
    [skuId, storeId]
  )
  return rows
}
