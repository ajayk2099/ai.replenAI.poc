import Toggle from "../shared/Toggle"

export default function Rules({ rules, onToggle }) {
  const activeCount = rules.filter(r => r.is_active).length

  return (
    <div>
      <div style={{ marginBottom: 16, fontSize: 13, color: "#888" }}>
        {activeCount} of {rules.length} rules active · Changes take effect on next agent run
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rules.map(rule => (
          <div
            key={rule.id}
            style={{
              background:   "#fff",
              border:       "0.5px solid #e0ddd6",
              borderRadius: 12,
              padding:      "16px 18px",
              opacity:      rule.is_active ? 1 : 0.6,
              transition:   "opacity 0.2s",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* Rule header */}
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
                  <span style={{
                    fontFamily:   "var(--font-mono)",
                    fontSize:     11,
                    fontWeight:   600,
                    color:        "#888",
                    background:   "#f5f4f0",
                    border:       "0.5px solid #e0ddd6",
                    borderRadius: 4,
                    padding:      "2px 7px",
                  }}>
                    {rule.id}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{rule.name}</span>
                  <span style={{ fontSize: 10, color: "#aaa", marginLeft: "auto", fontFamily: "var(--font-mono)" }}>
                    v{rule.version}
                  </span>
                </div>

                {/* Description */}
                <div style={{ fontSize: 12, color: "#666", lineHeight: 1.6 }}>
                  {rule.description}
                </div>

                {/* Meta */}
                <div style={{ fontSize: 10, color: "#aaa", marginTop: 6 }}>
                  Updated {rule.updated_at} by {rule.updated_by}
                </div>
              </div>

              {/* TODO: PATCH /api/rules/:id { is_active: bool } on toggle */}
              <Toggle
                checked={rule.is_active}
                onChange={() => onToggle(rule.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
