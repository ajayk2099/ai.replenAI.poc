// ============================================================================
// Static UI config — colour tokens and agent step definitions
// (Inventory + Rules data now comes from the backend via apiClient.js)
// ============================================================================

export const AGENT_STEPS = [
  { id: 1, name: "Scan Signals",        desc: "Query inventory below safety stock" },
  { id: 2, name: "Diagnose Root Cause", desc: "Classify issue type per SKU" },
  { id: 3, name: "Apply Business Rules",desc: "Filter actions per active rules" },
  { id: 4, name: "Generate Fix Actions",desc: "AI reasoning via Claude API" },
  { id: 5, name: "Execute Actions",     desc: "Create POs, update allocations" },
  { id: 6, name: "Audit Log",           desc: "Write all actions to audit table" },
]

export const STATUS_COLORS = {
  oos:      { bg: "#FCEBEB", text: "#A32D2D", border: "#F09595" },
  critical: { bg: "#FAEEDA", text: "#854F0B", border: "#EF9F27" },
  "at-risk":{ bg: "#E6F1FB", text: "#185FA5", border: "#85B7EB" },
  ok:       { bg: "#EAF3DE", text: "#3B6D11", border: "#97C459" },
}
