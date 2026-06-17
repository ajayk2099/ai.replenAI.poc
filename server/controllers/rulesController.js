// ============================================================================
// Business Rules Controller
// TODO: Endpoint base path /api/rules — adjust if your API uses a prefix
// ============================================================================
import { getAllRules, getRuleById, toggleRule, updateRule } from "../db/rulesQueries.js"

// GET /api/rules
export async function getRules(req, res) {
  try {
    const rules = await getAllRules()
    res.json({ rules, count: rules.length })
  } catch (err) {
    console.error("getRules error:", err)
    res.status(500).json({ error: "Failed to fetch rules" })
  }
}

// GET /api/rules/:id
export async function getRule(req, res) {
  try {
    const rule = await getRuleById(req.params.id)
    if (!rule) return res.status(404).json({ error: "Rule not found" })
    res.json(rule)
  } catch (err) {
    console.error("getRule error:", err)
    res.status(500).json({ error: "Failed to fetch rule" })
  }
}

// PATCH /api/rules/:id
// Body: { is_active: boolean }  → toggles the rule and writes to audit_log
// TODO: Replace "user" with actual authenticated user ID once auth is added
export async function patchRule(req, res) {
  try {
    const { id } = req.params
    const updatedBy = req.body.updated_by || "user"

    const updated = await toggleRule(id, updatedBy)
    if (!updated) return res.status(404).json({ error: "Rule not found" })

    res.json(updated)
  } catch (err) {
    console.error("patchRule error:", err)
    res.status(500).json({ error: "Failed to update rule" })
  }
}

// PUT /api/rules/:id — update name/description (future use)
export async function putRule(req, res) {
  try {
    const { id } = req.params
    const { name, description, updated_by } = req.body

    const updated = await updateRule(id, { name, description }, updated_by || "user")
    if (!updated) return res.status(404).json({ error: "Rule not found" })

    res.json(updated)
  } catch (err) {
    console.error("putRule error:", err)
    res.status(500).json({ error: "Failed to update rule" })
  }
}
