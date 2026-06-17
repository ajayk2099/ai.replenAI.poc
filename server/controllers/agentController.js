// ============================================================================
// Agent Controller
// TODO: Endpoint base path /api/agent — adjust if your API uses a prefix
// ============================================================================
import { startAgentRun, getBufferedLogs } from "../services/agentService.js"
import { getAgentRun } from "../db/ordersQueries.js"
import { getOrdersByRun } from "../db/ordersQueries.js"

// POST /api/agent/run
// Starts a new agent run asynchronously. Returns run_id immediately.
// Client should poll GET /api/agent/run/:id/logs every ~800ms.
// Response shape per spec 6.1: run_id, status='started', skus_flagged, rules_active
export async function postAgentRun(req, res) {
  try {
    const { runId, skusFlagged, rulesActive } = await startAgentRun()
    res.status(202).json({
      run_id: runId,
      status: "started",
      skus_flagged: skusFlagged,
      rules_active: rulesActive,
    })
  } catch (err) {
    console.error("postAgentRun error:", err)
    res.status(500).json({ error: "Failed to start agent run" })
  }
}

// GET /api/agent/run/:id/logs
// Returns logs accumulated so far + run status + orders (once completed)
export async function getAgentRunLogs(req, res) {
  try {
    const { id } = req.params

    const run = await getAgentRun(id)
    if (!run) return res.status(404).json({ error: "Run not found" })

    const logs = getBufferedLogs(id)
    const response = {
      run_id: id,
      status: run.status,
      logs,
    }

    if (run.status === "completed") {
      response.skus_flagged = run.skus_flagged
      response.pos_created = run.pos_created
      response.active_rules_count = run.active_rules_count
      response.orders = await getOrdersByRun(id)
    }

    res.json(response)
  } catch (err) {
    console.error("getAgentRunLogs error:", err)
    res.status(500).json({ error: "Failed to fetch run logs" })
  }
}
