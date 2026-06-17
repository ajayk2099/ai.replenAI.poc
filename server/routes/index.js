// ============================================================================
// API Routes
// TODO: Mount path — currently mounted at /api in server.js
// ============================================================================
import express from "express"
import { getInventory, getInventoryItem } from "../controllers/inventoryController.js"
import { getRules, getRule, patchRule, putRule } from "../controllers/rulesController.js"
import { postAgentRun, getAgentRunLogs } from "../controllers/agentController.js"
import { getOrders, postOrder } from "../controllers/ordersController.js"

const router = express.Router()

// ── Inventory ──────────────────────────────────────────────────────────────
// TODO: GET /api/inventory          -> SELECT * FROM inventory
router.get("/inventory", getInventory)
router.get("/inventory/:skuId/:storeId", getInventoryItem)

// ── Business Rules ─────────────────────────────────────────────────────────
// TODO: GET   /api/rules             -> SELECT * FROM business_rules
// TODO: PATCH /api/rules/:id         -> UPDATE business_rules SET is_active = ...
router.get("/rules", getRules)
router.get("/rules/:id", getRule)
router.patch("/rules/:id", patchRule)
router.put("/rules/:id", putRule)

// ── Agent ───────────────────────────────────────────────────────────────────
// TODO: POST /api/agent/run          -> starts 6-step agent loop (async)
// TODO: GET  /api/agent/run/:id/logs -> poll for streaming logs
router.post("/agent/run", postAgentRun)
router.get("/agent/run/:id/logs", getAgentRunLogs)

// ── Orders (FUTURE — per spec Section 6/7, "(Future) Orders" tab) ────────────
// TODO: Not consumed by any frontend tab in this POC. Wired to DB for
//       forward-compatibility — see ordersController.js for details.
router.get("/orders", getOrders)
router.post("/orders", postOrder)

export default router
