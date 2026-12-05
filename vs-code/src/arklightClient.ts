/*---------------------------------------------------------------------------
 * Client for ARKlight's "Stage 9 -- IDE Interface Endpoint"
 * (`arklight search --serve`).
 *
 * This is deliberately NOT built on `vscode-languageclient`: that library
 * speaks real Language Server Protocol (JSON-RPC 2.0 framed with
 * Content-Length headers), and `arklight search --serve` speaks its own,
 * much smaller protocol instead -- one bare JSON object per line, no
 * JSON-RPC envelope, exactly two operations ("search", "accept"). Pointing
 * `vscode-languageclient` at it would fail on the first handshake. Patterned
 * on the general *shape* of the official lsp-sample's client/server split
 * (see https://github.com/microsoft/vscode-extension-samples/tree/main/lsp-sample)
 * -- a long-lived child process, request/response correlated by id -- but
 * every line below is original, written for this specific, smaller protocol.
 * -------------------------------------------------------------------------*/

import * as cp from 'child_process';
import * as readline from 'readline';

export interface SearchSignals {
	lexical: number;
	structural: number;
	usage: number;
	known_typo: number;
}

export interface RankedResult {
	name: string;
	score: number;
	signals: SearchSignals;
	weights_used: Record<string, number>;
}

export interface SearchRequestOptions {
	limit?: number;
	near?: string | null;
}

/** Thrown for a clean `{"ok": false, "error": "..."}` response -- i.e. the
 * server understood the request and rejected it (bad op, unknown `--near`
 * symbol, etc). Distinct from a transport-level failure (process died,
 * license not accepted), which callers see as a rejected promise instead. */
export class ArklightSearchError extends Error {}

/** Thrown when the child process could not even start serving requests --
 * most commonly ARKlight's own license gate: a fresh, non-interactive
 * install (no TTY, no ARKLIGHT_ACCEPT_LICENSE) fails fast rather than
 * blocking on a stdin prompt that would otherwise corrupt this protocol's
 * own stdin stream. See `README.md`'s "First run" section. */
export class ArklightStartupError extends Error {}

type Pending = {
	resolve: (value: RankedResult[]) => void;
	reject: (err: Error) => void;
};

export class ArklightClient {
	private proc: cp.ChildProcessWithoutNullStreams | undefined;
	private rl: readline.Interface | undefined;
	private pending = new Map<number, Pending>();
	private nextId = 1;
	private startupStderr: string[] = [];
	private ready: Promise<void> | undefined;
	private disposed = false;

	constructor(
		private readonly executablePath: string,
		private readonly onServerDied: (reason: string) => void,
	) {}

	/** Lazily spawns `arklight search --serve` on first use; safe to call
	 * repeatedly -- returns the same in-flight/']completed start each time. */
	private async start(): Promise<void> {
		if (this.ready) {
			return this.ready;
		}
		this.ready = new Promise<void>((resolveStart, rejectStart) => {
			const proc = cp.spawn(this.executablePath, ['search', '--serve'], {
				env: { ...process.env },
			});
			this.proc = proc;

			// Stage 9's own docs are explicit that a malformed line never
			// kills the server -- but the *process itself* can still exit
			// (license gate, executable not found, etc), which is what we
			// actually have to guard against here.
			let settled = false;

			proc.once('error', (err) => {
				if (!settled) {
					settled = true;
					rejectStart(new ArklightStartupError(
						`Could not launch '${this.executablePath} search --serve': ${err.message}`,
					));
				}
			});

			proc.stderr.on('data', (chunk: Buffer) => {
				this.startupStderr.push(chunk.toString('utf8'));
			});

			proc.once('spawn', () => {
				if (!settled) {
					settled = true;
					resolveStart();
				}
			});

			proc.once('exit', (code) => {
				const stderrText = this.startupStderr.join('').trim();
				const reason = stderrText.length > 0
					? stderrText
					: `arklight search --serve exited with code ${code}`;
				if (!settled) {
					settled = true;
					rejectStart(new ArklightStartupError(reason));
				} else {
					// Died mid-session (not at startup) -- let the extension
					// know so it can show a status-bar warning and offer a
					// restart, rather than every in-flight request just
					// silently timing out with no explanation.
					this.failAllPending(new ArklightStartupError(reason));
					if (!this.disposed) {
						this.onServerDied(reason);
					}
				}
			});

			const rl = readline.createInterface({ input: proc.stdout });
			rl.on('line', (line) => this.handleLine(line));
			this.rl = rl;
		});
		return this.ready;
	}

	private failAllPending(err: Error): void {
		for (const { reject } of this.pending.values()) {
			reject(err);
		}
		this.pending.clear();
	}

	private handleLine(line: string): void {
		const trimmed = line.trim();
		if (trimmed.length === 0) {
			return;
		}
		let parsed: { id?: number; ok?: boolean; results?: RankedResult[]; error?: string };
		try {
			parsed = JSON.parse(trimmed);
		} catch {
			// A response line that isn't valid JSON isn't something the
			// documented protocol should ever produce; drop it rather than
			// crash the extension host over one bad line.
			return;
		}
		const id = parsed.id;
		if (typeof id !== 'number' || !this.pending.has(id)) {
			return;
		}
		const pending = this.pending.get(id)!;
		this.pending.delete(id);
		if (parsed.ok) {
			pending.resolve(parsed.results ?? []);
		} else {
			pending.reject(new ArklightSearchError(parsed.error ?? 'unknown error from arklight search --serve'));
		}
	}

	/** `op: "search"` -- see arklight/search/endpoint.py's module docstring
	 * for the full request/response shape this mirrors. */
	async search(query: string, options: SearchRequestOptions = {}): Promise<RankedResult[]> {
		await this.start();
		const id = this.nextId++;
		const request: Record<string, unknown> = { id, op: 'search', query };
		if (options.limit !== undefined) {
			request.limit = options.limit;
		}
		if (options.near) {
			request.near = options.near;
		}
		return new Promise<RankedResult[]>((resolve, reject) => {
			this.pending.set(id, { resolve, reject });
			this.writeRequest(request, reject);
		});
	}

	/** `op: "accept"` -- records that `name` was chosen, so later searches
	 * in this same long-lived process rank it higher (confirmed live during
	 * manual testing: a plain exact-name search's `usage` signal visibly
	 * rose from 0.0 to ~0.5 immediately after an `accept` for that name). */
	async accept(name: string): Promise<void> {
		await this.start();
		const id = this.nextId++;
		return new Promise<void>((resolve, reject) => {
			this.pending.set(id, { resolve: () => resolve(), reject });
			this.writeRequest({ id, op: 'accept', name }, reject);
		});
	}

	private writeRequest(request: Record<string, unknown>, reject: (err: Error) => void): void {
		if (!this.proc || this.proc.exitCode !== null) {
			reject(new ArklightStartupError('arklight search --serve is not running'));
			return;
		}
		this.proc.stdin.write(JSON.stringify(request) + '\n');
	}

	dispose(): void {
		this.disposed = true;
		this.rl?.close();
		this.proc?.stdin.end();
		this.proc?.kill();
	}
}
