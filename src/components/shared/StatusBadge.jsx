import { STATUS_COLORS } from "../../data/mockData"

export default function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.ok
  return (
    <span style={{
      background:    c.bg,
      color:         c.text,
      border:        `1px solid ${c.border}`,
      borderRadius:  6,
      padding:       "2px 9px",
      fontSize:      10,
      fontWeight:    700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      fontFamily:    "var(--font-mono)",
    }}>
      {status}
    </span>
  )
}
