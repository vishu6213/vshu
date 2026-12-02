/** Capture before Vshu inserts its managed-script shell. */
export const HOOK_PARENT_CAPTURE = 'VSHU_HOOK_AGENT_PID="${PPID:-}"; export VSHU_HOOK_AGENT_PID; '

const DARWIN_PS_CAPTURE = [
  '    vshu_agent_cmdline=$(exec /bin/ps -p "$vshu_agent_pid" -o ppid=,args= 2>/dev/null)',
  '    vshu_agent_cmdline=${vshu_agent_cmdline#"${vshu_agent_cmdline%%[! ]*}"}',
  '    vshu_agent_ppid=${vshu_agent_cmdline%% *}',
  '    vshu_agent_cmdline=${vshu_agent_cmdline#* }',
  '    vshu_agent_cmdline=${vshu_agent_cmdline#"${vshu_agent_cmdline%%[! ]*}"}',
  // Match the shell on argv[0] only: an agent's prompt in its args can quote this wrapper.
  '    case "${vshu_agent_cmdline%% *}" in sh|*/sh|dash|*/dash|bash|*/bash|zsh|*/zsh)',
  '      case "$vshu_agent_cmdline" in *VSHU_HOOK_AGENT_PID=*)',
  '        case "$vshu_agent_ppid" in ""|0|1|*[!0-9]*) ;; *) vshu_agent_pid=$vshu_agent_ppid ;; esac ;; esac ;; esac',
  // Match the host probe's timezone when comparing local-time lstart strings.
  '    vshu_agent_start=$(TZ=UTC0 LC_ALL=C exec /bin/ps -p "$vshu_agent_pid" -o lstart= 2>/dev/null)',
  '    vshu_agent_start=${vshu_agent_start#"${vshu_agent_start%%[! ]*}"}',
  '    vshu_agent_start=${vshu_agent_start%"${vshu_agent_start##*[! ]}"}',
  '    [ -z "$vshu_agent_start" ] || vshu_agent_process="{\\"pid\\":$vshu_agent_pid,\\"platform\\":\\"darwin\\",\\"startTime\\":\\"$vshu_agent_start\\"}"'
]

/** Linux reads /proc; macOS needs ps. With `reuseOnToolEvents`, a tool event (`vshu_hook_tool_event`, set by
 *  `buildPosixClaudeDecisionModeLines`) takes the pane's last ps answer for the same PID and launch; every other
 *  event asks ps again, and each Claude process sends SessionStart first, so a reused PID never inherits an old
 *  answer. Needs `buildPosixHookMetadataCacheLines` first. */
export function buildHookProcessCapture(options: { reuseOnToolEvents?: boolean } = {}): string[] {
  const darwin = options.reuseOnToolEvents
    ? [
        '    vshu_agent_cache= vshu_agent_cached= vshu_agent_header= vshu_agent_key="$vshu_agent_pid ${#VSHU_AGENT_LAUNCH_TOKEN}:${VSHU_AGENT_LAUNCH_TOKEN:-}"',
        // The pane's header cache file holds the record as its second line.
        '    if vshu_hook_cache_file; then',
        '      vshu_agent_cache=$vshu_hook_cache_path',
        '      vshu_hook_cache_read',
        '      vshu_agent_header=$vshu_hook_cache_line vshu_agent_cached=$vshu_hook_cache_agent',
        '    fi',
        `    case "\${vshu_hook_tool_event:-}:$vshu_agent_cached" in "1:$vshu_agent_key {\\"pid\\":$vshu_agent_pid,\\"platform\\":\\"darwin\\",\\"startTime\\":\\""?*'"}') vshu_agent_process=\${vshu_agent_cached#"$vshu_agent_key "} ;; esac`,
        '    if [ -z "$vshu_agent_process" ]; then',
        ...DARWIN_PS_CAPTURE.map((line) => `  ${line}`),
        // Only the hook's own caller (an unwrapped shell's PID is new on every run), only into a file the header
        // cache made, and never over another live agent sharing the pane, which would evict it on every switch.
        '      vshu_agent_owner=${vshu_agent_cached%% *}',
        '      case "$vshu_agent_owner" in ""|*[!0-9]*|"$vshu_agent_pid") ;; *) ! kill -0 "$vshu_agent_owner" 2>/dev/null || vshu_agent_cache= ;; esac',
        // A failed ps empties the record, so a later tool event can't reuse another process's answer.
        '      vshu_agent_record=${vshu_agent_process:+"$vshu_agent_key $vshu_agent_process"}',
        '      [ ! -f "$vshu_agent_cache" ] || [ "$vshu_agent_pid" != "${VSHU_HOOK_AGENT_PID:-}" ] || [ "$vshu_agent_cached" = "$vshu_agent_record" ] || vshu_hook_cache_write "$vshu_agent_cache" "$vshu_agent_header" "$vshu_agent_record"',
        '    fi'
      ]
    : DARWIN_PS_CAPTURE
  return [
    'vshu_agent_process= vshu_agent_pid="${VSHU_HOOK_AGENT_PID:-}"',
    // Field 2 after the command name is ppid; field 20 is the start time in clock ticks since boot.
    'vshu_agent_stat_fields() { vshu_agent_ppid=${2-}; vshu_agent_start=${20-}; }',
    '[ -z "${VSHU_PANE_KEY:-}" ] || case "$vshu_agent_pid" in ""|*[!0-9]*) ;; *)',
    '  if [ -r "/proc/$vshu_agent_pid/stat" ]; then',
    '    vshu_agent_stat= vshu_agent_line= vshu_agent_boot= vshu_agent_start= vshu_agent_ppid= vshu_agent_cmdline=',
    // Read to EOF: a command name may contain a newline, and the strip below takes the last ") ".
    '    while IFS= read -r vshu_agent_line || [ -n "$vshu_agent_line" ]; do vshu_agent_stat="$vshu_agent_stat$vshu_agent_line "; vshu_agent_line=; done 2>/dev/null < "/proc/$vshu_agent_pid/stat"',
    '    vshu_agent_stat_fields ${vshu_agent_stat##*) }',
    // agy runs hooks via `sh -c`; a shell that forks for it leaves $PPID on that short-lived wrapper.
    '    case "${vshu_agent_stat%%) *}" in *" (sh"|*" (dash"|*" (bash"|*" (zsh")',
    '      while IFS= read -r vshu_agent_line || [ -n "$vshu_agent_line" ]; do vshu_agent_cmdline="$vshu_agent_cmdline$vshu_agent_line "; vshu_agent_line=; done 2>/dev/null < "/proc/$vshu_agent_pid/cmdline"',
    '      case "$vshu_agent_cmdline" in *VSHU_HOOK_AGENT_PID=*)',
    '        case "$vshu_agent_ppid" in ""|0|1|*[!0-9]*) ;; *)',
    '          if [ -r "/proc/$vshu_agent_ppid/stat" ]; then',
    '            vshu_agent_pid=$vshu_agent_ppid vshu_agent_stat= vshu_agent_line= vshu_agent_start=',
    '            while IFS= read -r vshu_agent_line || [ -n "$vshu_agent_line" ]; do vshu_agent_stat="$vshu_agent_stat$vshu_agent_line "; vshu_agent_line=; done 2>/dev/null < "/proc/$vshu_agent_pid/stat"',
    '            vshu_agent_stat_fields ${vshu_agent_stat##*) }',
    '          fi ;; esac ;; esac ;; esac',
    '    IFS= read -r vshu_agent_boot 2>/dev/null < /proc/sys/kernel/random/boot_id',
    '    case "$vshu_agent_start" in ""|*[!0-9]*) ;; *)',
    '      [ -z "$vshu_agent_boot" ] || vshu_agent_process="{\\"pid\\":$vshu_agent_pid,\\"platform\\":\\"linux\\",\\"startTime\\":\\"$vshu_agent_boot:$vshu_agent_start\\"}" ;; esac',
    // Bash sets OSTYPE on macOS; other shells still ask uname.
    '  elif case "${OSTYPE-}" in darwin*) ;; *) [ "$(uname -s 2>/dev/null)" = Darwin ] ;; esac; then',
    ...darwin,
    '  fi ;;',
    'esac',
    ...buildHookTmuxPaneCapture()
  ]
}

/** A tmux pane's own server, socket and pane id: a hook from inside tmux names a conversation its
 *  server, not the Vshu pane, keeps alive; also a lookup hint for the host's attachment check. */
export function buildHookTmuxPaneCapture(): string[] {
  return [
    'vshu_tmux_pane=',
    'case "${TMUX_PANE:-}" in %[0-9]*) [ -z "${TMUX:-}" ] || vshu_tmux_pane="$TMUX_PANE ${TMUX%,*,*}" ;; esac',
    '[ "$vshu_tmux_pane" != "${VSHU_INHERITED_TMUX:-}" ] || vshu_tmux_pane='
  ]
}
