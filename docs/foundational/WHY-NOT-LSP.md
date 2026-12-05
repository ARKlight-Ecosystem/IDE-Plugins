# Why Not Language Server Protocol

The question every new contributor asks first, usually while reaching for
`vscode-languageclient` or their editor's equivalent LSP client library —
and the reason that reach fails on the first handshake.

## The short version

`arklight search --serve` was built to expose an **existing, working CLI
surface** — `arklight/search/endpoint.py`, scoring logic in
`arklight/search/ranking.py` — over a long-lived process, not to implement
a general-purpose editor protocol. The result is a protocol shaped
*structurally* like LSP (a spawned child process, request/response
correlated by id, one connection per editor session) but speaking its own,
much smaller wire format instead of JSON-RPC 2.0 over `Content-Length`
framing. See [PROTOCOL.md](PROTOCOL.md) for exactly what it looks like.

## Why this was the right trade-off for ARKlight itself

- **Smaller surface, once.** Two operations (`search`, `accept`) versus
  LSP's much larger method set (`initialize`, `textDocument/didOpen`,
  `textDocument/completion`, `textDocument/hover`, capability negotiation,
  …). Every op added here is deliberate; a full LSP server would need to at
  least stub out the methods a client expects to call even if most return
  nothing useful yet.
- **No incremental analysis to expose.** ARKlight's compiler only does full
  builds — there's no as-you-type analysis layer backing something like
  `textDocument/publishDiagnostics` would need. A real LSP server implies a
  promise ("I understand your document as you type it") this endpoint was
  never built to keep; the custom protocol doesn't accidentally imply that
  promise by existing.
- **Reuses what already worked.** The scoring, typo-tolerance, and
  closed-vocabulary validation in `arklight/search/ranking.py` predate any
  editor-integration plan. Wrapping that existing logic in a thin
  JSON-over-stdio shell was far less work than re-architecting it to speak
  LSP's method/capability model from scratch.

## What this costs every editor integration

The trade-off is real, not just a footnote:

- **No existing LSP client library can be pointed at this.** VS Code's
  reference client ([`arklightClient.ts`](../../vs-code/src/arklightClient.ts))
  is a from-scratch implementation for exactly this reason — it does *not*
  use `vscode-languageclient`, despite that being the obvious first choice
  for "editor talks to a language-ish tool."
- **An LSP-native editor needs a shim, not a direct port.** This matters
  most for an editor whose extension model is built *around* LSP rather
  than alongside it — see [`../../zed/README.md`](../../zed/README.md),
  which would need a small process translating LSP's
  `textDocument/completion`/`textDocument/hover` into this protocol's
  `search`/`accept`, rather than speaking this protocol directly the way
  the VS Code and (planned) Neovim/Sublime/JetBrains integrations can.
- **No free ecosystem tooling.** Generic LSP debugging/proxying tools,
  editor-agnostic test harnesses, and the like don't apply here — anything
  built for this protocol has to be built for this protocol specifically.

## If this ever changes

If a future ARKlight version adds real LSP support as a separate serve
mode, that would be additive — existing clients built against today's
`search`/`accept` protocol would keep working unless `--serve` itself is
removed. Nothing here assumes that's planned; it's just the one hedge worth
naming for whoever reads this page years from now wondering if it's still
accurate.
