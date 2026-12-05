<table width="100%">
<tr>
<td width="140" valign="middle" align="center">

<img src="https://raw.githubusercontent.com/ARKlight-Ecosystem/ARKlight/main/ARKlight-logo.png" alt="Rei">

</td>
<td valign="middle">
<div align="center">

# ARKlight Language Support for VS Code

**Component autocomplete, hover docs, and typo-tolerant "did you mean" lookups for ARKlight — reusing ARKlight's own built-in IDE endpoint rather than reimplementing search/ranking from scratch.**

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)
[![Build](https://img.shields.io/github/actions/workflow/status/ARKlight-Ecosystem/IDE-Plugins/publish-vscode.yml?branch=main&style=flat-square&label=build&logo=githubactions&logoColor=white)](https://github.com/ARKlight-Ecosystem/IDE-Plugins/actions/workflows/publish-vscode.yml)
[![Marketplace](https://img.shields.io/badge/marketplace-not%20yet%20published-lightgrey?style=flat-square&logo=visualstudiocode&logoColor=white)](#publishing)
[![VS Code Engine](https://img.shields.io/badge/vscode-%5E1.85.0-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white)](package.json)

</div>
</td>
</tr>
</table>

> **Status:** reference implementation, built and manually verified against
> `arklight` `0.70.2` (`main`). Not yet published to the Marketplace — see
> [Publishing](#publishing) below.
>
> Looking for another editor? See the [ARKlight IDE Plugins](../README.md)
> index — VS Code is the reference build; JetBrains, Neovim, Sublime Text,
> and Zed are planned.

## Why this exists

`arklight search --serve` is a real, working IDE-integration endpoint
ARKlight already ships (`arklight/search/endpoint.py`, added alongside the
CLI flag at `v0.064`+) — a long-lived, line-delimited-JSON stdio server,
deliberately shaped the way an LSP server is, for "an editor/IDE extension
to launch as a subprocess". This extension is that subprocess's client: it
reuses ARKlight's own fuzzy-matching, typo-tolerance, closed-vocabulary
validation, and usage-based re-ranking, instead of re-deriving any of that
in TypeScript.

What you get:

- **Autocomplete** for components (`Picture`, `Container`, …) and the
  closed JS vocabulary (`Action.*`, `Derive.*`, `Predicate.*`,
  `PlatformAPI.*`, `on_click`/`on_reveal` behaviors, event modifiers),
  ranked by ARKlight's own scorer (lexical + structural + usage +
  known-typo signals).
- **Hover** showing the full schema ARKlight's CLI already knows — required
  props, whether a component accepts children, `Bind()`-ability; args,
  permissions, and implementing backend(s) for a `PlatformAPI`; and so on.
- **Usage-aware ranking that improves per-session**: accepting a completion
  calls ARKlight's own `--accept`, which the engine uses to boost that
  name's `usage` signal on later lookups in the same session.
- **`ARKlight: Search Component / Vocabulary…`** command — a Quick Pick
  wrapping the same `search`/`accept` ops, for when you want to look
  something up without typing it into a file first.

## What this extension does *not* do (yet)

Being upfront about the actual gaps found while building this, rather than
papering over them:

- **No live diagnostics.** ARKlight's compiler only does full builds — there
  is no incremental/as-you-type analysis layer to hook into, so there's no
  "red squiggly under a missing required prop" here. Hover will at least
  tell you a name doesn't exist and suggest the nearest real ones.
- **Hover shells out to the one-shot CLI, not `--serve`.** The JSON
  `search` op only ever returns `{name, score, signals, weights_used}` (see
  `arklight/search/ranking.py`'s `RankedResult`) — no props, no children, no
  `PlatformAPI` permissions. That richer detail only exists in the CLI's
  plain-text pretty-printer (`arklight search NAME`, no `--serve`), so
  that's what hover actually calls, once per hover, parsing plain text. If
  a future ARKlight version adds this detail to the JSON response, hover
  should move onto it — one field, not a rewrite.
- **Typo-tolerant "did you mean" only covers components.** This is
  ARKlight's own documented limitation, not something this extension
  papers over: an unresolved `Action.*`/`Derive.*`/`Predicate.*`/
  `PlatformAPI.*` name currently gets no suggestion either in the CLI or
  here.
- **`--retrieve-doc` isn't wired up.** It only works from an ARKlight
  *source checkout* (`docs/` isn't packaged into the installed wheel), so
  it isn't something a normal `pip install arklight` user's extension
  install can lean on.

## First run: ARKlight's license gate

A fresh ARKlight install (built from source, i.e. `pip install -e .`) won't
start `search --serve` until its license terms are accepted — and, because
`--serve`'s own stdin is reserved for the JSON protocol, it correctly
refuses to fall back to an interactive stdin prompt when there's no TTY.
Confirmed by hand: with neither a TTY nor `ARKLIGHT_ACCEPT_LICENSE` set, it
fails immediately with a clean, actionable message instead of hanging.

This extension detects that exact message and offers an **Open Terminal**
button that runs `arklight search --serve` directly so you can accept the
prompt once, interactively. After that, **ARKlight: Restart Search Server**
picks it back up. (A `pip install arklight` from PyPI, i.e. a pre-built
wheel, does not hit this at all — only a from-source build does.)

## Discovery: how a workspace picks this up automatically

Two complementary mechanisms, deliberately mirroring how a `SKILL.md`'s
frontmatter lets an agent decide *on its own* that a skill applies, without
anyone naming it:

1. **`package.json`'s `activationEvents`** —
   `workspaceContains:**/site.py` and `workspaceContains:**/pyproject.toml`
   — mean this extension activates itself the moment VS Code opens a
   workspace that looks like an ARKlight project, with no action needed
   from whoever's already installed it.
2. **`workspace-template/.vscode/extensions.json`** — copy this file's
   `recommendations` entry into any ARKlight project's own
   `.vscode/extensions.json` (ideally something `arklight new` scaffolds
   automatically going forward) and VS Code will *offer to install this
   extension* the moment anyone else opens that workspace, before they've
   ever heard of it or searched the Marketplace.

Point 1 handles "I already have it, make it relevant"; point 2 handles "I
don't have it yet, tell me it exists."

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `arklight.enable` | `true` | Turn all of the above off without uninstalling. |
| `arklight.executablePath` | `"arklight"` | Path to the `arklight` executable (whatever environment it should run in). |
| `arklight.near` | `""` | Optional `--near` bias (see ARKlight's own CLI reference — must name a symbol ARKlight's usage graph has actually seen used, or lookups using it error). |
| `arklight.suggestionLimit` | `8` | Forwarded as `limit`. Keep ≥ 1 — ARKlight's engine does not itself reject 0 or a negative value (confirmed: it's a bare Python slice, so a negative number silently returns far more results than intended, not an error). |

## Building and running locally

```bash
npm install
npm run compile
```

Then open this folder in VS Code and press **F5** (Run Extension) to try
it in an Extension Development Host. Open or create a folder containing a
`site.py` to see it activate (check the ARKlight status bar item,
bottom-right).

## Publishing

Not yet published. To publish for real:

1. Register a Marketplace publisher ID and replace `"publisher"` in
   `package.json` (currently a placeholder, `arklight-ecosystem`).
2. `npm install -g @vscode/vsce && vsce package` to produce a `.vsix`, or
   `vsce publish` directly.
3. Swap the `"repository"`/`"bugs"`/`"homepage"` URLs in `package.json` for
   the real repo once this lives somewhere other than a reference build.

## Architecture note

This does **not** use `vscode-languageclient` — that library speaks real
Language Server Protocol (JSON-RPC 2.0, `Content-Length`-framed), and
`arklight search --serve` speaks its own much smaller protocol instead: one
bare JSON object per line, two operations (`search`, `accept`), no RPC
envelope. `src/arklightClient.ts` is a from-scratch client for that
specific protocol. The general shape — a long-lived child process,
providers registered against `vscode.languages.*` — follows the pattern in
Microsoft's own [`vscode-extension-samples`](https://github.com/microsoft/vscode-extension-samples)
(`completions-sample`, `lsp-sample`), used here as an architectural
reference under that repo's MIT license; no code from it is reproduced
here verbatim.

## License

Apache 2.0 — see `LICENSE`.
