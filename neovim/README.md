# ARKlight for Neovim

**Status: 🚧 Planned — not yet started.**

A Neovim plugin providing the same component autocomplete, hover docs, and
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
operations (`search`, `accept`), no RPC envelope. It is **not** Language
Server Protocol, so this would be a plain Lua plugin spawning and talking to
that subprocess directly, not something registered through `nvim-lspconfig`
or any existing LSP client machinery.

A Lua plugin would play the same role `src/extension.ts` plays in the VS
Code build:

- An `nvim_buf_attach`/completion-source integration (e.g. via a `cmp` or
  `blink.cmp` source) wrapping the same `search` op.
- A `vim.lsp.buf.hover()`-style floating-window handler for hover detail,
  the same way `hoverSchema.ts` shells out to `arklight search NAME` for
  the VS Code build.
- A user command (`:ArklightSearch`) for the same
  `ARKlight: Search Component / Vocabulary…` lookup, likely via
  `vim.ui.select()`.
- Autocommands on `BufEnter`/`DirChanged` checking for `site.py` /
  `pyproject.toml`, in place of VS Code's `workspaceContains` activation
  events.

## Want to build this?

1. Open an issue on this repo first, so effort doesn't get duplicated.
2. Read the [ARKlight IDE Plugins index](../README.md) and the
   [VS Code build's README](../vs-code/README.md) in full — especially
   **Architecture note** and **What this extension does *not* do (yet)**,
   since those gaps are ARKlight-level limitations that apply here too, not
   VS-Code-specific ones.
3. Treat [`../vs-code/src/arklightClient.ts`](../vs-code/src/arklightClient.ts)
   as the protocol reference, not something to transliterate line-by-line
   into Lua.

## License

Not yet decided — will be set once work on this integration actually
begins. Apache-2.0 (matching the VS Code build) is the likely default.
