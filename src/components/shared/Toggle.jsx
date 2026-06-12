export default function Toggle({ checked, onChange }) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      style={{
        cursor:       "pointer",
        width:        40,
        height:       22,
        borderRadius: 11,
        background:   checked ? "#1D9E75" : "#ccc",
        position:     "relative",
        transition:   "background 0.2s",
        flexShrink:   0,
        border:       checked ? "none" : "1px solid #bbb",
      }}
    >
      <div style={{
        position:     "absolute",
        top:          2,
        left:         checked ? 20 : 2,
        width:        18,
        height:       18,
        borderRadius: "50%",
        background:   "#fff",
        transition:   "left 0.18s",
        boxShadow:    "0 1px 3px rgba(0,0,0,0.18)",
      }} />
    </div>
  )
}
