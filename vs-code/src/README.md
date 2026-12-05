# Source Code

TypeScript source for the VS Code extension, compiled to `../out/` by
`npm run compile` (see [`../README.md#building-and-running-locally`](../README.md#building-and-running-locally)).

| File | What it does |
|---|---|
| [`extension.ts`](extension.ts) | Entry point. Registers the completion provider, hover provider, the `ARKlight: Restart Search Server` and `ARKlight: Search Component / Vocabulary…` commands, and the status bar item. |
| [`arklightClient.ts`](arklightClient.ts) | The JSON-over-stdio client for `arklight search --serve` — `search`/`accept` ops, request/response correlation by id, startup and crash detection (including ARKlight's non-interactive license-gate message). This is the file to treat as the protocol reference if porting to another editor; see [`../../README.md#contributing-an-editor-integration`](../../README.md#contributing-an-editor-integration). |
| [`hoverSchema.ts`](hoverSchema.ts) | A separate, one-shot wrapper around `arklight search NAME` (the plain-text CLI, not `--serve`'s JSON protocol) for the richer hover detail — props, children, `PlatformAPI` permissions — that the JSON `search` op doesn't return. See [`../README.md`](../README.md)'s **What this extension does *not* do (yet)** for why this split exists. |

Does not use `vscode-languageclient` — see
[`../README.md#architecture-note`](../README.md#architecture-note) for why
`arklight search --serve`'s own protocol doesn't fit a real LSP client.
