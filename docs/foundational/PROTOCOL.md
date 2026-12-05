# The Wire Protocol

What any editor integration in this repo actually speaks to, extracted from
the only working implementation — [`../../vs-code/src/arklightClient.ts`](../../vs-code/src/arklightClient.ts).
If this page and that file ever disagree, the code is correct and this page
is stale; file an issue.

## Starting the server

```
arklight search --serve
```

A long-lived subprocess, spawned once and reused for the life of the editor
session. It reads requests from stdin and writes responses to stdout, one
bare JSON object per line each way — **not** JSON-RPC, no `Content-Length`
framing, nothing an off-the-shelf LSP client understands. A malformed line
is dropped silently rather than killing the server, but the *process* can
still exit outright (most commonly the [license gate](LICENSE-GATE.md)) —
that's the failure mode every client actually has to handle.

## Requests

Every request carries a client-assigned `id` (a plain incrementing integer
in the reference client) so responses can be correlated back to the call
that caused them — necessary because requests can be in flight concurrently
over the same stdin/stdout pair.

### `search`

```json
{"id": 1, "op": "search", "query": "Picture", "limit": 8, "near": "Container"}
```

- `query` — required.
- `limit` — optional; how many ranked results to return.
- `near` — optional, a "personalized PageRank"-style ranking bias toward a
  symbol ARKlight's own usage graph has already seen used. Passing a name
  the graph hasn't seen produces a clean rejected response (see below), not
  a crash.

Response, on success:

```json
{"id": 1, "ok": true, "results": [
  {
    "name": "Picture",
    "score": 0.83,
    "signals": {"lexical": 0.9, "structural": 0.4, "usage": 0.0, "known_typo": 0.0},
    "weights_used": {"lexical": 0.5, "structural": 0.2, "usage": 0.2, "known_typo": 0.1}
  }
]}
```

`signals` and `weights_used` are returned for transparency / debugging, not
because a client is expected to re-derive the `score` from them — treat
`score` as the one field to actually rank on.

### `accept`

```json
{"id": 2, "op": "accept", "name": "Picture"}
```

Tells the server a completion was actually chosen. This is the entire
mechanism behind [usage-aware ranking](USAGE-RANKING.md) — see that page
for what it does and why it exists; this page only covers the shape of the
call itself. Response is the same envelope with no `results` field:

```json
{"id": 2, "ok": true}
```

### Rejection (either op)

```json
{"id": 3, "ok": false, "error": "no symbol named 'Bogus' in the usage graph"}
```

A clean rejection — the server understood the request and said no (unknown
`near` symbol, bad op name, etc). The reference client surfaces this as a
distinct error type (`ArklightSearchError`) from a transport-level failure
(`ArklightStartupError`, covering "the process itself is gone"), since a
caller generally wants to handle "you asked for something invalid" very
differently from "the server died."

## What this protocol deliberately doesn't give you

- **No schema detail in `search`'s response** — no required props, no
  children-acceptance, no `Bind()`-ability, no `PlatformAPI` permissions.
  That detail only exists in the plain CLI's pretty-printed output
  (`arklight search NAME`, no `--serve`), which is why the reference
  client's hover feature shells out to that separately rather than reading
  it from `--serve`. See [`hoverSchema.ts`](../../vs-code/src/hoverSchema.ts)
  for that one-shot path, and the top-level README's **What this extension
  does *not* do (yet)** for the "if ARKlight ever adds a `detail` field,
  this collapses into one more field" framing.
- **No push notifications.** Every message is a direct response to a
  request with a matching `id` — the server never sends anything
  unprompted. There's no equivalent of LSP's `textDocument/publishDiagnostics`
  here, which is also why [no live diagnostics](../../vs-code/README.md)
  are possible against this endpoint at all.
- **Typo-tolerance only for components.** An unresolved
  `Action.*`/`Derive.*`/`Predicate.*`/`PlatformAPI.*` name gets a clean
  `found: false`-equivalent with no suggestions — documented as ARKlight's
  own limitation, not something a client-side workaround can paper over.

See [WHY-NOT-LSP.md](WHY-NOT-LSP.md) for why the protocol looks like this
instead of being real LSP.
