// ─── Mock Inventory ──────────────────────────────────────────────────────────
// TODO: Replace with GET /api/inventory
export const MOCK_INVENTORY = [
  {
    sku_id: "SKU-1042", sku_name: "High-Flow Cold Air Intake Kit",
    store_id: "Store #1042", on_hand_qty: 0, safety_stock_qty: 24,
    avg_daily_sales: 18.4, last_replen_order_date: null,
    status: "oos", primary_dc_id: "DC-NORTH", secondary_dc_id: "DC-EAST",
  },
  {
    sku_id: "SKU-2187", sku_name: "Ceramic Brake Pad Set",
    store_id: "Store #1042", on_hand_qty: 6, safety_stock_qty: 30,
    avg_daily_sales: 12.1, last_replen_order_date: "2026-05-22",
    status: "oos", primary_dc_id: "DC-NORTH", secondary_dc_id: "DC-WEST",
  },
  {
    sku_id: "SKU-3301", sku_name: "Billet Aluminum Throttle Body",
    store_id: "Store #2089", on_hand_qty: 14, safety_stock_qty: 36,
    avg_daily_sales: 22.0, last_replen_order_date: "2026-05-28",
    status: "critical", primary_dc_id: "DC-EAST", secondary_dc_id: "DC-SOUTH",
  },
  {
    sku_id: "SKU-4450", sku_name: "Stainless Steel Performance Exhaust",
    store_id: "Store #2089", on_hand_qty: 9, safety_stock_qty: 20,
    avg_daily_sales: 9.5, last_replen_order_date: "2026-06-01",
    status: "critical", primary_dc_id: "DC-EAST", secondary_dc_id: "DC-NORTH",
  },
  {
    sku_id: "SKU-5512", sku_name: "Premium Multi-Viscosity Synthetic Oil",
    store_id: "Store #3317", on_hand_qty: 22, safety_stock_qty: 40,
    avg_daily_sales: 14.8, last_replen_order_date: "2026-06-05",
    status: "critical", primary_dc_id: "DC-WEST", secondary_dc_id: "DC-SOUTH",
  },
  {
    sku_id: "SKU-6634", sku_name: "OEM-Style LED Headlight Assembly",
    store_id: "Store #1042", on_hand_qty: 35, safety_stock_qty: 50,
    avg_daily_sales: 16.2, last_replen_order_date: "2026-06-07",
    status: "at-risk", primary_dc_id: "DC-NORTH", secondary_dc_id: "DC-EAST",
  },
  {
    sku_id: "SKU-7720", sku_name: "Heavy-Duty Battery Cable Kit",
    store_id: "Store #2089", on_hand_qty: 28, safety_stock_qty: 35,
    avg_daily_sales: 8.3, last_replen_order_date: "2026-06-08",
    status: "at-risk", primary_dc_id: "DC-SOUTH", secondary_dc_id: "DC-WEST",
  },
  {
    sku_id: "SKU-8891", sku_name: "Turbocharger Intercooler Core",
    store_id: "Store #3317", on_hand_qty: 44, safety_stock_qty: 48,
    avg_daily_sales: 11.7, last_replen_order_date: "2026-06-09",
    status: "at-risk", primary_dc_id: "DC-WEST", secondary_dc_id: "DC-NORTH",
  },
  {
    sku_id: "SKU-9003", sku_name: "High-Performance Ignition Coil Pack",
    store_id: "Store #3317", on_hand_qty: 80, safety_stock_qty: 30,
    avg_daily_sales: 5.2, last_replen_order_date: "2026-06-10",
    status: "ok", primary_dc_id: "DC-SOUTH", secondary_dc_id: "DC-EAST",
  },
  {
    sku_id: "SKU-0115", sku_name: "Performance Ceramic Clutch Kit",
    store_id: "Store #1042", on_hand_qty: 55, safety_stock_qty: 20,
    avg_daily_sales: 4.1, last_replen_order_date: "2026-06-09",
    status: "ok", primary_dc_id: "DC-NORTH", secondary_dc_id: "DC-SOUTH",
  },
]

// ─── Mock Business Rules ──────────────────────────────────────────────────────
// TODO: Replace with GET /api/rules
export const MOCK_RULES = [
  {
    id: "BR-01", name: "Safety Stock Floor", is_active: true, version: 1,
    updated_by: "system", updated_at: "2026-06-01",
    description: "Minimum order qty must restore on-hand to 2× safety stock. Formula: orderQty = max(0, (safetyStock × 2) − onHand) + (avgDailySales × leadTimeDays)",
  },
  {
    id: "BR-02", name: "Lead Time Buffer", is_active: true, version: 1,
    updated_by: "system", updated_at: "2026-06-01",
    description: "Add 2 calendar days to all supplier lead times to account for variability. Applied at order quantity calculation time.",
  },
  {
    id: "BR-03", name: "OOS Priority Allocation", is_active: true, version: 2,
    updated_by: "maggie.singh", updated_at: "2026-06-05",
    description: "Items with status = 'oos' receive priority in DC allocation queue over 'critical' and 'at-risk' items.",
  },
  {
    id: "BR-04", name: "Stale PO Resubmit", is_active: false, version: 1,
    updated_by: "system", updated_at: "2026-06-01",
    description: "Cancel and resubmit any PO older than 14 days with no supplier confirmation. Log original PO ID in audit trail.",
  },
  {
    id: "BR-05", name: "DC Substitution", is_active: true, version: 1,
    updated_by: "system", updated_at: "2026-06-01",
    description: "If primary DC has <5 units of the SKU, automatically route to secondary DC. Requires secondaryDcId in store config.",
  },
  {
    id: "BR-06", name: "Velocity Recalculation", is_active: true, version: 3,
    updated_by: "maggie.singh", updated_at: "2026-06-08",
    description: "Recalculate avgDailySales using last 14 days of sales data before determining order quantity (not stored average).",
  },
]

// ─── Agent Steps ──────────────────────────────────────────────────────────────
export const AGENT_STEPS = [
  { id: 1, name: "Scan Signals",        desc: "Query inventory below safety stock" },
  { id: 2, name: "Diagnose Root Cause", desc: "Classify issue type per SKU" },
  { id: 3, name: "Apply Business Rules",desc: "Filter actions per active rules" },
  { id: 4, name: "Generate Fix Actions",desc: "AI reasoning via Claude API" },
  { id: 5, name: "Execute Actions",     desc: "Create POs, update allocations" },
  { id: 6, name: "Audit Log",           desc: "Write all actions to audit table" },
]

// ─── Status colour tokens ─────────────────────────────────────────────────────
export const STATUS_COLORS = {
  oos:      { bg: "#FCEBEB", text: "#A32D2D", border: "#F09595" },
  critical: { bg: "#FAEEDA", text: "#854F0B", border: "#EF9F27" },
  "at-risk":{ bg: "#E6F1FB", text: "#185FA5", border: "#85B7EB" },
  ok:       { bg: "#EAF3DE", text: "#3B6D11", border: "#97C459" },
}
