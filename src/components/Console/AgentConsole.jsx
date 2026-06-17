import { useEffect, useRef } from "react"
import { AGENT_STEPS } from "../../data/mockData"

const LOG_COLORS = {
  success: "#5DCAA5",
  warn:    "#EF9F27",
  ai:      "#AFA9EC",
  error:   "#F09595",
  info:    "#7a9e8a",
}
const LOG_PREFIXES = {
  success: "✓",
  warn:    "⚠",
  ai:      "◆",
  error:   "✗",
  info:    "·",
}

function stepState(stepId, running, stepProgress, agentResult) {
  if (agentResult) return "done"
  if (!running)    return "pending"
  if (stepId < stepProgress)  return "done"
  if (stepId === stepProgress) return "active"
  return "pending"
}

export default function AgentConsole({ agentResult, running, stepProgress, streamedLogs }) {
  const logRef = useRef(null)

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [streamedLogs, agentResult])

  const visibleLogs = agentResult ? agentResult.logs : streamedLogs

  return (
    <div style={{ display: "grid", gridTemplateColumns: "190px 1fr", gap: 16, minHeight: 420 }}>

      {/* ── Step sidebar ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {AGENT_STEPS.map(step => {
          const state = stepState(step.id, running, stepProgress, agentResult)
          return (
            <div
              key={step.id}
              style={{
                display:      "flex",
                alignItems:   "flex-start",
                gap:          9,
                padding:      "9px 10px",
                borderRadius: 8,
                background:   state === "active" ? "#E1F5EE" : state === "done" ? "#f5f4f0" : "transparent",
                border:       state === "active" ? "1px solid #5DCAA5" : "0.5px solid transparent",
              }}
            >
              <div style={{
                width:        20,
                height:       20,
                borderRadius: "50%",
                flexShrink:   0,
                display:      "flex",
                alignItems:   "center",
                justifyContent: "center",
                fontSize:     10,
                fontWeight:   700,
                marginTop:    1,
                background:   state === "done" ? "#1D9E75" : state === "active" ? "#5DCAA5" : "#e8e7e2",
                color:        state === "pending" ? "#aaa" : "#fff",
                fontFamily:   "var(--font-mono)",
              }}>
                {state === "done" ? "✓" : step.id}
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 500, color: state === "pending" ? "#aaa" : "#1a1a19" }}>
                  {step.name}
                </div>
                <div style={{ fontSize: 10, color: "#aaa", lineHeight: 1.4, marginTop: 2 }}>
                  {step.desc}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Right panel ── */}
      <div style={{ display: "flex", flexDirection: "column" }}>

        {/* Terminal */}
        <div
          ref={logRef}
          style={{
            flex:       1,
            background: "#0F1A15",
            borderRadius: 10,
            padding:    "14px 16px",
            fontFamily: "var(--font-mono)",
            fontSize:   12,
            lineHeight: 1.7,
            overflowY:  "auto",
            minHeight:  340,
            maxHeight:  400,
          }}
        >
          {!agentResult && !running && (
            <div style={{ color: "#5DCAA5", opacity: 0.5 }}>
              $ waiting — click "Run Agent" to start
              <span style={{ animation: "blink 1s step-end infinite" }}>_</span>
            </div>
          )}

          {visibleLogs.map((log, i) => (
            <div key={i} style={{ color: LOG_COLORS[log.type] || LOG_COLORS.info, marginBottom: 1 }}>
              <span style={{ opacity: 0.45, marginRight: 7 }}>[{String(log.step).padStart(2, "0")}]</span>
              <span style={{ marginRight: 5 }}>{LOG_PREFIXES[log.type] || "·"}</span>
              {log.text}
            </div>
          ))}

          {running && (
            <div style={{ color: "#5DCAA5" }}>
              <span style={{ animation: "blink 0.7s step-end infinite" }}>▋</span>
            </div>
          )}
        </div>

        {/* Summary stats */}
        {agentResult && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 12 }}>
            {[
              ["SKUs processed", agentResult.flaggedCount],
              ["POs created",    agentResult.posCreated],
              ["Rules applied",  agentResult.activeRulesCount],
            ].map(([label, val]) => (
              <div key={label} style={{ background: "#f5f4f0", borderRadius: 8, padding: "10px 12px" }}>
                <div style={{ fontSize: 10, color: "#888", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {label}
                </div>
                <div style={{ fontSize: 22, fontWeight: 600, fontFamily: "var(--font-mono)" }}>{val}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
