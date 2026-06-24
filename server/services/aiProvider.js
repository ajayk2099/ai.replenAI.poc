// ============================================================================
// AI Provider Router — single entry point for Agent Step 4
//
// agentService.js calls ONLY getStep4Recommendation() from this file. It
// never imports claudeService.js / azureOpenAIService.js directly. This
// means switching providers — or adding a new one later (OpenAI direct,
// Bedrock, local model, etc.) — never requires touching agentService.js.
//
// Provider is selected by ONE env var: AGENT_PROVIDER
//   deterministic  -> no AI call, BR-01/BR-02 formula only (default)
//   claude         -> Anthropic Claude API
//   azure_openai   -> Azure OpenAI (any deployed model — GPT-5.1, GPT-4o, etc.)
// ============================================================================
import { AI_CONFIG } from "../config/aiConfig.js"
import { getDeterministicRecommendation } from "./aiPromptShared.js"
import { getClaudeRecommendation } from "./claudeService.js"
import { getAzureOpenAIRecommendation } from "./azureOpenAIService.js"

// ── Main entry point used by agentService.js Step 4 ──────────────────────────
export async function getStep4Recommendation(item, activeRules) {
  switch (AI_CONFIG.provider) {
    case "claude":
      return getClaudeRecommendation(item, activeRules)

    case "azure_openai":
      return getAzureOpenAIRecommendation(item, activeRules)

    case "deterministic":
    default:
      return getDeterministicRecommendation(item, activeRules)
  }
}

// ── Human-readable label for log lines (e.g. "[AI:azure_openai/gpt-5.1]") ───
export function getProviderLabel() {
  switch (AI_CONFIG.provider) {
    case "claude":
      return `AI:claude/${AI_CONFIG.claudeModel}`
    case "azure_openai":
      return `AI:azure_openai/${AI_CONFIG.azureDeployment || "(deployment not set)"}`
    case "deterministic":
    default:
      return "DETERMINISTIC"
  }
}
