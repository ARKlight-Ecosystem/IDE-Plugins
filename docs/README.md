# Docs Index

Ecosystem-wide documentation for ARKlight **editor integrations** — the
stuff that applies across every editor in this repo (VS Code, and
eventually [JetBrains](../jetbrains/), [Neovim](../neovim/),
[Sublime Text](../sublime-text/), [Zed](../zed/)), rather than to any one
of them specifically. If it's about VS Code's own settings or build steps,
that lives in [`../vs-code/README.md`](../vs-code/README.md) instead; this
index is for what's shared.

## What's here

- **[`foundational/`](foundational/)** — the wire protocol
  (`arklight search --serve`'s `search`/`accept` JSON-over-stdio ops) and
  the design rationale every editor integration in this repo builds on.
  Mirrors the shape of
  [ARKlight's own `docs/Foundational/`](https://github.com/ARKlight-Ecosystem/ARKlight/tree/main/docs/Foundational),
  scoped to the editor-tooling layer instead of the compiler itself.

## What's not here yet

This index itself, and `foundational/`, are stubs — the real protocol
write-up (message shapes, the license-gate detection sequence, the
usage-ranking `accept` call) currently lives only as prose inside
[`../vs-code/README.md`](../vs-code/README.md) and as working code in
[`../vs-code/src/arklightClient.ts`](../vs-code/src/arklightClient.ts).
Pulling that into a standalone, editor-agnostic spec here is exactly the
kind of groundwork a JetBrains/Neovim/Sublime/Zed contributor would want
before porting the client — see
[the contributing section of the top-level README](../README.md#contributing-an-editor-integration).
