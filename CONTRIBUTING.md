# Contributing

Use Node.js 22 or later and `npm ci`. Keep changes focused and document observable behavior. Run `npm test`, `npm run check`, and `npm run test:desktop` for changes to the native browser, task lifecycle, renderer bridge, or automation API. Desktop tests need a graphical Linux session (CI uses Xvfb).

An optional GitHub Actions template is provided at `docs/ci-check.yml`. An owner with workflow-write permission can copy it to `.github/workflows/check.yml`. It is not active in this repository: the publishing OAuth connection did not have the GitHub `workflow` scope. No account permissions were changed.

Windows release packaging uses `npm run dist:win`, followed by `npm run verify:win`. The NSIS setup contains both x64 and ARM64 payloads; the portable ZIPs are separate. The cross-build uses electron-builder's existing NSIS uninstaller parser instead of executing an intermediate EXE under Wine. This narrow adapter is pinned to electron-builder 26.18.0 and the standard installer template; revalidate it before updating the builder. Native Windows builds use the standard builder path. Builds without a configured code-signing certificate are unsigned. Packaging verification does not replace installing and running on native Windows hardware.

Use a separate `OPENSIDE_DATA_DIR` for development. Never commit a browser profile, API keys, captures containing private account information, or copied proprietary code/assets. Public product research belongs in a factual ledger with provenance and explicit unknowns. Original contributions are licensed under MIT; third-party dependencies retain their own terms.

The browser owner controls native views, the agent owner controls task lifecycle, and the approval broker controls consequential browser actions. CLI and MCP must use the same validation and approval path. They must never approve their own requests or gain the renderer's settings privileges.

Changes that add credential storage, computer use, imports, remote access, downloads, or arbitrary code execution need a concrete design and security review before implementation. Add meaningful regression tests for new boundaries rather than duplicating implementation details.
