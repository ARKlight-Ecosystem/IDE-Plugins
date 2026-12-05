<table width="100%">
<tr>
<td width="160" valign="middle" align="center">

<img src="https://raw.githubusercontent.com/ARKlight-Ecosystem/ARKlight/main/ARKlight-logo.png" alt="Rei">

</td>
<td valign="middle">
<div align="center">

# ARKlight IDE Plugins

**Editor integrations for [ARKlight](https://github.com/ARKlight-Ecosystem/ARKlight) — all of them thin clients over ARKlight's own `arklight search --serve` endpoint, so every editor gets the same autocomplete, hover docs, and typo-tolerant lookups for free.**

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](vs-code/LICENSE)
[![VS Code build](https://img.shields.io/github/actions/workflow/status/ARKlight-Ecosystem/IDE-Plugins/publish-vscode.yml?branch=main&style=flat-square&label=vscode%20build&logo=githubactions&logoColor=white)](https://github.com/ARKlight-Ecosystem/IDE-Plugins/actions/workflows/publish-vscode.yml)
[![GitHub Stars](https://img.shields.io/github/stars/ARKlight-Ecosystem/IDE-Plugins?style=flat-square&logo=github)](https://github.com/ARKlight-Ecosystem/IDE-Plugins)
[![ARKlight](https://img.shields.io/badge/compiler-ARKlight-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/ARKlight-Ecosystem/ARKlight)

</div>
</td>
</tr>
</table>

## Editor support

[#editor-support](#editor-support)

| Editor | Status | Integration |
|---|---|---|
| **VS Code** | ✅ Reference build (not yet published to a marketplace) | [`vs-code/`](vs-code/) |
| **JetBrains** (PyCharm / WebStorm / IntelliJ) | 🚧 Planned, stub only | [`jetbrains/`](jetbrains/) |
| **Neovim** | 🚧 Planned, stub only | [`neovim/`](neovim/) |
| **Sublime Text** | 🚧 Planned, stub only | [`sublime-text/`](sublime-text/) |
| **Zed** | 🚧 Planned, stub only | [`zed/`](zed/) |

VS Code is first because it's where the client protocol got proven out; the rest are placeholders until someone (maybe you) picks one up.

## How these work

[#how-these-work](#how-these-work)

None of these integrations re-derive fuzzy matching, typo tolerance, closed-vocabulary validation, or usage-based re-ranking on their own. That logic lives exactly once, in ARKlight itself, behind `arklight search --serve` — a long-lived, line-delimited-JSON stdio server shaped the way an LSP server is, deliberately meant for "an editor/IDE extension to launch as a subprocess."

Every integration in this repo is a client for that one protocol: one bare JSON object per line, two operations (`search`, `accept`), no RPC envelope — not full Language Server Protocol. The VS Code build's [`src/arklightClient.ts`](vs-code/src/arklightClient.ts) is the reference implementation of that client; see its [Architecture note](vs-code/README.md#architecture-note) for the full rationale.

```
Your editor  ──(spawns)──▶  arklight search --serve
     │                              │
     │   {"op":"search", ...}       │
     ├─────────────────────────────▶│
     │                              │
     │   {"name":..., "score":...}  │
     │◀─────────────────────────────┤
     │                              │
     │   {"op":"accept", "name":...}│   (boosts usage-ranking signal
     ├─────────────────────────────▶│    for later lookups this session)
```

## Contributing an editor integration

[#contributing-an-editor-integration](#contributing-an-editor-integration)

Picking up one of the planned stubs, or adding one not listed:

1. Open an issue first — so effort doesn't get duplicated and so the stub's own README (if one exists) can be updated instead of left stale.
2. Read [`vs-code/README.md`](vs-code/README.md) in full, especially **Architecture note** and **What this extension does *not* do (yet)** — the gaps documented there (no live diagnostics, hover shelling out to the one-shot CLI, typo-tolerance only covering components) are ARKlight-level limitations, not VS-Code-specific ones, and apply to every editor equally.
3. Reuse the protocol, not the TypeScript — `arklightClient.ts` is a reference for the wire format, not something to port line-by-line into another language's idioms.
4. Match the discovery pattern where the editor supports it: an activation/trigger on `site.py` / `pyproject.toml` presence, plus a drop-in recommendation file analogous to [`vs-code/workspace-template/.vscode/extensions.json`](vs-code/workspace-template/.vscode/extensions.json), so a workspace can suggest the integration before anyone's gone looking for it.

## License

[#license](#license)

Each editor's subdirectory carries its own license — check that subdirectory's README before assuming one applies ecosystem-wide.
