# Foundational Docs Index

The design rationale and wire protocol behind every editor integration in
this repo — the editor-tooling equivalent of
[ARKlight's own `docs/Foundational/`](https://github.com/ARKlight-Ecosystem/ARKlight/tree/main/docs/Foundational),
scoped to how an editor talks to `arklight search --serve` rather than to
the compiler itself.

## What belongs here (not written up as its own page yet)

- **The protocol.** One bare JSON object per line over stdio, two
  operations — `search` and `accept` — no RPC envelope. Explicitly **not**
  Language Server Protocol (no `Content-Length` framing, no JSON-RPC 2.0
  envelope), which matters most for a future LSP-based editor (see
  [`../../zed/README.md`](../../zed/README.md), which would need a shim
  precisely because of this).
- **Why a custom protocol instead of LSP.** `arklight search --serve` was
  built to match an existing, working CLI surface
  (`arklight/search/endpoint.py`, `arklight/search/ranking.py`'s
  `RankedResult`) rather than to speak a general-purpose spec — the
  trade-off being a much smaller surface to implement per editor, at the
  cost of not getting LSP's existing client ecosystem for free.
- **The license-gate handshake.** A from-source ARKlight build refuses to
  start `--serve` non-interactively until its license is accepted, and
  deliberately won't fall back to prompting on stdin (reserved for the JSON
  protocol). Every editor integration needs to detect that specific failure
  message and hand the person a real terminal, the way the VS Code build's
  "Open Terminal" button does.
- **Usage-aware ranking.** Why `accept` exists at all: it's what lets
  ARKlight's own scorer bias later lookups in the same session toward
  what was actually picked, rather than only ever using static lexical
  signals.

## Where this actually lives today

All of the above is currently documented as prose in
[`../../vs-code/README.md`](../../vs-code/README.md) (see **Why this
exists** and **Architecture note**) and encoded as working code in
[`../../vs-code/src/arklightClient.ts`](../../vs-code/src/arklightClient.ts).
Extracting it into standalone pages here — so a JetBrains, Neovim, Sublime,
or Zed contributor doesn't have to reverse-engineer the protocol out of a
TypeScript client — is open work; see
[the top-level README's contributing section](../../README.md#contributing-an-editor-integration).
