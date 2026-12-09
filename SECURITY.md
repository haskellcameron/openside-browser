# Security boundaries

OpenSide is an unaudited alpha. It has not established production browser or credential-manager security parity.

Remote pages run in sandboxed, context-isolated Chromium views without Node integration or a privileged preload. Only the packaged shell can invoke UI commands; sender, main frame, and shell URL are checked. Navigation is limited to HTTP(S); the shell cannot navigate to remote sites. Remote page permissions and downloads are denied in this release.

Browser inspection/action scripts run in an isolated world. Snapshots exclude editable values, password values, explicitly hidden content, and non-rendered text. They can still include private or sensitive information displayed on a page, in labels, links, and screenshots. Content and task messages may be sent to the selected model or MCP client. Password fields cannot be filled by the agent, but this is not a general sensitive-data detector.

All automated click/fill calls wait for one-time human approval. Approvals expire after five minutes and are canceled on task stop or app shutdown. Refs are capture-local and checked for continued attachment and unchanged page URL after approval. Dynamic same-page changes can still alter the meaning of an action. Inspect the live page before approving. Reads and URL navigation do not require approval; connected agents can read your signed-in pages. There is no per-origin agent access control yet.

The automation API binds to a private Unix socket or Windows named pipe. A random per-launch bearer token is stored in an owner-only descriptor file. It never exposes settings, approval resolution, or direct JavaScript evaluation. This isolates the automation protocol, not arbitrary programs running under your OS account. Windows ACL behavior and packaging have not been tested.

Workspace memory, tasks, and model outputs are local plaintext JSON with owner-only file modes on POSIX. Chromium stores cookies in its profile. Provider API keys use OS-backed `safeStorage` encryption when available. Linux's `basic_text` fallback is rejected for persistent key storage. A key kept in session memory is lost on quit. No telemetry is included. Debug logs and task outputs can still contain sensitive page information; do not commit your profile.

The native app is not code signed, auto-updated, or independently audited in this release. Keep Electron current and review dependency updates before publishing a production build. Use private test profiles for development. Do not disable Chromium's sandbox to work around a launch failure; install required system libraries and use the sandbox supported by your OS.

To report a vulnerability, contact the repository owner privately through their GitHub profile. Do not post credentials, cookie databases, or private browsing data in an issue.
