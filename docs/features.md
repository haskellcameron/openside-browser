# Feature matrix

The reference is Aside's [browser guide](https://docs.aside.com/help/browser-basics.md), [developer guide](https://aside.com/developers.md), [memory guide](https://docs.aside.com/help/memory.md), and [getting-started guide](https://docs.aside.com/help/get-started.md), read December 8, 2026. Their descriptions establish advertised behavior, not independently verified internals.

| Capability | OpenSide 0.1 |
| --- | --- |
| Standalone desktop browsing | Implemented with Electron/Chromium; Linux tested |
| Persistent sessions | Separate persistent Chromium profile; no import |
| Vertical tabs and bookmarks | Implemented; ordering UI not yet available |
| Split view | Two equal side-by-side website views; resets on restart |
| In-browser agent | Implemented with configurable compatible model transport |
| Inspectable task activity | Implemented: tool names/statuses, answer, errors |
| Task stop/resume | Implemented; interrupted runs require explicit resume |
| Local tasks and project labels | Persisted; project labels through API only |
| Routines | Local intervals while open; no cloud wake or cron |
| CLI | Implemented from a source checkout |
| MCP | Implemented over stdio using the official SDK |
| Browser automation | Snapshot refs, click, fill, scroll, screenshot; main document only |
| JavaScript REPL | Not implemented; JSON command runner is available |
| Memory | Manual notes, text search, read-only agent access |
| Automatic memory extraction, Git/Obsidian sources | Not implemented |
| API-key models and local Ollama | Configurable; fixture transport tested; live models unverified |
| Consumer ChatGPT/Claude login | Not implemented |
| Action approvals | All automated click/fill calls require one-time human approval |
| Encrypted credential vault/autofill | Not implemented; provider keys can use OS encryption |
| Password-manager extensions/passkeys | Not implemented |
| File downloads, imports, extensions | Not implemented |
| Desktop control and file tools | Not implemented |
| Remote hosts, cloud agents, messaging, sync | Not implemented |
| Windows installers | Universal x64/ARM64 NSIS setup and portable ZIP builds; native Windows runtime unverified |
| macOS installers | Build target configured; OS behavior unverified |

OpenSide's conservative action approvals are its own design choice. There is no claim that this policy reproduces Aside's classifier or security implementation.
