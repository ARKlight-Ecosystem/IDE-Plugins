# Changelog

## 0.1.1 - logo update after initial testing
- `images/icon.png`: Updated to match ARKlight logo

## 0.1.0 — initial reference build

- `src/arklightClient.ts`: JSON-over-stdio client for `arklight search --serve`
  (search + accept ops, request/response correlation by id, startup/crash
  detection including ARKlight's non-interactive license gate).
- `src/hoverSchema.ts`: one-shot `arklight search NAME` wrapper for hover
  detail not available over `--serve`'s JSON protocol.
- `src/extension.ts`: completion provider, hover provider,
  `ARKlight: Restart Search Server` and `ARKlight: Search Component /
  Vocabulary…` commands, status bar item.
- `workspace-template/.vscode/extensions.json`: drop-in workspace
  recommendation so ARKlight projects can auto-suggest this extension on
  open.
