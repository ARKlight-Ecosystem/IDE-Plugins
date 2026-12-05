# ARKlight for Sublime Text

**Status: 🚧 Planned — not yet started.**

A Sublime Text package providing the same component autocomplete, hover
docs, and typo-tolerant "did you mean" lookups as the
[VS Code build](../vs-code/) — all backed by ARKlight's own
`arklight search --serve` endpoint, so no ranking or fuzzy-matching logic
gets reimplemented here either.

## Why this doesn't exist yet

VS Code was deliberately the first and only reference implementation, so the
`search`/`accept` wire protocol could get proven out once before being ported
anywhere else. Nobody has picked this one up yet.

## What it would look like

Sublime's `plugin_host` (the Python 3.8 environment Sublime's own API runs
in) would play the same role `src/extension.ts` plays in the VS Code build:

- An `EventListener` subclass implementing `on_query_completions`, wrapping
  the same `search` op.
- An `on_hover` handler for hover detail, the same way `hoverSchema.ts`
  shells out to `arklight search NAME` for the VS Code build.
- A command (`arklight_search_component`) exposed through the Command
  Palette for the same `ARKlight: Search Component / Vocabulary…` lookup,
  using `show_quick_panel`.
- A project-settings check (`site.py` / `pyproject.toml` present in the
  open folder) in place of VS Code's `workspaceContains` activation events.
- Distribution via [Package Control](https://packagecontrol.io/), Sublime's
  closest equivalent to a marketplace — this is also where the analogue of
  [`../vs-code/workspace-template/.vscode/extensions.json`](../vs-code/workspace-template/.vscode/extensions.json)
  would need its own design, since Sublime has no built-in
  "recommend an extension for this project" mechanism today.

## Want to build this?

1. Open an issue on this repo first, so effort doesn't get duplicated.
2. Read the [ARKlight IDE Plugins index](../README.md) and the
   [VS Code build's README](../vs-code/README.md) in full — especially
   **Architecture note** and **What this extension does *not* do (yet)**,
   since those gaps are ARKlight-level limitations that apply here too, not
   VS-Code-specific ones.
3. Treat [`../vs-code/src/arklightClient.ts`](../vs-code/src/arklightClient.ts)
   as the protocol reference, not something to transliterate line-by-line
   into Python.

## License

Not yet decided — will be set once work on this integration actually
begins. Apache-2.0 (matching the VS Code build) is the likely default.
