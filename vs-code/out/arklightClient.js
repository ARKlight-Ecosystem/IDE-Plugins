"use strict";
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
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ArklightClient = exports.ArklightStartupError = exports.ArklightSearchError = void 0;
const cp = __importStar(require("child_process"));
const readline = __importStar(require("readline"));
/** Thrown for a clean `{"ok": false, "error": "..."}` response -- i.e. the
 * server understood the request and rejected it (bad op, unknown `--near`
 * symbol, etc). Distinct from a transport-level failure (process died,
 * license not accepted), which callers see as a rejected promise instead. */
class ArklightSearchError extends Error {
}
exports.ArklightSearchError = ArklightSearchError;
/** Thrown when the child process could not even start serving requests --
 * most commonly ARKlight's own license gate: a fresh, non-interactive
 * install (no TTY, no ARKLIGHT_ACCEPT_LICENSE) fails fast rather than
 * blocking on a stdin prompt that would otherwise corrupt this protocol's
 * own stdin stream. See `README.md`'s "First run" section. */
class ArklightStartupError extends Error {
}
exports.ArklightStartupError = ArklightStartupError;
class ArklightClient {
    constructor(executablePath, onServerDied) {
        this.executablePath = executablePath;
        this.onServerDied = onServerDied;
        this.pending = new Map();
        this.nextId = 1;
        this.startupStderr = [];
        this.disposed = false;
    }
    /** Lazily spawns `arklight search --serve` on first use; safe to call
     * repeatedly -- returns the same in-flight/']completed start each time. */
    async start() {
        if (this.ready) {
            return this.ready;
        }
        this.ready = new Promise((resolveStart, rejectStart) => {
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
                    rejectStart(new ArklightStartupError(`Could not launch '${this.executablePath} search --serve': ${err.message}`));
                }
            });
            proc.stderr.on('data', (chunk) => {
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
                }
                else {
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
    failAllPending(err) {
        for (const { reject } of this.pending.values()) {
            reject(err);
        }
        this.pending.clear();
    }
    handleLine(line) {
        const trimmed = line.trim();
        if (trimmed.length === 0) {
            return;
        }
        let parsed;
        try {
            parsed = JSON.parse(trimmed);
        }
        catch {
            // A response line that isn't valid JSON isn't something the
            // documented protocol should ever produce; drop it rather than
            // crash the extension host over one bad line.
            return;
        }
        const id = parsed.id;
        if (typeof id !== 'number' || !this.pending.has(id)) {
            return;
        }
        const pending = this.pending.get(id);
        this.pending.delete(id);
        if (parsed.ok) {
            pending.resolve(parsed.results ?? []);
        }
        else {
            pending.reject(new ArklightSearchError(parsed.error ?? 'unknown error from arklight search --serve'));
        }
    }
    /** `op: "search"` -- see arklight/search/endpoint.py's module docstring
     * for the full request/response shape this mirrors. */
    async search(query, options = {}) {
        await this.start();
        const id = this.nextId++;
        const request = { id, op: 'search', query };
        if (options.limit !== undefined) {
            request.limit = options.limit;
        }
        if (options.near) {
            request.near = options.near;
        }
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.writeRequest(request, reject);
        });
    }
    /** `op: "accept"` -- records that `name` was chosen, so later searches
     * in this same long-lived process rank it higher (confirmed live during
     * manual testing: a plain exact-name search's `usage` signal visibly
     * rose from 0.0 to ~0.5 immediately after an `accept` for that name). */
    async accept(name) {
        await this.start();
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve: () => resolve(), reject });
            this.writeRequest({ id, op: 'accept', name }, reject);
        });
    }
    writeRequest(request, reject) {
        if (!this.proc || this.proc.exitCode !== null) {
            reject(new ArklightStartupError('arklight search --serve is not running'));
            return;
        }
        this.proc.stdin.write(JSON.stringify(request) + '\n');
    }
    dispose() {
        this.disposed = true;
        this.rl?.close();
        this.proc?.stdin.end();
        this.proc?.kill();
    }
}
exports.ArklightClient = ArklightClient;
//# sourceMappingURL=arklightClient.js.map