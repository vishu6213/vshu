// Keep imports dependency-free for short-lived stop-completion commands.
export const VSHUD_SHUTDOWN_DEADLINE_MS = 15_000
export const VSHUD_DAEMON_RETIREMENT_TIMEOUT_MS = 5_000
export const VSHUD_MANAGED_STOP_PREPARE_DEADLINE_MS = 2 * VSHUD_DAEMON_RETIREMENT_TIMEOUT_MS

export const VSHUD_STOP_COMPLETION_POLL_MS = 250
// Retirement precedes the shutdown deadline; budget for both plus polling slack.
export const VSHUD_STOP_COMPLETION_BUDGET_MS =
  VSHUD_MANAGED_STOP_PREPARE_DEADLINE_MS + VSHUD_SHUTDOWN_DEADLINE_MS + 5_000
export const VSHUD_STOP_COMPLETION_POLL_ATTEMPTS = Math.ceil(
  VSHUD_STOP_COMPLETION_BUDGET_MS / VSHUD_STOP_COMPLETION_POLL_MS
)
