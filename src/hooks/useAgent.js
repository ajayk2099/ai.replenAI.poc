import { useState, useCallback } from "react"
import { buildAgentLogs } from "../data/agentSimulator"

// ─── useAgent ──────────────────────────────────────────────────────────────────
// Manages the full agent run lifecycle:
//   running → stepProgress → streamedLogs → agentResult
//
// TODO (Phase 2): Replace internal simulation with:
//   1. POST /api/agent/run  →  { run_id, status, skus_flagged, rules_active }
//   2. Poll GET /api/agent/run/:id/logs every 800ms while status === "running"
//   3. On completion, call onComplete() callback to refetch GET /api/inventory

export function useAgent(inventory, rules) {
  const [running,      setRunning]      = useState(false)
  const [stepProgress, setStepProgress] = useState(0)
  const [streamedLogs, setStreamedLogs] = useState([])
  const [agentResult,  setAgentResult]  = useState(null)

  const runAgent = useCallback(async () => {
    if (running) return
    setRunning(true)
    setAgentResult(null)
    setStreamedLogs([])
    setStepProgress(1)

    const result   = buildAgentLogs(inventory, rules)
    const allLogs  = result.logs

    // Stream logs step-by-step with realistic delays
    for (let step = 1; step <= 6; step++) {
      setStepProgress(step)
      const stepLogs = allLogs.filter(l => l.step === step)
      for (const log of stepLogs) {
        setStreamedLogs(prev => [...prev, log])
        await delay(100 + Math.random() * 150)
      }
      await delay(280)
    }

    setAgentResult(result)
    setRunning(false)
  }, [inventory, rules, running])

  return { running, stepProgress, streamedLogs, agentResult, runAgent }
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
