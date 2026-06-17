// ============================================================================
// Database connection pool
// TODO: Replace with your actual PostgreSQL credentials, or set via .env
// ============================================================================
import pg from "pg"
import dotenv from "dotenv"

dotenv.config()

const { Pool } = pg

// TODO: Replace these placeholder values with your real DB connection details
// Recommended: use environment variables (see .env.example)
export const pool = new Pool({
  host:     process.env.DB_HOST     || "localhost",
  port:     process.env.DB_PORT     || 5432,
  user:     process.env.DB_USER     || "your_db_user",
  password: process.env.DB_PASSWORD || "your_db_password",
  database: process.env.DB_NAME     || "replenai_db",   // TODO: replace with actual DB name
  max: 10,
  idleTimeoutMillis: 30000,
})

pool.on("error", (err) => {
  console.error("Unexpected PG pool error:", err)
})

// Quick health check helper
export async function testConnection() {
  try {
    const res = await pool.query("SELECT NOW()")
    console.log("✓ Database connected at", res.rows[0].now)
    return true
  } catch (err) {
    console.error("✗ Database connection failed:", err.message)
    return false
  }
}
