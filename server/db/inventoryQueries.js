// ============================================================================
// Inventory data access layer
// TODO: Table name "inventory" — replace if your schema uses a different name
// ============================================================================
import { pool } from "../config/db.js"

// ── Get all inventory items (with optional status filter) ───────────────────
export async function getAllInventory(statusFilter = null) {
  let query = `
    SELECT
      sku_id, sku_name, store_id, on_hand_qty, safety_stock_qty,
      avg_daily_sales, last_replen_order_date, status,
      primary_dc_id, secondary_dc_id, updated_at
    FROM inventory
  `
  const params = []

  if (statusFilter) {
    query += ` WHERE status = $1`
    params.push(statusFilter)
  }

  query += ` ORDER BY
    CASE status
      WHEN 'oos' THEN 1
      WHEN 'critical' THEN 2
      WHEN 'at-risk' THEN 3
      ELSE 4
    END, sku_id`

  const { rows } = await pool.query(query, params)
  return rows
}

// ── Get a single inventory item by SKU + store ───────────────────────────────
export async function getInventoryBySku(skuId, storeId) {
  const { rows } = await pool.query(
    `SELECT * FROM inventory WHERE sku_id = $1 AND store_id = $2`,
    [skuId, storeId]
  )
  return rows[0] || null
}

// ── Update inventory on_hand_qty + status after agent execution ─────────────
export async function updateInventoryAfterOrder(skuId, storeId, newOnHand, newStatus, lastOrderDate) {
  const { rows } = await pool.query(
    `UPDATE inventory
     SET on_hand_qty = $1,
         status = $2,
         last_replen_order_date = $3,
         updated_at = NOW()
     WHERE sku_id = $4 AND store_id = $5
     RETURNING *`,
    [newOnHand, newStatus, lastOrderDate, skuId, storeId]
  )
  return rows[0] || null
}

// ── Get items below safety stock (used by agent Step 1: Scan Signals) ───────
export async function getFlaggedInventory() {
  const { rows } = await pool.query(
    `SELECT * FROM inventory WHERE status != 'ok' ORDER BY
       CASE status WHEN 'oos' THEN 1 WHEN 'critical' THEN 2 ELSE 3 END`
  )
  return rows
}

// ── Get DC stock level for a SKU (used by BR-05: DC Substitution) ───────────
// TODO: Replace table name "dc_inventory" if your DB uses a different name
export async function getDcStock(dcId, skuId) {
  const { rows } = await pool.query(
    `SELECT available_qty FROM dc_inventory WHERE dc_id = $1 AND sku_id = $2`,
    [dcId, skuId]
  )
  return rows[0]?.available_qty ?? null
}

// ── Recalculate status based on on_hand vs safety_stock (BR-01 / BR-06) ─────
export function computeStatus(onHand, safetyStock) {
  if (onHand === 0) return "oos"
  if (onHand < safetyStock * 0.5) return "critical"
  if (onHand < safetyStock) return "at-risk"
  return "ok"
}
