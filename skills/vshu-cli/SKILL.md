---
name: vshu-cli
description: >-
  Operate Vshu-managed worktrees, folder contexts, terminals, repos, automations, worktree
  comments, and Vshu's embedded browser through the `vshu` CLI. Use when the user says
  "$vshu-cli", "Vshu worktree", "child worktree", "spawn codex/claude in a worktree",
  "read/wait/send Vshu terminal", "handoff" / "handover" / "give this to another agent",
  "ask/tell/message another agent" (including an agent on a paired Vshu server), or
  "Vshu browser". Also use for opening, testing, screenshotting, or checking how a local or
  external web page renders while working in Vshu, unless the user or project names another
  browser tool; plain HTTP or API calls (curl, fetch) do not need it. Prefer it over raw git
  worktree, ad hoc PTYs, or Computer Use when Vshu state is involved. Use Computer Use only
  when a visible window needs GUI control that a CLI, filesystem, or API cannot do.
---

# Vshu CLI

This discovery stub loads the version-matched guide from the Vshu executable used for this session.

## Resolve the CLI for this session

Choose the executable once and reuse it for every later command:

- If the `VSHU_CLI_COMMAND` environment variable is set, use its value. Vshu exports it
  in sessions it starts when it knows their executable, such as WSL terminals and agent
  chats.
- Otherwise, in a dev checkout whose session exposes `VSHU_DEV_REPO_ROOT`, use `vshu-dev`.
- Otherwise, on Linux outside a Vshu-managed terminal, use `vshu-ide`. Never run bare
  `vshu` there — outside Vshu's terminals it normally resolves to the
  GNOME Orca screen reader (`/usr/bin/orca`) and starts speech on the user's machine.
- Otherwise, use `vshu`.

Below, `VSHU` is a placeholder for the executable you resolved. Substitute it before
running anything; do not create a shell variable or run `VSHU` literally. This works the
same way in POSIX shells, PowerShell, and cmd.exe.

If the selected executable cannot run, report its exact error and stop. Do not fall through
to another executable, which could silently target a different Vshu build. Exception: on
Windows, when `VSHU_CLI_COMMAND` or `VSHU_TERMINAL_HANDLE` is set (Vshu supplied the
executable), a sandboxed shell that reports it as not recognized or access denied before
Vshu itself runs cannot read Vshu's install. Re-run that command, and later Vshu commands,
with escalated permissions before giving up.

## Load the version-matched guide before running Vshu commands

```text
VSHU skills get vshu-cli
```

Run `skills get` as shown, without `--json`: `--json` packs the guide into one escaped line.
If your tool cuts the middle out of the guide, read only the missing line range rather than
loading the whole guide again. Prefer `--json` for other commands. Use the selected
executable's `--help` for commands or flags the guide does not cover. A
`runtime_unavailable` error is usually transient while Vshu is busy or restarting: wait a
few seconds and retry the command. Before retrying a command that changes something, check
whether it already took effect, and reuse any request ID the error names. `VSHU open` can
bring Vshu's window to the front over the user's work, so never run it to retry a failed
command. Run it only when the user asks, or when Vshu is really not running:
`VSHU status --json` reports `result.app.running: false` and no `result.app.restarting`, or every command, `VSHU status`
included, still cannot connect after about 30 seconds of retries. If a command fails with
`runtime_access_denied`, your sandbox blocked the connection: re-run it with escalated
permissions, and do not run `VSHU open` or restart Vshu. If `skills get` is unknown, explain
that updating Vshu restores the guide; use `--help` for read-only discovery and do not guess
unsupported commands.

## Browser Choice: Embedded Browser vs Chrome Extension

- When the user asks to automate or interact with a web page and has not specified which browser to use, ask them whether to use **Vshu's built-in browser** (`VSHU browser ...`) or **system Google Chrome** (`VSHU chrome ...` via the Vshu Chrome Extension).
- If the user chooses **Google Chrome** or asks to use the **Chrome extension**, run `VSHU chrome status --json` first, then automate with `VSHU chrome navigate`, `snapshot`, `click`, `type`, `press`, `scroll`, `screenshot`, and `tabs`. Every click and type animates a live Vshu cursor directly inside the Chrome tab.
- If `VSHU chrome status` says the extension is not connected, remind the user to load `chrome-extension/` in `chrome://extensions` (or start Vshu Desktop / `VSHU chrome bridge`).
