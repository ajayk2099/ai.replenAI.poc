// ============================================================================
// Claude API Service — used in Agent Step 4 (Generate Fix Actions)
// TODO: Set ANTHROPIC_API_KEY in your .env file
// Docs: https://docs.claude.com/en/api/messages
//
// NOTE: Spec 9.2 suggests `npm install @anthropic-ai/sdk`. This service uses
// native fetch() instead (no extra dependency, Node 18+ has fetch built in).
// Behavior is equivalent. To use the official SDK instead, replace the
// fetch() block below with:
//   import Anthropic from "@anthropic-ai/sdk"
//   const anthropic = new Anthropic({ apiKey: API_KEY })
//   const msg = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 500, messages: [...] })
// ============================================================================
import dotenv from "dotenv"
dotenv.config()

const CLAUDE_API_URL = process.env.CLAUDE_API_URL || "https://api.anthropic.com/v1/messages"
const CLAUDE_MODEL   = process.env.CLAUDE_MODEL   || "claude-sonnet-4-20250514"
const API_KEY        = process.env.ANTHROPIC_API_KEY || "REPLACE_WITH_YOUR_ANTHROPIC_API_KEY"

// ── Calculate order qty deterministically ────────────────────────────────────
// Respects BR-01 (Safety Stock Floor) and BR-02 (Lead Time Buffer) toggles so
// that disabling either rule visibly changes order quantities in the next run
// (spec 10, success criterion #7).
//
// BR-01 active: orderQty = max(0, (safetyStock x 2) - onHand) + (avgDailySales x leadTimeDays)
// BR-01 inactive: orderQty = max(0, safetyStock - onHand)  [simple top-up, no 2x floor/velocity]
// BR-02 active: leadTimeDays = baseLeadTimeDays + 2 (buffer)
// BR-02 inactive: leadTimeDays = baseLeadTimeDays
export function calcOrderQtyFallback(item, activeRuleIds = [], baseLeadTimeDays = 7) {
  const br01 = activeRuleIds.includes("BR-01")
  const br02 = activeRuleIds.includes("BR-02")
  const leadTimeDays = br02 ? baseLeadTimeDays + 2 : baseLeadTimeDays

  if (!br01) {
    // Simple restock to safety stock level, no 2x floor and no velocity term
    return Math.max(0, item.safety_stock_qty - item.on_hand_qty)
  }

  return Math.max(0, (item.safety_stock_qty * 2) - item.on_hand_qty)
    + Math.round(item.avg_daily_sales * leadTimeDays)
}

// ── Build the prompt sent to Claude for a single flagged SKU ────────────────
function buildPrompt(item, activeRules) {
  return `You are a retail replenishment analyst AI agent.

Given the following SKU data and active business rules, determine the recommended
replenishment action. Respond with ONLY a valid JSON object — no markdown fences,
no explanation text, just the raw JSON.

SKU DATA:
${JSON.stringify(item, null, 2)}

ACTIVE BUSINESS RULES:
${JSON.stringify(activeRules, null, 2)}

Required JSON output shape:
{
  "rootCause": "NO_PO | STALE_PO | DC_LOCK | VELOCITY_GAP",
  "orderQty": <integer>,
  "action": "create_po | resubmit_po | escalate",
  "urgency": "HIGH | MEDIUM | LOW",
  "reasoning": "<one sentence explanation>"
}`
}

// ── Call Claude API for one SKU's action plan ────────────────────────────────
// Returns parsed JSON, or fallback object on failure
export async function getAgentRecommendation(item, activeRules) {
  // TODO: Remove this guard once ANTHROPIC_API_KEY is set in .env
  if (!API_KEY || API_KEY.startsWith("REPLACE_")) {
    return fallbackRecommendation(item, activeRules, "no_api_key")
  }

  try {
    const response = await fetch(CLAUDE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 500,
        messages: [
          { role: "user", content: buildPrompt(item, activeRules) }
        ],
      }),
    })

    if (!response.ok) {
      console.error(`Claude API error: ${response.status} ${response.statusText}`)
      return fallbackRecommendation(item, activeRules, "api_error")
    }

    const data = await response.json()
    const textBlock = data.content?.find(b => b.type === "text")
    if (!textBlock) return fallbackRecommendation(item, activeRules, "no_text_block")

    // Strip markdown fences if Claude wraps the JSON anyway
    const cleaned = textBlock.text.replace(/```json|```/g, "").trim()
    const parsed = JSON.parse(cleaned)

    return {
      rootCause: parsed.rootCause,
      orderQty: parsed.orderQty,
      action: parsed.action,
      urgency: parsed.urgency,
      reasoning: parsed.reasoning,
      source: "claude_api",
    }
  } catch (err) {
    console.error("Claude API call failed:", err.message)
    return fallbackRecommendation(item, activeRules, "exception")
  }
}

// ── Deterministic fallback (no LLM call) ─────────────────────────────────────
function fallbackRecommendation(item, activeRules, reason) {
  const activeRuleIds = activeRules.map(r => r.id)
  const poAge = item.last_replen_order_date
    ? Math.floor((Date.now() - new Date(item.last_replen_order_date)) / 86400000)
    : null

  const rootCause = !item.last_replen_order_date ? "NO_PO"
    : poAge > 14 ? "STALE_PO"
    : item.on_hand_qty < 5 ? "DC_LOCK"
    : "VELOCITY_GAP"

  return {
    rootCause,
    orderQty: calcOrderQtyFallback(item, activeRuleIds),
    action: item.last_replen_order_date === null ? "create_po" : "resubmit_po",
    urgency: item.status === "oos" ? "HIGH" : item.status === "critical" ? "MEDIUM" : "LOW",
    reasoning: `Fallback calculation used (${reason}) — Claude API not called. ` +
      `BR-01 ${activeRuleIds.includes("BR-01") ? "applied" : "not applied"}, ` +
      `BR-02 ${activeRuleIds.includes("BR-02") ? "applied" : "not applied"}.`,
    source: "fallback",
  }
}
