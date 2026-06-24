// ============================================================================
// Shared AI prompt + deterministic fallback logic
// Used by every provider (claudeService.js, azureOpenAIService.js, future
// providers) so the prompt and the no-AI math live in exactly one place.
// ============================================================================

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

// ── Build the prompt sent to any LLM for a single flagged SKU ───────────────
// Shared verbatim across providers so swapping providers never changes the
// reasoning task itself — only which model answers it.
export function buildAgentPrompt(item, activeRules) {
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

// ── Parse a raw LLM text response into the standard recommendation shape ────
// Strips markdown fences defensively, throws if JSON is malformed so the
// calling provider can decide how to handle the failure (fallback, retry, etc).
export function parseAgentResponse(rawText, source) {
  const cleaned = rawText.replace(/```json|```/g, "").trim()
  const parsed = JSON.parse(cleaned) // throws on malformed JSON — caller catches

  return {
    rootCause: parsed.rootCause,
    orderQty: parsed.orderQty,
    action: parsed.action,
    urgency: parsed.urgency,
    reasoning: parsed.reasoning,
    source,
  }
}

// ── Deterministic recommendation (no LLM call) ────────────────────────────────
// Used directly when AGENT_PROVIDER=deterministic, and internally as the
// error-path fallback when any AI provider call fails for any reason.
export function getDeterministicRecommendation(item, activeRules, reason = "deterministic_mode") {
  const activeRuleIds = activeRules.map(r => r.id)
  const poAge = item.last_replen_order_date
    ? Math.floor((Date.now() - new Date(item.last_replen_order_date)) / 86400000)
    : null

  const rootCause = !item.last_replen_order_date ? "NO_PO"
    : poAge > 14 ? "STALE_PO"
    : item.on_hand_qty < 5 ? "DC_LOCK"
    : "VELOCITY_GAP"

  const reasonText = reason === "deterministic_mode"
    ? "AGENT_PROVIDER=deterministic — no AI call made, BR-01/BR-02 formula used directly"
    : `Fallback calculation used (${reason}) — AI provider call did not return a usable result`

  return {
    rootCause,
    orderQty: calcOrderQtyFallback(item, activeRuleIds),
    action: item.last_replen_order_date === null ? "create_po" : "resubmit_po",
    urgency: item.status === "oos" ? "HIGH" : item.status === "critical" ? "MEDIUM" : "LOW",
    reasoning: `${reasonText}. ` +
      `BR-01 ${activeRuleIds.includes("BR-01") ? "applied" : "not applied"}, ` +
      `BR-02 ${activeRuleIds.includes("BR-02") ? "applied" : "not applied"}.`,
    source: reason === "deterministic_mode" ? "deterministic" : "fallback",
  }
}
