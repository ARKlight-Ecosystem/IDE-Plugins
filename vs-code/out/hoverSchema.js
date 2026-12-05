"use strict";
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
exports.lookupOneShot = lookupOneShot;
const cp = __importStar(require("child_process"));
const DID_YOU_MEAN = /Did you mean: (.+)\?\s*$/;
const NOT_FOUND = /^No component named '.*' found\.?/;
/** Runs `arklight search NAME` (the one-shot, non-serve form) and returns
 * its result. Resolves to `found: false` on a clean "no match" -- only
 * rejects for a real failure (executable missing, license gate, etc). */
function lookupOneShot(executablePath, name) {
    return new Promise((resolve, reject) => {
        const proc = cp.execFile(executablePath, ['search', name], { env: { ...process.env }, timeout: 5000 }, (error, stdout, stderr) => {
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
        });
        // execFile's own `timeout` option sends SIGTERM; nothing else to do
        // here, but keeping a handle silences an "unused" lint on `proc`
        // in case a future edit adds e.g. cancellation-token wiring.
        void proc;
    });
}
//# sourceMappingURL=hoverSchema.js.map