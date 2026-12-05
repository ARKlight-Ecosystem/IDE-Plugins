# ARKlight for Zed

**Status: 🚧 Planned — not yet started.**

A Zed extension providing the same component autocomplete, hover docs, and
typo-tolerant "did you mean" lookups as the [VS Code build](../vs-code/) —
all backed by ARKlight's own `arklight search --serve` endpoint, so no
ranking or fuzzy-matching logic gets reimplemented here either.

## Why this doesn't exist yet

VS Code was deliberately the first and only reference implementation, so the
`search`/`accept` wire protocol could get proven out once before being ported
anywhere else. Nobody has picked this one up yet.

## What it would look like

Important to get right up front: `arklight search --serve` speaks its **own**
small JSON-over-stdio protocol — one bare JSON object per line, two
operations (`search`, `accept`), no RPC envelope. Zed extensions are
WebAssembly components built around the real Language Server Protocol, so
this would most likely need a small local LSP-shim process translating
LSP's `textDocument/completion` and `textDocument/hover` requests into
`search`/`accept` calls against the ARKlight subprocess, rather than a
direct 1:1 port of `src/extension.ts`'s approach.

- The Rust extension (`extension.toml` + `src/lib.rs`, per Zed's extension
  API) would spawn and own the shim process, mirroring the subprocess
  lifecycle management `arklightClient.ts` handles for the VS Code build
  (including detecting ARKlight's non-interactive license-gate message on
  first run).
- Completions and hover would flow through Zed's standard LSP client
  plumbing once the shim speaks LSP, rather than through custom providers.
- A command for the same `ARKlight: Search Component / Vocabulary…` lookup
  via Zed's command palette.
- `site.py` / `pyproject.toml` detection in place of VS Code's
  `workspaceContains` activation events.

## Want to build this?

1. Open an issue on this repo first, so effort doesn't get duplicated.
2. Read the [ARKlight IDE Plugins index](../README.md) and the
   [VS Code build's README](../vs-code/README.md) in full — especially
   **Architecture note** and **What this extension does *not* do (yet)**,
   since those gaps are ARKlight-level limitations that apply here too, not
   Zed-specific ones.
3. Treat [`../vs-code/src/arklightClient.ts`](../vs-code/src/arklightClient.ts)
   as the protocol reference for the shim, not something to transliterate
   line-by-line into Rust.

## License

Not yet decided — will be set once work on this integration actually
begins. Apache-2.0 (matching the VS Code build) is the likely default.
