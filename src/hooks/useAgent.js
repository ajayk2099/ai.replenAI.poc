import { useState, useCallback, useRef } from "react"
import { startAgentRun, fetchAgentRunLogs } from "../data/apiClient"

// ============================================================================
// useAgent — manages agent run lifecycle against the REAL backend
//
// Flow:
//   1. POST /api/agent/run            -> { run_id, status: "running" }
//   2. Poll GET /api/agent/run/:id/logs every 800ms
//   3. Append new logs as they arrive; derive stepProgress from latest log.step
//   4. When status === "completed", stop polling and set agentResult
//
// TODO: Adjust POLL_INTERVAL_MS based on your backend's processing speed
// ============================================================================

const POLL_INTERVAL_MS = 800

export function useAgent() {
  const [running,      setRunning]      = useState(false)
  const [stepProgress, setStepProgress] = useState(0)
  const [streamedLogs, setStreamedLogs] = useState([])
  const [agentResult,  setAgentResult]  = useState(null)
  const [error,        setError]        = useState(null)

  const pollRef = useRef(null)

  const runAgent = useCallback(async () => {
    if (running) return
    setRunning(true)
    setAgentResult(null)
    setStreamedLogs([])
    setStepProgress(1)
    setError(null)

    try {
      // TODO: POST /api/agent/run — starts the 6-step loop on the backend
      const { run_id } = await startAgentRun()

      // ── Poll for logs until status === "completed" ──────────────────────
      pollRef.current = setInterval(async () => {
        try {
          // TODO: GET /api/agent/run/:id/logs
          const data = await fetchAgentRunLogs(run_id)

          setStreamedLogs(data.logs || [])
          if (data.logs?.length) {
            setStepProgress(data.logs[data.logs.length - 1].step)
          }

          if (data.status === "completed") {
            clearInterval(pollRef.current)
            setAgentResult({
              logs: data.logs,
              orders: data.orders || [],
              flaggedCount: data.skus_flagged,
              posCreated: data.pos_created,
              activeRulesCount: data.active_rules_count,
              runId: run_id,
            })
            setRunning(false)
          } else if (data.status === "failed") {
            clearInterval(pollRef.current)
            setError("Agent run failed — check server logs")
            setRunning(false)
          }
        } catch (err) {
          clearInterval(pollRef.current)
          setError(err.message)
          setRunning(false)
        }
      }, POLL_INTERVAL_MS)

    } catch (err) {
      setError(err.message)
      setRunning(false)
    }
  }, [running])

  return { running, stepProgress, streamedLogs, agentResult, error, runAgent }
}
