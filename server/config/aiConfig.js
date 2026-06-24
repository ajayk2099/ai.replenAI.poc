// ============================================================================
// AI Provider Configuration
// Single source of truth for which AI provider + model Step 4 uses.
// Switch providers/models by changing ONE line in server/.env — no code edits.
// ============================================================================
import dotenv from "dotenv"
dotenv.config()

const VALID_PROVIDERS = ["deterministic", "claude", "azure_openai"]

function normalizeProvider(raw) {
  const value = (raw || "deterministic").trim().toLowerCase()
  return VALID_PROVIDERS.includes(value) ? value : "deterministic"
}

export const AI_CONFIG = {
  // ── Provider selection ──────────────────────────────────────────────────
  // TODO: Set AGENT_PROVIDER in server/.env to one of: deterministic | claude | azure_openai
  provider: normalizeProvider(process.env.AGENT_PROVIDER),

  // ── Claude (used when provider = "claude") ──────────────────────────────
  // TODO: ANTHROPIC_API_KEY, CLAUDE_MODEL in server/.env
  claudeModel: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",

  // ── Azure OpenAI (used when provider = "azure_openai") ──────────────────
  // TODO: AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_DEPLOYMENT,
  //       AZURE_OPENAI_API_VERSION in server/.env
  // NOTE: AZURE_OPENAI_DEPLOYMENT is the deployment NAME you chose in Azure
  // AI Studio when you deployed the model — this is how you point at
  // GPT-5.1, GPT-4o, GPT-4.1, etc. Renaming/redeploying in Azure + changing
  // this one value is the entire "switch model" workflow.
  azureEndpoint:    process.env.AZURE_OPENAI_ENDPOINT    || "",
  azureDeployment:  process.env.AZURE_OPENAI_DEPLOYMENT  || "",
  azureApiVersion:  process.env.AZURE_OPENAI_API_VERSION || "2024-08-01-preview",
}

// ── Startup validation — warns (does not crash) if config is incomplete ─────
// Called once from server.js so misconfiguration is visible immediately in
// the console instead of silently falling back to deterministic mid-run.
export function validateAiConfig() {
  const { provider } = AI_CONFIG

  if (provider === "claude" && !process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠ AGENT_PROVIDER=claude but ANTHROPIC_API_KEY is not set — Step 4 will fall back to deterministic mode")
  }

  if (provider === "azure_openai") {
    const missing = []
    if (!process.env.AZURE_OPENAI_ENDPOINT)   missing.push("AZURE_OPENAI_ENDPOINT")
    if (!process.env.AZURE_OPENAI_API_KEY)    missing.push("AZURE_OPENAI_API_KEY")
    if (!process.env.AZURE_OPENAI_DEPLOYMENT) missing.push("AZURE_OPENAI_DEPLOYMENT")
    if (missing.length) {
      console.warn(`⚠ AGENT_PROVIDER=azure_openai but missing: ${missing.join(", ")} — Step 4 will fall back to deterministic mode`)
    }
  }

  console.log(`✓ AI provider: ${provider}` + (provider === "azure_openai" && AI_CONFIG.azureDeployment ? ` (deployment: ${AI_CONFIG.azureDeployment})` : ""))
}
