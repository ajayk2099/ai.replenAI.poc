// ============================================================================
// Inventory Controller
// TODO: Endpoint base path /api/inventory — adjust if your API uses a prefix
// ============================================================================
import { getAllInventory, getInventoryBySku } from "../db/inventoryQueries.js"
import { getOrdersBySku } from "../db/ordersQueries.js"

// GET /api/inventory
// GET /api/inventory?status=oos
export async function getInventory(req, res) {
  try {
    const { status } = req.query
    const items = await getAllInventory(status || null)
    res.json({ items, count: items.length })
  } catch (err) {
    console.error("getInventory error:", err)
    res.status(500).json({ error: "Failed to fetch inventory" })
  }
}

// GET /api/inventory/:skuId/:storeId
// Returns single SKU detail INCLUDING PO history (spec 6: "Returns single SKU
// detail including PO history" — used by Dashboard card expand)
export async function getInventoryItem(req, res) {
  try {
    const { skuId, storeId } = req.params
    const item = await getInventoryBySku(skuId, storeId)
    if (!item) return res.status(404).json({ error: "Item not found" })

    const poHistory = await getOrdersBySku(skuId, storeId)
    res.json({ ...item, po_history: poHistory })
  } catch (err) {
    console.error("getInventoryItem error:", err)
    res.status(500).json({ error: "Failed to fetch item" })
  }
}
