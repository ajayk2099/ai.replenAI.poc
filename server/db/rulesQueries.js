// ============================================================================
// Business Rules data access layer
// TODO: Table name "business_rules" — replace if your schema uses a different name
// ============================================================================
import { pool } from "../config/db.js"

// ── Get all rules ─────────────────────────────────────────────────────────
export async function getAllRules() {
  const { rows } = await pool.query(
    `SELECT id, name, description, is_active, version, updated_by, updated_at
     FROM business_rules
     ORDER BY id`
  )
  return rows
}

// ── Get only active rules (used by agent Step 3: Apply Business Rules) ─────
export async function getActiveRules() {
  const { rows } = await pool.query(
    `SELECT id, name, description FROM business_rules WHERE is_active = TRUE ORDER BY id`
  )
  return rows
}

// ── Get single rule by ID ────────────────────────────────────────────────
export async function getRuleById(ruleId) {
  const { rows } = await pool.query(
    `SELECT * FROM business_rules WHERE id = $1`,
    [ruleId]
  )
  return rows[0] || null
}

// ── Toggle a rule ON/OFF — increments version, updates audit fields ─────────
// Called from: PATCH /api/rules/:id
export async function toggleRule(ruleId, updatedBy = "user") {
  // Step 1: fetch current state (for audit "old_value")
  const current = await getRuleById(ruleId)
  if (!current) return null

  const newActive = !current.is_active

  // Step 2: update the rule row
  const { rows } = await pool.query(
    `UPDATE business_rules
     SET is_active = $1,
         version = version + 1,
         updated_by = $2,
         updated_at = NOW()
     WHERE id = $3
     RETURNING id, name, description, is_active, version, updated_by, updated_at`,
    [newActive, updatedBy, ruleId]
  )

  const updated = rows[0]

  // Step 3: write to audit_log (spec 5.3 schema — step 0 = out-of-band UI action)
  await pool.query(
    `INSERT INTO audit_log (agent_run_id, step, sku_id, action_type, action_detail, rules_applied, reasoning, changed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      null,
      0,
      null,
      "toggle_rule",
      JSON.stringify({
        rule_id: ruleId,
        old_is_active: current.is_active,
        new_is_active: updated.is_active,
        old_version: current.version,
        new_version: updated.version,
      }),
      JSON.stringify([ruleId]),
      `Rule ${ruleId} (${updated.name}) toggled ${updated.is_active ? "ON" : "OFF"} by ${updatedBy}`,
      updatedBy,
    ]
  )

  return updated
}

// ── Update a rule's description / config (future use) ───────────────────────
export async function updateRule(ruleId, { name, description }, updatedBy = "user") {
  const current = await getRuleById(ruleId)
  if (!current) return null

  const { rows } = await pool.query(
    `UPDATE business_rules
     SET name = COALESCE($1, name),
         description = COALESCE($2, description),
         version = version + 1,
         updated_by = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [name, description, updatedBy, ruleId]
  )

  const updated = rows[0]

  await pool.query(
    `INSERT INTO audit_log (agent_run_id, step, sku_id, action_type, action_detail, rules_applied, reasoning, changed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      null,
      0,
      null,
      "update_rule",
      JSON.stringify({ rule_id: ruleId, old: current, new: updated }),
      JSON.stringify([ruleId]),
      `Rule ${ruleId} updated by ${updatedBy}`,
      updatedBy,
    ]
  )

  return updated
}
