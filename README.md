# OpenSide

A local-first desktop browser for people and agents. Native Chromium tabs, an agent side panel, local memory, and a CLI/MCP interface. MIT licensed.

**Status: functional 0.1 alpha, not full Aside parity.** OpenSide is an independent implementation informed by Aside's public behavior and documentation, investigated with [REA](https://github.com/morluto/rea). It does not contain Aside source code, branding, or assets, and is not affiliated with Aside Computer Inc. The investigation did not recover the proprietary desktop application. See [the evidence and limitations](docs/investigation.md).

![OpenSide workspace interface preview](docs/preview.jpg)

The screenshot shows the interface-only preview; native browser behavior is covered by the desktop integration tests.

## Run locally

For the Windows desktop installer and portable editions, see [Windows setup](docs/windows.md). The installer includes both Intel/AMD x64 and ARM64 builds, desktop/Start menu shortcuts, and per-user installation. No Node.js installation is needed to use the packaged app.

Install Node.js 22 or later, then:

```sh
npm ci
npm start
```

A Linux x64 AppImage is also available in the repository's Releases. Mark it executable before launching. On systems without FUSE, use `./OpenSide-0.1.0.AppImage --appimage-extract-and-run`; this keeps Chromium's sandbox enabled.

Linux needs a graphical desktop and the system libraries required by Electron. Keep Chromium's sandbox enabled. Windows packages are cross-built and checked for binary architecture, bundled source, metadata, and archive integrity. Native Windows laptop runtime testing and macOS packaging remain unverified.

### Connect a model

Open **Settings**. Enter an OpenAI-compatible Chat Completions base URL, a model that supports tool calling, and an API key if required. Examples:

| Provider | Base URL | Model |
| --- | --- | --- |
| Local Ollama | `http://127.0.0.1:11434/v1` | An installed model with tool support |
| OpenAI | `https://api.openai.com/v1` | A tool-capable model available to your account |
| Other compatible provider | Its HTTPS API base URL | Its supported model ID |

Ollama's default model field is `llama3.2`; install or select a model yourself. OpenSide does not install models. A ChatGPT or Claude consumer subscription is not an API key, and subscription login is not implemented. You can also set `OPENSIDE_API_KEY` in the app process's environment.

Model requests include task messages, requested page text, and memory you ask the agent to retrieve. With a remote model, that content leaves your device. Keys use Electron's OS-backed encryption when a secure backend is available. With Linux's `basic_text` backend or an unavailable key store, keys remain in memory for the current session. Changing the provider endpoint clears a saved key; environment keys remain controlled by your environment.

### First task

1. Open a website in the address bar. Sign in manually if needed. The separate OpenSide profile retains sessions between launches.
2. Select **Ask OpenSide**, or press `Cmd/Ctrl+E`.
3. Ask it to summarize the page or compare open tabs.
4. Review activity in the side panel. Every automated click and fill requires **Approve once**, including calls from the CLI and MCP.

The agent cannot type into password fields. Take over for passwords, verification codes, payment data, and challenges. This is a DOM-based alpha: it does not yet support nested frame/shadow-root targeting, keyboard automation, or computer control.

## What works

- Real, isolated `WebContentsView` tabs with persistent cookies, navigation, bookmarks, and side-by-side split view.
- Agent tasks with bounded tool execution, visible activity, stop/resume, and persisted conversations.
- HTTP(S) navigation, page text and element snapshots, guarded click/fill, scroll, and viewport PNG capture through CLI/MCP. Snapshot refs expire on navigation or the next snapshot.
- User-controlled local memory with create, edit, search, and delete; agents get read-only search/read tools.
- Local recurring tasks while the app is open, with pause, run-now, and catch-up once after reopening. Each routine skips another scheduled run while its previous task is active.
- Local authenticated automation transport over a Unix socket or Windows named pipe; MCP over stdio.
- Light, dark, and system themes. Keyboard shortcuts for tabs, address bar, agent panel, and split view.

Split view uses the active tab and the first other website tab; nested panes and drag resizing are not implemented. Tab arrangement restores, but split layout currently resets after restart. Task project names are supported through the automation API; there is no project-management interface yet.

## CLI

Keep the desktop app open. From the source checkout:

```sh
node bin/openside.js tabs
node bin/openside.js open https://example.com
node bin/openside.js snapshot TAB_ID
node bin/openside.js exec "Summarize the page in my open tab and cite its URL"
node bin/openside.js task list
node bin/openside.js task inspect TASK_ID
node bin/openside.js task stop TASK_ID
node bin/openside.js task resume TASK_ID "Continue after checking the current page"
node bin/openside.js memory search "project"
node bin/openside.js screenshot TAB_ID screenshot.png
```

`exec` returns a task ID immediately. Inspect the task to see `running`, `completed`, `failed`, `stopped`, or `interrupted`. Tasks do not silently restart after a crash. A stopped or interrupted task resumes only on request. Provider calls have a 90-second timeout; each run has a 24-turn limit.

Use `click TAB_ID REF` or `fill TAB_ID REF TEXT` after a snapshot. They wait up to five minutes for approval in the desktop app. `run commands.json` executes a sequence of `{ "name": "browser_tabs", "arguments": {} }` tool calls; it is a declarative command runner, not an arbitrary JavaScript REPL. Run `node bin/openside.js --help` for the full list. Screenshot output refuses to overwrite existing files.

You may use `npm link` to register the `openside` command on your development machine. The packaged desktop app does not yet install a CLI command into your PATH.

## MCP

Configure an MCP client using absolute paths:

```json
{
  "mcpServers": {
    "openside": {
      "command": "node",
      "args": ["/absolute/path/to/openside/bin/openside.js", "mcp"]
    }
  }
}
```

The server exposes `browser_tabs`, `browser_open`, `browser_snapshot`, `browser_click`, `browser_fill`, `browser_scroll`, `browser_screenshot`, `memory_search`, and `memory_read`. It cannot approve its own actions or change model settings. Read tools can disclose signed-in page content to the connected client; only connect clients you trust. Approvals cover clicks and fills, not page reads or navigation.

## Data and development

Default data paths are `~/.config/openside` on Linux (or `$XDG_CONFIG_HOME/openside`), `~/Library/Application Support/openside` on macOS, and `%APPDATA%/openside` on Windows. `OPENSIDE_DATA_DIR` selects a separate profile; app and CLI must use the same directory. Workspace JSON stores memory and task history in plaintext with owner-only permissions. Chromium owns the persistent browsing profile. There is no cloud sync or telemetry.

```sh
npm test                 # Core, transport, and real MCP-client tests
npm run test:desktop     # Real Chromium + full app/model-fixture integration
npm run check            # Syntax validation
npm run preview          # Clearly labeled interface-only web preview
npm run pack             # Unpacked native app
npm run dist             # Installer for the current OS
npm run dist:win         # Windows x64 + ARM64 setup and portable ZIPs
npm run verify:win       # Windows binaries, bundles, ZIPs, and setup payloads
```

The desktop tests use temporary profiles and a local fixture website. The model transport is tested with a deterministic fixture, not a live LLM. The web preview stores only its own demo notes in browser local storage; it does not run a browser engine or model. Source and OS packaging are configured in `package.json`; [verification details](docs/verification.md) distinguish tested paths from unverified targets.

## Remaining work

This release does **not** include Aside's credential vault or autofill, browser-data import, Chrome extensions, downloads, passkeys, computer-use agent, remote host relay, cloud agents, third-party messaging connectors, subscription authentication, automatic memory extraction/consolidation, sync, arbitrary-code REPL, or production security audit. It does not claim benchmark parity. See [the feature matrix](docs/features.md) and [security boundaries](SECURITY.md).

Contributions are welcome; start with [CONTRIBUTING.md](CONTRIBUTING.md). Dependencies retain their own licenses. OpenSide's original code is [MIT](LICENSE).
