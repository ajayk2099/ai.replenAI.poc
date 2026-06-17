// ============================================================================
// Orders Controller — FUTURE PURPOSE (per spec Section 6, "Orders view (future)")
// TODO: This is a placeholder. Per spec 7. "(Future) Orders" screen is out of
//       scope for the current POC phase. Endpoints are wired to the database
//       so they work today, but no frontend tab consumes them yet.
// ============================================================================
import { getAllOrders, createPurchaseOrder } from "../db/ordersQueries.js"

// GET /api/orders
// Returns all replenishment orders with status (for future Orders tab —
// filter by store/SKU/date range per spec 7, not implemented in POC UI)
// TODO: Reads from "purchase_orders" table — replace table name if different
export async function getOrders(req, res) {
  try {
    const orders = await getAllOrders()
    res.json({ orders, count: orders.length })
  } catch (err) {
    console.error("getOrders error:", err)
    res.status(500).json({ error: "Failed to fetch orders" })
  }
}

// POST /api/orders
// Creates a manual PO, bypassing the agent (per spec 6: "Admin override (future)")
// TODO: This is a placeholder for the future admin-override workflow.
//       No authentication/authorization is applied yet (out of scope for POC).
// Body: { sku_id, store_id, order_qty, dc_id, rules_applied? }
export async function postOrder(req, res) {
  try {
    const { sku_id, store_id, order_qty, dc_id, rules_applied } = req.body

    if (!sku_id || !store_id || !order_qty || !dc_id) {
      return res.status(400).json({
        error: "Missing required fields: sku_id, store_id, order_qty, dc_id",
      })
    }

    const poId = "PO-" + Math.random().toString(36).substr(2, 6).toUpperCase()

    // TODO: agent_run_id is null for manual POs — adjust schema/constraint if
    //       you want a dedicated "manual" marker instead of NULL
    const order = await createPurchaseOrder({
      poId,
      skuId: sku_id,
      storeId: store_id,
      orderQty: order_qty,
      dcId: dc_id,
      rulesApplied: rules_applied || [],
      agentRunId: null,
      actionType: "create_po",
      step: 0, // out-of-band manual action, not part of the 6-step loop
      reasoning: "Manually created via admin override (POST /api/orders)",
      changedBy: "user",
    })

    res.status(201).json(order)
  } catch (err) {
    console.error("postOrder error:", err)
    res.status(500).json({ error: "Failed to create order" })
  }
}
