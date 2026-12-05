/*---------------------------------------------------------------------------
 * Hover detail: required props, children, Bind()-ability for a component;
 * args/permissions/backends for a PlatformAPI; extra props for a behavior;
 * etc.
 *
 * This deliberately does NOT go through `arklight search --serve`'s JSON
 * protocol -- that endpoint's `search` op only ever returns
 * {name, score, signals, weights_used} (see arklight/search/ranking.py's
 * `RankedResult`). The full schema detail only exists in the plain CLI's
 * pretty-printed one-shot path (`arklight.cli.search.search_component`),
 * so hover shells out to that instead and renders its text. If ARKlight
 * ever adds a `"detail"` field (or similar) to the `search --serve` JSON
 * response, this whole module collapses into one more field read from the
 * client in arklightClient.ts -- tracked as a known gap, not a permanent
 * design choice.
 * -------------------------------------------------------------------------*/

import * as cp from 'child_process';

export interface LookupResult {
	/** True for an exact hit (component or JS-vocabulary name); false for a
	 * miss, in which case `suggestions` holds the typo-tolerant guesses
	 * ARKlight's own CLI already computed (note: per the CLI's documented
	 * behavior, "did you mean" only covers the component vocabulary --
	 * a typo'd Action/Derive/Predicate/PlatformAPI name currently gets no
	 * suggestion here either, just `found: false` with empty suggestions). */
	found: boolean;
	/** Raw stdout, trimmed. Rendered as-is (inside a fenced code block) --
	 * reformatting it risks silently drifting from whatever the installed
	 * `arklight` version's own wording says. */
	raw: string;
	suggestions: string[];
}

const DID_YOU_MEAN = /Did you mean: (.+)\?\s*$/;
const NOT_FOUND = /^No component named '.*' found\.?/;

/** Runs `arklight search NAME` (the one-shot, non-serve form) and returns
 * its result. Resolves to `found: false` on a clean "no match" -- only
 * rejects for a real failure (executable missing, license gate, etc). */
export function lookupOneShot(executablePath: string, name: string): Promise<LookupResult> {
	return new Promise((resolve, reject) => {
		const proc = cp.execFile(
			executablePath,
			['search', name],
			{ env: { ...process.env }, timeout: 5000 },
			(error, stdout, stderr) => {
				const text = (stdout || stderr || '').trim();
				if (error && text.length === 0) {
					reject(new Error(`'${executablePath} search ${name}' failed: ${error.message}`));
					return;
				}
				if (NOT_FOUND.test(text)) {
					const match = text.match(DID_YOU_MEAN);
					const suggestions = match
						? match[1].split(',').map((s) => s.trim()).filter(Boolean)
						: [];
					resolve({ found: false, raw: text, suggestions });
					return;
				}
				resolve({ found: true, raw: text, suggestions: [] });
			},
		);
		// execFile's own `timeout` option sends SIGTERM; nothing else to do
		// here, but keeping a handle silences an "unused" lint on `proc`
		// in case a future edit adds e.g. cancellation-token wiring.
		void proc;
	});
}
