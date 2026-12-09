# Contributing

Use Node.js 22 or later and `npm ci`. Keep changes focused and document observable behavior. Run `npm test`, `npm run check`, and `npm run test:desktop` for changes to the native browser, task lifecycle, renderer bridge, or automation API. Desktop tests need a graphical Linux session (CI uses Xvfb).

An optional GitHub Actions template is provided at `docs/ci-check.yml`. An owner with workflow-write permission can copy it to `.github/workflows/check.yml`. It is not active in this repository: the publishing OAuth connection did not have the GitHub `workflow` scope. No account permissions were changed.

Use a separate `OPENSIDE_DATA_DIR` for development. Never commit a browser profile, API keys, captures containing private account information, or copied proprietary code/assets. Public product research belongs in a factual ledger with provenance and explicit unknowns. Original contributions are licensed under MIT; third-party dependencies retain their own terms.

The browser owner controls native views, the agent owner controls task lifecycle, and the approval broker controls consequential browser actions. CLI and MCP must use the same validation and approval path. They must never approve their own requests or gain the renderer's settings privileges.

Changes that add credential storage, computer use, imports, remote access, downloads, or arbitrary code execution need a concrete design and security review before implementation. Add meaningful regression tests for new boundaries rather than duplicating implementation details.
