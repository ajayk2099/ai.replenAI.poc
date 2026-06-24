// ============================================================================
// Anthropic Claude Provider — used when AGENT_PROVIDER=claude
// TODO: Set ANTHROPIC_API_KEY and CLAUDE_MODEL in server/.env
// Docs: https://docs.claude.com/en/api/messages
//
// NOTE: Uses native fetch() (Node 18+) instead of @anthropic-ai/sdk — no
// extra dependency, same behavior. To use the official SDK instead:
//   import Anthropic from "@anthropic-ai/sdk"
//   const anthropic = new Anthropic({ apiKey: API_KEY })
//   const msg = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 500, messages: [...] })
// ============================================================================
import { buildAgentPrompt, parseAgentResponse, getDeterministicRecommendation } from "./aiPromptShared.js"

const CLAUDE_API_URL = process.env.CLAUDE_API_URL || "https://api.anthropic.com/v1/messages"
const CLAUDE_MODEL   = process.env.CLAUDE_MODEL   || "claude-sonnet-4-20250514"
const API_KEY         = process.env.ANTHROPIC_API_KEY || ""

// ── Call Claude API for one SKU's action plan ────────────────────────────────
// Returns the standard recommendation shape, or a deterministic fallback on
// any failure (missing key, network error, malformed response).
export async function getClaudeRecommendation(item, activeRules) {
  // TODO: Remove this guard once ANTHROPIC_API_KEY is set in .env
  if (!API_KEY) {
    console.warn("[claudeService] ANTHROPIC_API_KEY not set — using deterministic fallback")
    return getDeterministicRecommendation(item, activeRules, "no_api_key")
  }

  try {
    const response = await fetch(CLAUDE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,           // TODO: never log this header — key stays server-side only
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 500,
        messages: [
          { role: "user", content: buildAgentPrompt(item, activeRules) }
        ],
      }),
    })

    if (!response.ok) {
      console.error(`[claudeService] API error: ${response.status} ${response.statusText}`)
      return getDeterministicRecommendation(item, activeRules, "api_error")
    }

    const data = await response.json()
    const textBlock = data.content?.find(b => b.type === "text")
    if (!textBlock) return getDeterministicRecommendation(item, activeRules, "no_text_block")

    return parseAgentResponse(textBlock.text, `claude:${CLAUDE_MODEL}`)
  } catch (err) {
    console.error("[claudeService] API call failed:", err.message)
    return getDeterministicRecommendation(item, activeRules, "exception")
  }
}
