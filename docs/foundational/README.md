# Foundational Docs Index

The design rationale and wire protocol behind every editor integration in
this repo — the editor-tooling equivalent of
[ARKlight's own `docs/Foundational/`](https://github.com/ARKlight-Ecosystem/ARKlight/tree/main/docs/Foundational),
scoped to how an editor talks to `arklight search --serve` rather than to
the compiler itself.

## Pages

- **[`PROTOCOL.md`](PROTOCOL.md)** — the wire format itself: request and
  response shapes for `search` and `accept`, extracted from the only
  working implementation. Start here if you're porting to a new editor.
- **[`WHY-NOT-LSP.md`](WHY-NOT-LSP.md)** — why this is a custom
  JSON-over-stdio protocol instead of real Language Server Protocol, what
  that trade-off buys ARKlight, and what it costs every editor integration
  (most acutely one built around LSP natively — see
  [`../../zed/README.md`](../../zed/README.md)).
- **[`LICENSE-GATE.md`](LICENSE-GATE.md)** — the one startup failure every
  integration has to detect and handle specially: a from-source ARKlight
  install refusing to start `--serve` non-interactively until its license
  is accepted.
- **[`USAGE-RANKING.md`](USAGE-RANKING.md)** — what calling `accept`
  actually buys a client (session-scoped re-ranking toward what was
  chosen), and why it's worth wiring up rather than treated as optional
  telemetry.

## Where the ground truth lives

All four pages above are extracted from, and should stay consistent with,
the only working implementation:
[`../../vs-code/src/arklightClient.ts`](../../vs-code/src/arklightClient.ts)
(protocol + startup/license handling) and
[`../../vs-code/src/extension.ts`](../../vs-code/src/extension.ts) (the
license-gate UI flow). If code and docs ever disagree, the code is right —
open an issue rather than trusting this page.
