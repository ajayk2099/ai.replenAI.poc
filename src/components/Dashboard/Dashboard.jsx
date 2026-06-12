import SKUCard from "./SKUCard"
import { STATUS_COLORS } from "../../data/mockData"

export default function Dashboard({ inventory, agentResult, onRunAgent, running }) {
  const counts = { oos: 0, critical: 0, "at-risk": 0, ok: 0 }
  inventory.forEach(i => { counts[i.status] = (counts[i.status] || 0) + 1 })

  return (
    <div>
      {/* ── Status summary cards ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 20 }}>
        {Object.entries(counts).map(([status, count]) => {
          const c = STATUS_COLORS[status]
          return (
            <div key={status} style={{ background: c.bg, border: `1px solid ${c.border}`, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: c.text, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4, fontFamily: "var(--font-mono)" }}>
                {status}
              </div>
              <div style={{ fontSize: 28, fontWeight: 600, color: c.text, fontFamily: "var(--font-mono)" }}>{count}</div>
              <div style={{ fontSize: 11, color: c.text, opacity: 0.75 }}>SKUs</div>
            </div>
          )
        })}
      </div>

      {/* ── Toolbar ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 500 }}>
          Inventory — {inventory.length} SKUs across 3 stores
        </div>

        <button
          onClick={onRunAgent}
          disabled={running}
          style={{
            display:      "flex",
            alignItems:   "center",
            gap:          7,
            background:   running ? "#e8e7e2" : "#1D9E75",
            color:        running ? "#888" : "#fff",
            border:       "none",
            borderRadius: 8,
            padding:      "8px 16px",
            fontSize:     13,
            fontWeight:   500,
            cursor:       running ? "not-allowed" : "pointer",
            transition:   "background 0.2s",
            fontFamily:   "var(--font-mono)",
          }}
        >
          {running ? (
            <>
              <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", border: "2px solid rgba(0,0,0,0.2)", borderTopColor: "transparent", animation: "spin 0.7s linear infinite" }} />
              Running…
            </>
          ) : (
            <>
              <i className="ti ti-player-play" style={{ fontSize: 14 }} aria-hidden="true" />
              Run Agent
            </>
          )}
        </button>
      </div>

      {/* ── SKU list ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {inventory.map(item => (
          <SKUCard key={item.sku_id} item={item} agentResult={agentResult} />
        ))}
      </div>
    </div>
  )
}
