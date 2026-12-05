# Usage-Aware Ranking

Why the `accept` operation exists at all, and what it's actually buying an
editor integration beyond "logging telemetry nobody reads."

## The problem it solves

A purely static ranker — lexical closeness, structural fit, known-typo
distance — ranks the same query the same way every single time, for every
person, forever. That's a reasonable default, but it can't reflect
something true within one editing session: if someone just picked
`Container` three times in a row, a plain `Con` query probably means
`Container` again, not whatever ranks higher by lexical score alone.

## How it actually works

Calling `accept` with a name (see [PROTOCOL.md](PROTOCOL.md) for the exact
request shape) records that this name was chosen. ARKlight's own scorer
then factors that into the `usage` signal on later `search` calls **within
the same long-lived `--serve` process** — this is session-scoped, not a
persisted preference that follows a person across editor restarts or
machines.

Confirmed during manual testing of the reference client: a plain exact-name
search's `usage` signal visibly rose from `0.0` to roughly `0.5`
immediately after an `accept` call for that same name. That's an observed
result from one test pass, not a documented guarantee of a specific
numeric jump — treat the exact magnitude as illustrative, not a contract to
depend on.

## What a client is responsible for

The protocol doesn't call `accept` automatically — a client has to decide
*when* a completion counts as "chosen" and call it at that moment. In the
VS Code build, that's wired to the editor's own completion-acceptance
event (choosing a suggestion from the list), not merely hovering it or
having it appear as a candidate. Calling `accept` too eagerly (e.g. on
every candidate shown rather than the one actually picked) would defeat the
signal's purpose — it's meant to track what was used, not what was merely
offered.

## What this isn't

- **Not cross-session.** Restarting `arklight search --serve` (including
  via **ARKlight: Restart Search Server**) resets it — there's no on-disk
  profile being built up per person or per project.
- **Not a substitute for the static signals.** `usage` is one of four
  components in `signals` (alongside `lexical`, `structural`,
  `known_typo`) — see [PROTOCOL.md](PROTOCOL.md)'s response shape. A
  never-accepted name can still rank highly on lexical/structural grounds
  alone.
- **Not applicable to every vocabulary.** Nothing here changes the fact
  that typo-tolerant suggestions only cover the component vocabulary today
  (see [PROTOCOL.md](PROTOCOL.md)'s "what this protocol deliberately
  doesn't give you") — usage-ranking and typo-tolerance are separate
  mechanisms that happen to live in the same `search` response.

## Why every editor integration should wire this up

Skipping `accept` isn't a correctness bug — a client that never calls it
just gets the static ranking every time, which still works. But it means
giving up the one piece of this protocol that makes suggestions feel
like they're adapting to what someone's actually doing, for the cost of
one extra call at the moment a completion is accepted. Worth treating as
a required part of a complete port, not an optional nice-to-have bolted
on afterward.
