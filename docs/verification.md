# Verification

Verified on Linux x64, December 8, 2026, using Node 24.18.0 and Electron 45.6.2. A graphical desktop was available. This is development verification, not an independent security audit.

## Passing checks

`npm test`: 12 passing tests covering URL normalization and rejected privileged schemes, tool argument validation, memory persistence and editing, interrupted task recovery, one-time approvals, stop/expiry cancellation, model/tool round trips, provider errors, task stopping, authenticated local transport, and a real official-SDK MCP client over stdio.

`npm run test:desktop`: two real Electron integration programs passed:

1. Chromium loaded a local fixture page. The test verified renderer isolation settings, extracted rendered page context, excluded password/input/hidden values, refused password filling, waited for approval before a fill and click, verified the changed DOM, rejected stale refs, captured a nonempty PNG, opened two equal split panes, and cleaned up views.
2. The actual app booted with its privileged preload and native shell. A fixture task traveled through the local API, actual browser page, model-compatible endpoint, browser snapshot tool, persisted task record, and renderer state notification. The task completed with text grounded in the fixture page. An external settings command was rejected. **The model endpoint was a deterministic local fixture, not a live model.**

`npm run check`: source JavaScript syntax validation passed.

These checks ran locally. GitHub Actions is supplied as `ci-check.yml`, an inactive template, because the publishing OAuth token did not have workflow-write scope. No hosted CI result is claimed.

`npm run pack`: Linux x64 unpacked application built successfully with electron-builder.

`npm run dist -- --linux AppImage`: Linux x64 AppImage built successfully. The packaged AppImage launched with `--appimage-extract-and-run`, created an isolated profile, and answered the source CLI's authenticated `status` call. This verifies packaged startup and transport, not full installer integration on other Linux distributions. FUSE launch was not tested.

The web interface was inspected in a real browser through the computer-use tool. Home and agent panel rendered. A synthetic memory was created, displayed, and found again after reloading. The preview screenshot is in `preview.jpg`. Preview behavior does not establish native browsing capability; that evidence comes from the real Electron tests.

## Unverified or limited

- Live model quality and provider compatibility: no tool-capable local model or provider key was configured. The existing local Ollama installation contained only an embedding model. Configure a tool-capable model in Settings before live use.
- macOS/Windows runtime, installer signing, native key-store behavior across platforms, passkey behavior, and Windows pipe ACLs were not tested.
- This alpha does not support automation inside nested frames or shadow roots, reliable custom widgets, rich keyboard interaction, automatic downloads, or arbitrary desktop apps.
- The approval path is tested on deterministic pages; it is not proof against malicious same-page mutation, prompt injection, compromised dependencies, or arbitrary Chromium vulnerabilities.
- No end-to-end tests used private user accounts, sent messages, made purchases, or filled real credentials.
- Aside's proprietary app internals and benchmark results were not verified. [The investigation ledger](investigation.md) describes the precise research scope.

## Windows desktop release — December 9, 2026

Version 0.1.1 was cross-built on Linux x64 with Electron 45.6.2, electron-builder 26.18.0, and its pinned NSIS 1.2.1 toolset. The generated universal setup contains both Intel/AMD x64 and ARM64 applications. Separate portable ZIPs are also included. No code-signing certificate was configured; these alpha artifacts are unsigned.

`npm run dist:win` passed. The build uses electron-builder's existing `UninstallerReader` to extract the generated uninstaller instead of executing it under Wine. The standard NSIS installer template and default native Windows build path are retained. No Windows executable was run to produce this cross-build.

`npm run verify:win` passed. It parsed each PE executable and checked its native machine type (`0x8664` for x64, `0xaa64` for ARM64), product name, version resource, and icon; inspected both packaged application archives and required source files; tested both ZIP archives; parsed the setup program's version resources and NSIS header; extracted and tested both embedded payload archives; and verified that those payloads contain the two distinct native executables.

The 12 core/transport tests and two Linux Electron integration programs passed after the portability changes. The native app integration also checked that shortcut hints follow the desktop platform. Syntax checks passed for all 14 source/build scripts. File-URL conversion in the checker and MCP client test now uses `fileURLToPath`; POSIX permission assertions are conditional on a POSIX host.

Native Windows installation, browser runtime, named-pipe permissions, DPAPI behavior, and ARM64 hardware execution remain unverified. The installer is configured for per-user installation without elevation and preserves app data on uninstall; those installation behaviors still need a native Windows acceptance check. Packaging checks do not establish native runtime correctness.
