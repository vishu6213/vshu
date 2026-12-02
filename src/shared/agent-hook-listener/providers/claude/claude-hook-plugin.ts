/** Vshu's Claude status hooks as a plugin folder, for a Claude whose config folder Vshu never hooked. */
export const CLAUDE_HOOK_PLUGIN_DIR_ENV = 'VSHU_CLAUDE_HOOK_PLUGIN_DIR'

export const CLAUDE_HOOK_PLUGIN_NAME = 'vshu-status-hooks'

// Base64 of the fixed `$ProgressPreference='SilentlyContinue'; ` lead every Vshu -EncodedCommand hook starts with.
const VSHU_ENCODED_HOOK_LEAD =
  'JABQAHIAbwBnAHIAZQBzAHMAUAByAGUAZgBlAHIAZQBuAGMAZQA9ACcAUwBpAGwAZQBuAHQAbAB5AEMAbwBuAHQAaQBuAHUAZQAnADsA'

/** Matches any Vshu-managed hook command in a settings file: script paths with either separator (JSON-escaped), the native .exe, encoded PowerShell. */
export const CLAUDE_MANAGED_HOOK_COMMAND_PATTERN = String.raw`\.vshu.{1,2}agent-hooks|vshu-agent-hook\.exe|-EncodedCommand ${VSHU_ENCODED_HOOK_LEAD}`
