<div align="center">

<img src="resources/build/icon.png" alt="Vshu" width="76" />

# Vshu

### The Obsidian Liquid Glass IDE for Running Parallel AI Coding Agents

<p>
  <a href="https://vshu.dev"><img src="https://img.shields.io/badge/Website-vshu.dev-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Website: vshu.dev" /></a>
  <a href="https://github.com/vishu6213/vshu/releases/latest"><img src="https://img.shields.io/github/v/release/vishu6213/vshu?style=for-the-badge&color=111111&label=Latest%20Release" alt="Latest Release" /></a>
  <a href="https://github.com/vishu6213/vshu/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/vishu6213/vshu/ci.yml?branch=master&style=for-the-badge&label=CI" alt="CI Status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-111111?style=for-the-badge" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2011%2F10-111111?style=for-the-badge&logo=windows&logoColor=white" alt="Platform: Windows" />
</p>

<p>
  Run <strong>Claude Code</strong>, <strong>Codex</strong>, <strong>OpenCode</strong>, and other AI coding agents side by side — each in its own isolated <strong>Git worktree</strong>, paired with an interactive PTY terminal, built-in browser, visual diff reviewer, and a 60 FPS Obsidian Liquid Glass UI.
</p>

<p>
  <a href="https://vshu.dev"><strong>Visit vshu.dev</strong></a> ·
  <a href="https://github.com/vishu6213/vshu/releases/latest"><strong>Download Windows Installer</strong></a> ·
  <a href="#-live-feature-demos"><strong>Watch Feature Demos</strong></a> ·
  <a href="#-screenshots"><strong>Screenshots</strong></a> ·
  <a href="#-building-from-source-windows"><strong>Build from Source</strong></a>
</p>

<br />

<img src="docs/assets/vshu-hero-showcase.webp" alt="Vshu Live Tour — Obsidian Liquid Glass UI, Workspaces, Source Control, Settings & Plugins" width="900" />

<br />
<sub><i>Live interactive tour of Vshu on Windows — Obsidian Liquid Glass landing, worktree diffs, 60 FPS settings & bundled theme plugins.</i></sub>

</div>

---

## Live Feature Demos

> Every clip below is a short, auto-playing feature walkthrough recorded inside the IDE.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Chat or Full PTY Terminal</h3>
      <img src="docs/assets/readme-features/chat-or-terminal.webp" alt="Chat or full PTY terminal demo" width="100%" />
      <p>Switch seamlessly between a structured native chat view and the full interactive CLI terminal without losing agent state or context.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Split Anything Side by Side</h3>
      <img src="docs/assets/readme-features/split-anything.webp" alt="Split tabs and panes demo" width="100%" />
      <p>Arrange agent chats, terminals, live browser previews, and code diffs in any split layout inside a single workspace.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Inline AI Diff Annotations</h3>
      <img src="docs/assets/readme-features/annotate-ai-diffs.webp" alt="Inline AI diff annotations demo" width="100%" />
      <p>Click any line in the unified diff viewer to leave a review note and send it straight to the active agent to apply fixes.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Worktree-First Git &amp; 1-Click PRs</h3>
      <img src="docs/assets/readme-features/git-integration.webp" alt="Worktree Git and PR creation demo" width="100%" />
      <p>Inspect changed files across worktrees, generate AI commit messages, stage changes, and push + open pull requests in one click.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Multi-Agent Orchestration</h3>
      <img src="docs/assets/readme-features/orchestration.webp" alt="Multi-agent orchestration demo" width="100%" />
      <p>Dispatch parallel worker agents across branches and watch their status, tool calls, and completion summaries report back live.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Built-in Browser Design Mode</h3>
      <img src="docs/assets/readme-features/design-mode.webp" alt="Built-in browser design mode demo" width="100%" />
      <p>Preview your local dev server inside Vshu, pick live DOM elements visually, and prompt agents to style or fix them immediately.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Drag Files &amp; Context to Agents</h3>
      <img src="docs/assets/readme-features/drag-files-to-agents.webp" alt="Drag files and context to agents demo" width="100%" />
      <p>Drag files from the workspace explorer or reference them with <code>@</code> right inside the agent composer.</p>
    </td>
    <td width="50%" valign="top">
      <h3>GitHub &amp; Linear Task Hub</h3>
      <img src="docs/assets/readme-features/github-linear-tasks.webp" alt="GitHub and Linear tasks demo" width="100%" />
      <p>Browse issues and tasks from GitHub and Linear inside Vshu and spin up an isolated agent worktree for any ticket in seconds.</p>
    </td>
  </tr>
</table>

<div align="center">

### 60 FPS Settings, Mobile Pairing &amp; Obsidian Liquid Glass Themes

<img src="docs/assets/readme-features/vshu-settings-themes.webp" alt="Vshu Settings, Mobile Pairing & Plugins Showcase" width="840" />

</div>

---

## Core Capabilities

- **Parallel AI Agents** — Run Claude Code, Codex, OpenCode, Gemini, and custom CLI agents concurrently in isolated worktrees with live sidebar status indicators.
- **Worktree-First Git &amp; Diff Review** — Create, switch, and clean up Git worktrees cleanly; review unified diffs, annotate lines inline, commit with AI, and open PRs.
- **Native Chat + Full Terminal** — Read rich collapsible markdown tool runs in Native Chat or jump straight into the live GPU-accelerated terminal anytime (`Ctrl+Shift+/`).
- **Obsidian Liquid Glass &amp; 60 FPS Scrolling** — True-black OLED aesthetic with GPU-composited floating glass islands, specular highlights, smooth virtualized chat &amp; settings scrolling, and bundled GitHub/VS Code theme packs.
- **Built-in Browser &amp; Visual Inspector** — Test `localhost` apps side-by-side with agents, inspect DOM elements visually, and automate browser workflows via `vshu browser`.
- **Remote Hosts, WSL &amp; Mobile Access** — Work over SSH or WSL seamlessly, connect Vshu Mobile on LAN/Tailscale, and automate worktrees via `vshu.yaml` hooks and scripts.
- **One-Click In-App Updates** — Check and apply signed-manifest SHA-512 releases directly from **Settings → General**.

---

## Screenshots

<details open>
<summary><strong>Explore High-Resolution Vshu Screenshots</strong></summary>

<br />

<p align="center">
  <strong>Obsidian Liquid Glass Landing</strong><br />
  <img src="docs/assets/screenshots/vshu-landing-hero.png" alt="Vshu Obsidian Liquid Glass landing screen" width="860" />
</p>

<p align="center">
  <strong>Parallel Agent Chat Workspace</strong><br />
  <img src="docs/assets/screenshots/vshu-workspace.png" alt="Vshu agent chat workspace" width="860" />
</p>

<p align="center">
  <strong>Live Source Control &amp; Diff Review</strong><br />
  <img src="docs/assets/screenshots/vshu-workspace-live.png" alt="Vshu workspace with live Source Control diff" width="860" />
</p>

<p align="center">
  <strong>Agent Preferences (Chat vs Terminal) &amp; Bundled Plugins</strong><br />
  <img src="docs/assets/screenshots/vshu-settings-agents.png" alt="Vshu agent settings" width="49%" />
  <img src="docs/assets/screenshots/vshu-plugins-marketplace.png" alt="Vshu installed theme plugins" width="49%" />
</p>

</details>

---

## Download &amp; Updates

Download the latest Windows installer (`Vshu-<version>-windows-setup.exe`) from [**vshu.dev**](https://vshu.dev) or [**GitHub Releases**](https://github.com/vishu6213/vshu/releases/latest).

- **Per-user NSIS installer** — Installs cleanly into `%LOCALAPPDATA%\Programs\vshu` with Start Menu and Desktop shortcuts (no administrator privileges needed).
- **Automatic in-app updates** — Vshu checks `latest.yml` on GitHub Releases at startup and in **Settings → General → Check for updates**, verifies the SHA-512 digest, downloads delta blocks via `.blockmap`, and restarts cleanly into the new version.

> **Windows SmartScreen:** Builds are not Authenticode code-signed yet, so Windows may prompt _"Windows protected your PC"_ on the first download. Click **More info** → **Run anyway**. In-app updates do not trigger this prompt.

---

## Building from Source (Windows)

**Prerequisites:**

- [Node.js](https://nodejs.org/) 24 and Git
- `pnpm`: `corepack enable pnpm` (version pinned in `packageManager`)
- Optional: Visual Studio 2022 Build Tools (_Desktop development with C++_). Without MSVC, `pnpm run ensure:electron-runtime` automatically pulls prebuilt checksum-pinned native addons.

```bash
git clone https://github.com/vishu6213/vshu.git
cd vshu
pnpm install
pnpm dev                 # launch Vshu in development mode
```

Build the Windows portable app &amp; NSIS installer:

```bash
pnpm run build:cli
pnpm run build:electron-vite
pnpm run ensure:electron-runtime
pnpm package:vshu        # outputs dist/Vshu/Vshu.exe & Vshu_Installer/Vshu-<version>-windows-setup.exe
```

Maintainers publishing a GitHub Release (`Vshu-<version>-windows-setup.exe`, `.blockmap`, and `latest.yml`) can follow [RELEASING.md](RELEASING.md).

---

## Useful Commands &amp; Vshu CLI

| Command              | Description                                           |
| :------------------- | :---------------------------------------------------- |
| `pnpm dev`           | Start Vshu in development mode                        |
| `pnpm typecheck`     | Run TypeScript typechecking across Node, CLI, and Web |
| `pnpm test`          | Run the test suite                                    |
| `pnpm lint`          | Run `oxlint` and static checks                        |
| `pnpm format`        | Format codebase with `oxfmt`                          |
| `pnpm package:vshu`  | Build the Windows app &amp; setup installer           |
| `pnpm release:build` | Clean full release build (`dist/` + `latest.yml`)     |

Vshu also ships a built-in `vshu` CLI (`out/cli/index.js`) and Windows launchers ([launch-vshu.bat](launch-vshu.bat) / [launch-vshu.vbs](launch-vshu.vbs)):

- `vshu status` — Inspect active workspaces, agents, and host status
- `vshu worktree` — Create, list, and clean up Git worktrees
- `vshu terminal` — Open, read, and send input to IDE terminals
- `vshu browser` — Open URLs, inspect elements, and capture screenshots

---

## Project Structure

- `src/main/` — Electron main process, worktree engine, PTYs, and host services
- `src/renderer/` — React UI, Monaco diffs, Native Chat, terminals, and embedded browser
- `src/cli/` — `vshu` CLI commands and runtime client
- `src/shared/` — Shared types, RPC contracts, and `vshu.yaml` hooks
- `mobile/` — Companion mobile web &amp; Expo app shell
- `native/` — Native Windows/cross-platform addons (`node-pty`, registry, security, notifications)
- `resources/` — App icons, bundled themes, plugins, and skill assets

---

## License

Vshu is open-source software licensed under the [MIT License](LICENSE).
