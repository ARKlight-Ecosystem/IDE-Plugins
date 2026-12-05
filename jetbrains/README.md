# ARKlight for JetBrains IDEs

**Status: 🚧 Planned — not yet started.**

A JetBrains plugin (PyCharm, WebStorm, IntelliJ IDEA, and anything else built
on the IntelliJ Platform) providing the same component autocomplete, hover
docs, and typo-tolerant "did you mean" lookups as the
[VS Code build](../vs-code/) — all backed by ARKlight's own
`arklight search --serve` endpoint, so no ranking or fuzzy-matching logic
gets reimplemented here either.

## Why this doesn't exist yet

VS Code was deliberately the first and only reference implementation, so the
`search`/`accept` wire protocol could get proven out once before being ported
anywhere else. Nobody has picked this one up yet.

## What it would look like

The IntelliJ Platform SDK (Kotlin or Java) would play the same role
`src/extension.ts` plays in the VS Code build:

- A completion contributor wrapping the same `search` op.
- A documentation provider for hover, the same way `hoverSchema.ts` shells
  out to `arklight search NAME` for the VS Code build.
- A tool-window or action (IntelliJ's equivalent of VS Code's Quick Pick)
  for `ARKlight: Search Component / Vocabulary…`.
- Project-open detection (`site.py` / `pyproject.toml` present) in place of
  VS Code's `workspaceContains` activation events, for the same "activate
  itself with no action needed" behavior.
- A `.idea`-side equivalent of
  [`../vs-code/workspace-template/.vscode/extensions.json`](../vs-code/workspace-template/.vscode/extensions.json)
  — JetBrains IDEs don't have a direct analogue today, so this would need
  its own design pass rather than a straight port.

## Want to build this?

1. Open an issue on this repo first, so effort doesn't get duplicated.
2. Read the [ARKlight IDE Plugins index](../README.md) and the
   [VS Code build's README](../vs-code/README.md) in full — especially
   **Architecture note** and **What this extension does *not* do (yet)**,
   since those gaps are ARKlight-level limitations that apply here too, not
   VS-Code-specific ones.
3. Treat [`../vs-code/src/arklightClient.ts`](../vs-code/src/arklightClient.ts)
   as the protocol reference, not something to transliterate line-by-line
   into Kotlin.

## License

Not yet decided — will be set once work on this integration actually
begins. Apache-2.0 (matching the VS Code build) is the likely default
unless there's a reason specific to the JetBrains Plugin Marketplace to
choose otherwise.
