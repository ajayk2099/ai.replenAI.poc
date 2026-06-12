import { useState } from "react"
import Dashboard   from "./components/Dashboard/Dashboard"
import Rules       from "./components/Rules/Rules"
import AgentConsole from "./components/Console/AgentConsole"
import { MOCK_INVENTORY, MOCK_RULES } from "./data/mockData"
import { useAgent } from "./hooks/useAgent"

const TABS = [
  { id: "dashboard", label: "Dashboard",       icon: "ti-layout-grid" },
  { id: "rules",     label: "Business Rules",  icon: "ti-adjustments-horizontal" },
  { id: "console",   label: "Agent Console",   icon: "ti-terminal-2" },
]

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard")
  const [inventory, setInventory] = useState(MOCK_INVENTORY)
  const [rules,     setRules]     = useState(MOCK_RULES)

  const { running, stepProgress, streamedLogs, agentResult, runAgent } = useAgent(inventory, rules)

  // TODO: Replace with PATCH /api/rules/:id { is_active: !current }
  const handleToggleRule = (ruleId) => {
    setRules(prev => prev.map(r =>
      r.id === ruleId
        ? { ...r, is_active: !r.is_active, version: r.version + 1, updated_at: "2026-06-11", updated_by: "user" }
        : r
    ))
  }

  const handleRunAgent = async () => {
    setActiveTab("console")
    await runAgent()
    // TODO: After real run completes, call setInventory(await fetchInventory()) to refresh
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
            <div>3 stores · {inventory.length} SKUs</div>
            <div style={{ marginTop: 2 }}>
              Claude API:{" "}
              <span style={{ color: agentResult ? "#1D9E75" : "#aaa" }}>
                {agentResult ? "connected" : "ready"}
              </span>
            </div>
          </div>
        </div>
      </div>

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
