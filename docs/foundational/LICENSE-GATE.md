# The License-Gate Handshake

Every editor integration talking to `arklight search --serve` has to
handle one specific startup failure correctly, or a from-source ARKlight
install looks broken on first run instead of just unconfigured.

## What actually happens

A fresh ARKlight install built from source (`pip install -e .`) won't start
`arklight search --serve` until its license terms have been accepted once.
Confirmed by hand, with neither a TTY nor `ARKLIGHT_ACCEPT_LICENSE` set in
the environment: it fails **immediately**, with a clear, actionable
message — it does not hang waiting on an interactive prompt.

That matters because `--serve`'s own stdin is reserved for the
[JSON request protocol](PROTOCOL.md) — falling back to an interactive
"accept? [y/n]" prompt on that same stdin would corrupt the protocol
stream for any client that had already started sending requests. ARKlight
refusing to do that, and failing fast with a message instead, is what
makes a clean client-side recovery possible at all.

A plain `pip install arklight` from PyPI (a pre-built wheel) does **not**
hit this — only a from-source build does.

## What a client has to do with that failure

The reference client ([`arklightClient.ts`](../../vs-code/src/arklightClient.ts))
surfaces this as an `ArklightStartupError` — the same error type used for
any failure that happens before the server starts serving requests at all
(executable not found, crashed immediately, etc). What makes the license
gate specifically actionable rather than just another opaque startup
failure is pattern-matching the message text itself:

```ts
if (/license terms haven't been accepted/i.test(reason)) {
  // offer an "Open Terminal" action instead of a generic error
}
```

(see `extension.ts`'s `reportStartupError`). On a match, the VS Code build
offers an **Open Terminal** button that runs `arklight search --serve`
directly in a real interactive terminal — letting the person answer the
prompt once, by hand, outside the protocol stream entirely. Afterward,
**ARKlight: Restart Search Server** (`arklight.restartServer`) picks the
now-licensed install back up.

Any other startup failure (ARKlight not installed, wrong executable path,
etc.) falls through to a generic warning instead — **Show Output** /
**Restart** — since there's nothing more specific to offer.

## What a new editor integration needs to replicate

1. Treat a failure to even start `--serve` as distinct from a clean `{"ok":
   false, ...}` rejection of a well-formed request — see
   [PROTOCOL.md](PROTOCOL.md)'s distinction between transport-level and
   application-level failures.
2. Pattern-match the startup failure text for the license-gate message
   specifically, rather than treating every startup failure identically.
3. Give the person a real, interactive terminal to answer the prompt in —
   not an attempt to proxy the accept/decline prompt through the
   integration's own UI, which would require re-parsing a CLI prompt format
   that isn't part of the documented protocol at all.
4. Provide an explicit "try again now" action once they're done, rather
   than expecting them to reload the whole editor.
