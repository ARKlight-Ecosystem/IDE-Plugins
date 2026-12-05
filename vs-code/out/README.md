# Build Output

Compiled JavaScript, generated from [`../src/`](../src/) by
`tsc -p ./` (invoked as `npm run compile`; see
[`../README.md#building-and-running-locally`](../README.md#building-and-running-locally)).
This is what `package.json`'s `"main": "./out/extension.js"` actually
loads — nothing here should be hand-edited, since the next `npm run
compile` overwrites it from `src/` unconditionally.

| File | Compiled from |
|---|---|
| `extension.js` (+ `.js.map`) | [`../src/extension.ts`](../src/extension.ts) |
| `arklightClient.js` (+ `.js.map`) | [`../src/arklightClient.ts`](../src/arklightClient.ts) |
| `hoverSchema.js` (+ `.js.map`) | [`../src/hoverSchema.ts`](../src/hoverSchema.ts) |

**Worth knowing:** this directory's compiled output is currently committed
to the repo, and there's no `.gitignore` anywhere under `vs-code/`
excluding it. That's unusual for build output — normally `out/` would be
generated fresh (locally, or by the
[publish workflow](../../.github/workflows/publish-vscode.yml)) rather than
tracked in git, since it's fully derived from `src/` and will drift out of
sync with it the moment someone edits `src/` without re-running
`npm run compile` before committing. Not something this stub fixes on its
own — flagging it here so whoever adds a `.gitignore` later has the
context for why `out/` specifically should go in it.
