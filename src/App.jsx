import { useState, useEffect } from "react"
import Dashboard   from "./components/Dashboard/Dashboard"
import Rules       from "./components/Rules/Rules"
import AgentConsole from "./components/Console/AgentConsole"
import { fetchInventory, fetchRules, toggleRuleApi } from "./data/apiClient"
import { useAgent } from "./hooks/useAgent"

const TABS = [
  { id: "dashboard", label: "Dashboard",       icon: "ti-layout-grid" },
  { id: "rules",     label: "Business Rules",  icon: "ti-adjustments-horizontal" },
  { id: "console",   label: "Agent Console",   icon: "ti-terminal-2" },
]

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard")
  const [inventory, setInventory] = useState([])
  const [rules,     setRules]     = useState([])
  const [loading,   setLoading]   = useState(true)
  const [loadError, setLoadError] = useState(null)

  const { running, stepProgress, streamedLogs, agentResult, error: agentError, runAgent } = useAgent()

  // ── Initial data load ──────────────────────────────────────────────────
  // TODO: GET /api/inventory and GET /api/rules
  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setLoadError(null)
    try {
      const [inv, rls] = await Promise.all([fetchInventory(), fetchRules()])
      setInventory(inv)
      setRules(rls)
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Toggle rule — calls PATCH /api/rules/:id, updates DB + audit_log ────
  const handleToggleRule = async (ruleId) => {
    // Optimistic update
    setRules(prev => prev.map(r =>
      r.id === ruleId ? { ...r, is_active: !r.is_active, version: r.version + 1 } : r
    ))
    try {
      // TODO: PATCH /api/rules/:id -> UPDATE business_rules SET is_active = NOT is_active
      const updated = await toggleRuleApi(ruleId, "user")
      setRules(prev => prev.map(r => r.id === ruleId ? updated : r))
    } catch (err) {
      // Revert on failure
      setRules(prev => prev.map(r =>
        r.id === ruleId ? { ...r, is_active: !r.is_active, version: r.version - 1 } : r
      ))
      alert(`Failed to update rule: ${err.message}`)
    }
  }

  // ── Run agent — POST /api/agent/run, then poll for logs ──────────────────
  const handleRunAgent = async () => {
    setActiveTab("console")
    await runAgent()
    // TODO: After run completes, refresh inventory from DB
    fetchInventory().then(setInventory).catch(() => {})
  }

  if (loading) {
    return (
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "60px 20px", textAlign: "center", fontFamily: "var(--font-mono)", color: "#888" }}>
        Loading ReplenAI...
      </div>
    )
  }

  if (loadError) {
    return (
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "60px 20px", fontFamily: "var(--font-mono)" }}>
        <div style={{ background: "#FCEBEB", border: "1px solid #F09595", borderRadius: 10, padding: "16px 20px", color: "#A32D2D" }}>
          <strong>Failed to connect to backend.</strong>
          <div style={{ marginTop: 6, fontSize: 13 }}>{loadError}</div>
          <div style={{ marginTop: 10, fontSize: 12, color: "#854F0B" }}>
            TODO: Check VITE_API_BASE_URL in frontend .env and confirm the backend server is running on the configured port.
          </div>
          <button onClick={loadData} style={{ marginTop: 12, padding: "6px 14px", borderRadius: 6, border: "1px solid #A32D2D", background: "transparent", color: "#A32D2D", cursor: "pointer" }}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 880, margin: "0 auto", padding: "24px 20px 60px", fontFamily: "var(--font-mono)" }}>

      {/* ── App Header ── */}
      <div style={{ borderBottom: "0.5px solid #e0ddd6", paddingBottom: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: "#1D9E75", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <i className="ti ti-robot" style={{ fontSize: 16, color: "#fff" }} aria-hidden="true" />
              </div>
              <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em" }}>ReplenAI</span>
              <span style={{ fontSize: 10, color: "#1D9E75", background: "#E1F5EE", border: "1px solid #5DCAA5", borderRadius: 4, padding: "2px 7px", fontWeight: 700 }}>
                POC v1.0
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#888", marginTop: 4, marginLeft: 40 }}>
              Agentic AI for Out-of-Stock Prevention
            </div>
          </div>

          <div style={{ fontSize: 11, color: "#888", textAlign: "right" }}>
            <div>{inventory.length} SKUs</div>
            <div style={{ marginTop: 2 }}>
              Claude API:{" "}
              <span style={{ color: agentResult ? "#1D9E75" : "#aaa" }}>
                {agentResult ? "connected" : "ready"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {agentError && (
        <div style={{ background: "#FCEBEB", border: "1px solid #F09595", borderRadius: 8, padding: "10px 14px", color: "#A32D2D", fontSize: 12, marginBottom: 16 }}>
          Agent error: {agentError}
        </div>
      )}

      {/* ── Tab bar ── */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
        {TABS.map(tab => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display:      "flex",
                alignItems:   "center",
                gap:          7,
                padding:      "8px 16px",
                borderRadius: 8,
                border:       active ? "1px solid #5DCAA5" : "0.5px solid #e0ddd6",
                background:   active ? "#E1F5EE" : "transparent",
                color:        active ? "#0F6E56" : "#888",
                fontSize:     13,
                fontWeight:   active ? 600 : 400,
                cursor:       "pointer",
                fontFamily:   "var(--font-mono)",
                transition:   "all 0.15s",
              }}
            >
              <i className={`ti ${tab.icon}`} style={{ fontSize: 15 }} aria-hidden="true" />
              {tab.label}
              {tab.id === "console" && agentResult && (
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#1D9E75", display: "inline-block", marginLeft: 2 }} />
              )}
            </button>
          )
        })}
      </div>

      {/* ── Tab content ── */}
      {activeTab === "dashboard" && (
        <Dashboard
          inventory={inventory}
          agentResult={agentResult}
          onRunAgent={handleRunAgent}
          running={running}
        />
      )}
      {activeTab === "rules" && (
        <Rules rules={rules} onToggle={handleToggleRule} />
      )}
      {activeTab === "console" && (
        <AgentConsole
          agentResult={agentResult}
          running={running}
          stepProgress={stepProgress}
          streamedLogs={streamedLogs}
        />
      )}
    </div>
  )
}
