// ============================================================================
// Azure OpenAI Provider — used when AGENT_PROVIDER=azure_openai
// TODO: Set the following in server/.env (see .env.example for the full list):
//   AZURE_OPENAI_ENDPOINT     -> https://<your-resource-name>.openai.azure.com
//   AZURE_OPENAI_API_KEY      -> from Azure Portal > your resource > Keys and Endpoint
//   AZURE_OPENAI_DEPLOYMENT   -> the deployment NAME you gave the model in
//                                Azure AI Studio (NOT the base model name)
//   AZURE_OPENAI_API_VERSION  -> e.g. 2024-08-01-preview
//
// Docs: https://learn.microsoft.com/azure/ai-services/openai/reference
//
// SECURITY NOTE: The API key is read from env only, sent in the "api-key"
// request header (never in the URL/query string, never logged), and never
// reaches the frontend — this file only runs on the backend. For production,
// prefer Azure Managed Identity / Key Vault over a raw key in .env — see the
// "Going further" comment at the bottom of this file.
// ============================================================================
import { buildAgentPrompt, parseAgentResponse, getDeterministicRecommendation } from "./aiPromptShared.js"

const AZURE_ENDPOINT    = (process.env.AZURE_OPENAI_ENDPOINT || "").replace(/\/+$/, "") // strip trailing slash
const AZURE_API_KEY     = process.env.AZURE_OPENAI_API_KEY || ""
const AZURE_DEPLOYMENT  = process.env.AZURE_OPENAI_DEPLOYMENT || ""
const AZURE_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || "2024-08-01-preview"

function buildAzureUrl() {
  // TODO: This URL shape is fixed by Azure's API — do not change the path
  // structure, only the env vars that feed it.
  return `${AZURE_ENDPOINT}/openai/deployments/${AZURE_DEPLOYMENT}/chat/completions?api-version=${AZURE_API_VERSION}`
}

// ── Call Azure OpenAI for one SKU's action plan ──────────────────────────────
// Returns the standard recommendation shape, or a deterministic fallback on
// any failure (missing config, network error, malformed response).
export async function getAzureOpenAIRecommendation(item, activeRules) {
  // TODO: Remove this guard once Azure config is fully set in .env
  if (!AZURE_ENDPOINT || !AZURE_API_KEY || !AZURE_DEPLOYMENT) {
    console.warn("[azureOpenAIService] Missing AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_API_KEY / AZURE_OPENAI_DEPLOYMENT — using deterministic fallback")
    return getDeterministicRecommendation(item, activeRules, "azure_not_configured")
  }

  try {
    const response = await fetch(buildAzureUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": AZURE_API_KEY,       // TODO: never log this header — key stays server-side only
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: "You respond with ONLY valid JSON — no markdown fences, no extra text." },
          { role: "user",   content: buildAgentPrompt(item, activeRules) },
        ],
        max_tokens: 500,
        temperature: 0.2,
        response_format: { type: "json_object" }, // GPT-4o/4.1/5.x family supports forced JSON mode
      }),
    })

    if (!response.ok) {
      const errBody = await response.text().catch(() => "")
      console.error(`[azureOpenAIService] API error: ${response.status} ${response.statusText} ${errBody.slice(0, 200)}`)
      return getDeterministicRecommendation(item, activeRules, "api_error")
    }

    const data = await response.json()
    const text = data.choices?.[0]?.message?.content
    if (!text) return getDeterministicRecommendation(item, activeRules, "no_text_block")

    return parseAgentResponse(text, `azure_openai:${AZURE_DEPLOYMENT}`)
  } catch (err) {
    console.error("[azureOpenAIService] API call failed:", err.message)
    return getDeterministicRecommendation(item, activeRules, "exception")
  }
}

// ── Going further: Managed Identity instead of a raw API key ────────────────
// TODO (optional, production hardening): Replace the AZURE_API_KEY header
// with an Azure AD bearer token obtained via Managed Identity, removing the
// key from .env entirely:
//   import { DefaultAzureCredential } from "@azure/identity"
//   const credential = new DefaultAzureCredential()
//   const token = await credential.getToken("https://cognitiveservices.azure.com/.default")
//   // then send: Authorization: `Bearer ${token.token}` instead of "api-key"
// This requires the backend to run inside Azure (App Service, AKS, VM, etc.)
// with a Managed Identity assigned and granted the "Cognitive Services
// OpenAI User" role on the Azure OpenAI resource.
