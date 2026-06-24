// ============================================================================
// ReplenAI Backend Server
// TODO: Replace PORT, FRONTEND_URL, and DB credentials via .env (see .env.example)
// ============================================================================
import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import apiRoutes from "./routes/index.js"
import { testConnection } from "./config/db.js"
import { validateAiConfig } from "./config/aiConfig.js"

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

// ── Middleware ────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173", // TODO: replace with deployed frontend URL
}))
app.use(express.json())

// ── Request logging (basic) ──────────────────────────────────────────────
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`)
  next()
})

// ── Health check ──────────────────────────────────────────────────────────
app.get("/health", async (req, res) => {
  const dbOk = await testConnection()
  res.json({ status: "ok", database: dbOk ? "connected" : "disconnected" })
})

// ── API routes ────────────────────────────────────────────────────────────
// TODO: All endpoints mounted under /api — e.g. /api/inventory, /api/rules, /api/agent/run
app.use("/api", apiRoutes)

// ── 404 handler ───────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" })
})

// ── Error handler ─────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err)
  res.status(500).json({ error: "Internal server error" })
})

app.listen(PORT, () => {
  console.log(`\n🚀 ReplenAI API running on http://localhost:${PORT}`)
  console.log(`   Health check: http://localhost:${PORT}/health`)
  console.log(`   API base:     http://localhost:${PORT}/api\n`)
  testConnection()
  validateAiConfig()
})
