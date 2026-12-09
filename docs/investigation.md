# REA investigation and reconstruction boundaries

Investigation date: December 8, 2026 (America/Los_Angeles).

## Target and method

The requested target was `https://aside.com/`. [REA](https://github.com/morluto/rea) was checked out at commit `f62316495a9c037f401dbf84b354ba2212390e9b`; the published `rea-agents@7.0.0` CLI ran with an isolated Node 26.14.0 runtime because the host Node version was below REA's supported range. No global agent registration or system runtime was changed.

REA launched a fresh Chromium profile against the public homepage, captured DOM/accessibility/URL evidence and selected network response bodies, exported available script bytes, and performed static structure-only JavaScript analysis. No account sign-in, native installer execution, private endpoint probing, or credential access was performed. The desktop binary was not acquired or analyzed.

## Evidence ledger

| Step | Evidence ID | Observation and boundary |
| --- | --- | --- |
| Public homepage capture | `ev_14d82211153ea7f5a2bda505dd4e66dea1d51eaf89f7820d996f262dfd4465b5` | Controlled page load and final DOM/accessibility/URL capture completed. Overall capture is incomplete: events were not selected, some content was unavailable, and requests were still in flight. |
| Script export | `ev_cedda1ce8291d5c33525bb671297dd27ff6683cad243c7c587ae47129f07aefa` | 24 of 41 script source candidates were exportable. Export preserved source digests and missing-content states. |
| Static script analysis | `ev_f71044a6eab5668d78594cf8a975eb35a61dfa43e49d1d49ea97a4bd1f9199b0` | 24 JavaScript files parsed, 763,681 text bytes read, zero parse failures. Fifteen source examinations complete, nine limited; application coverage remains partial. Semantic IR was not requested; 288 semantic unknown records remain. |

Exported artifact digest: `444eb4827ab2805d3899ce4f9df1fb2099f916d9a5a89978029abf5e08ac924f`.

The capture and exported third-party scripts remain research intermediates outside this repository. This MIT release contains original implementation code, a sanitized factual ledger, and reproduction instructions, not redistributed vendor scripts or a recovered proprietary application.

## Findings

**Observed:** the public website advertises browser/computer agents, memory, credential handling, and developer interfaces. Captured script URLs include `/_next/static/immutable/chunks/`. That is evidence about the marketing site's assets, not the native browser architecture. Static analysis found no Electron window, preload, or IPC declarations in this selected web artifact; that bounded result says nothing about the desktop binary.

**Documented:** Aside describes native browser tasks, a page side panel, split views, local memory, routines, and CLI/MCP access in its public [browser](https://docs.aside.com/help/browser-basics.md), [memory](https://docs.aside.com/help/memory.md), [setup](https://docs.aside.com/help/get-started.md), and [developer](https://aside.com/developers.md) guides. These supplied the functional reference for OpenSide. Claims about cryptography, cloud routing, anti-bot performance, and benchmarks were not independently verified and are not implemented by analogy.

**Design choices:** Electron `WebContentsView`, a plain JavaScript renderer, a main-process task/tool owner, local JSON persistence, compatible Chat Completions requests, and a per-action approval broker are independently selected components. The transport uses a private local socket plus bearer authentication; it does not reproduce Aside's remote protocol.

**Unresolved:** Aside's native source layout, model harness, cloud services, proprietary protocols, credential manager internals, device security, import formats, and benchmark methodology. This project is a working subset and a basis for continued reconstruction, not a claim that all proprietary functionality was recovered.

## Reproduce the bounded investigation

Use an installed Chromium-family executable and a REA-supported Node runtime. Save this as `scenario.json`:

```json
{
  "browser": { "mode": "launch", "executable_path": "/absolute/path/to/chrome" },
  "start_url": { "url": "https://aside.com/" },
  "actions": [{ "step_id": "public-homepage", "action": "wait_for_timeout", "duration_ms": 1200 }],
  "capture": { "at_end": ["dom", "accessibility", "url"], "network": { "response_body": true } }
}
```

```sh
npx -y rea-agents@7.0.0 capture-browser-scenario scenario.json --detail summary --evidence_output /absolute/path/evidence.json --json
```

`--evidence_output` writes a bundle, not a standalone capture record. Extract `records[0]` into a separate JSON file, then:

```sh
npx -y rea-agents@7.0.0 export-web-scripts capture-record.json /absolute/path/new-script-directory --json
npx -y rea-agents@7.0.0 analyze-javascript-application /absolute/path/new-script-directory/files --semantic-analysis structure-only --detail summary --evidence_output /absolute/path/static-evidence.json --json
```

Output destinations must be new. Website changes produce different bytes and evidence IDs. REA's response-body capture uses Playwright API bytes, which are not guaranteed to be the original wire bytes. Static syntax does not establish runtime behavior or full feature coverage.
