import { useState } from "react"
import StatusBadge from "../shared/StatusBadge"

function DaysOfStock({ onHand, avgDaily }) {
  const days  = avgDaily > 0 ? Math.round(onHand / avgDaily) : 0
  const color = days === 0 ? "#A32D2D" : days < 3 ? "#854F0B" : days < 7 ? "#185FA5" : "#3B6D11"
  return <span style={{ color, fontWeight: 600, fontFamily: "var(--font-mono)", fontSize: 13 }}>{days}d</span>
}

export default function SKUCard({ item, agentResult }) {
  const [expanded, setExpanded] = useState(false)
  const order = agentResult?.orders?.find(o => o.sku_id === item.sku_id)

  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        background:   "#fff",
        border:       "0.5px solid #e0ddd6",
        borderRadius: 12,
        padding:      "16px 18px",
        cursor:       "pointer",
        animation:    "fadeIn 0.2s ease",
        transition:   "border-color 0.15s",
      }}
    >
      {/* ── Header row ── */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <StatusBadge status={item.status} />
            <span style={{ fontSize: 11, color: "#888", fontFamily: "var(--font-mono)" }}>{item.sku_id}</span>
          </div>
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 2 }}>{item.sku_name}</div>
          <div style={{ fontSize: 12, color: "#888" }}>{item.store_id}</div>
        </div>

        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 600, fontFamily: "var(--font-mono)" }}>{item.on_hand_qty}</div>
          <div style={{ fontSize: 11, color: "#888" }}>/ {item.safety_stock_qty} min</div>
          <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
            DOS: <DaysOfStock onHand={item.on_hand_qty} avgDaily={item.avg_daily_sales} />
          </div>
        </div>
      </div>

      {/* ── Expanded detail ── */}
      {expanded && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: "0.5px solid #e0ddd6", animation: "fadeIn 0.15s ease" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 16px", fontSize: 12, marginBottom: 10 }}>
            {[
              ["Avg daily sales", item.avg_daily_sales],
              ["Primary DC",      item.primary_dc_id],
              ["Last PO",         item.last_replen_order_date || "—"],
              ["Fallback DC",     item.secondary_dc_id],
            ].map(([label, val]) => (
              <div key={label}>
                <span style={{ color: "#888" }}>{label}</span><br />
                <strong style={{ fontFamily: "var(--font-mono)" }}>{val}</strong>
              </div>
            ))}
          </div>

          {!agentResult && (
            <div style={{ fontSize: 12, color: "#888", background: "#f5f4f0", borderRadius: 6, padding: "8px 10px" }}>
              Run the agent to see diagnosis and recommended actions for this SKU.
            </div>
          )}

          {order && (
            <div style={{ background: "#EAF3DE", border: "1px solid #97C459", borderRadius: 8, padding: "10px 12px", marginTop: 4 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#3B6D11", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                ✓ Order Created
              </div>
              <div style={{ fontSize: 12, color: "#27500A", fontFamily: "var(--font-mono)" }}>
                {order.po_id} · {order.order_qty} units · {order.dc_id}
              </div>
              <div style={{ fontSize: 11, color: "#3B6D11", marginTop: 3 }}>
                Rules applied: {order.rules_applied.join(", ")}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
