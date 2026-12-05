/*---------------------------------------------------------------------------
 * ARKlight Language Support -- extension entry point.
 *
 * Does not use `vscode-languageclient` (see arklightClient.ts for why --
 * `arklight search --serve` is a smaller, bespoke protocol, not real LSP).
 * Everything below is original code; only the general provider-registration
 * *shape* follows the public API patterns shown in Microsoft's own
 * `completions-sample` and `lsp-sample`
 * (https://github.com/microsoft/vscode-extension-samples), used here as an
 * architectural reference per that repo's MIT license.
 * -------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { ArklightClient, ArklightSearchError, ArklightStartupError, RankedResult } from './arklightClient';
import { lookupOneShot } from './hoverSchema';

const SELECTOR: vscode.DocumentSelector = [{ language: 'python', scheme: 'file' }];
const WORD_PATTERN = /[A-Za-z_][A-Za-z0-9_]*/;
const ACCEPT_COMMAND = 'arklight._internal.accept';

let client: ArklightClient | undefined;
let statusBarItem: vscode.StatusBarItem;
let outputChannel: vscode.OutputChannel;
let startupNoticeShown = false;

function config() {
	const cfg = vscode.workspace.getConfiguration('arklight');
	return {
		enable: cfg.get<boolean>('enable', true),
		executablePath: cfg.get<string>('executablePath', 'arklight'),
		near: cfg.get<string>('near', '').trim() || undefined,
		suggestionLimit: cfg.get<number>('suggestionLimit', 8),
	};
}

function setStatus(text: string, tooltip: string, warning = false): void {
	statusBarItem.text = `$(symbol-misc) ${text}`;
	statusBarItem.tooltip = tooltip;
	statusBarItem.backgroundColor = warning
		? new vscode.ThemeColor('statusBarItem.warningBackground')
		: undefined;
	statusBarItem.show();
}

/** Surfaces a startup failure exactly once per activation in a way that
 * actually tells the person what to do -- in particular ARKlight's license
 * gate, confirmed by hand to fail fast with a clear, non-interactive-safe
 * message rather than hanging on a stdin prompt that would corrupt this
 * protocol's own stdin stream. */
function reportStartupError(reason: string): void {
	outputChannel.appendLine(`[arklight] ${reason}`);
	setStatus('ARKlight (not running)', reason, true);
	if (startupNoticeShown) {
		return;
	}
	startupNoticeShown = true;

	if (/license terms haven't been accepted/i.test(reason)) {
		vscode.window
			.showWarningMessage(
				'ARKlight: license terms not yet accepted for this install, so the search server can\'t start non-interactively.',
				'Open Terminal',
				'Dismiss',
			)
			.then((choice) => {
				if (choice === 'Open Terminal') {
					const terminal = vscode.window.createTerminal('ARKlight license');
					terminal.show();
					terminal.sendText('arklight search --serve', false);
					outputChannel.appendLine(
						'[arklight] Run the command above once, answer the license prompt, then "ARKlight: Restart Search Server".',
					);
				}
			});
		return;
	}

	vscode.window
		.showWarningMessage(`ARKlight search server problem: ${reason}`, 'Show Output', 'Restart')
		.then((choice) => {
			if (choice === 'Show Output') {
				outputChannel.show();
			} else if (choice === 'Restart') {
				vscode.commands.executeCommand('arklight.restartServer');
			}
		});
}

function startClient(): void {
	client?.dispose();
	startupNoticeShown = false;
	const { executablePath } = config();
	setStatus('ARKlight (starting…)', `Launching '${executablePath} search --serve'`);
	client = new ArklightClient(executablePath, (reason) => reportStartupError(reason));
	// Warm the process immediately rather than waiting for the first
	// completion request, so a startup failure (license gate, missing
	// executable) surfaces right away instead of on the user's first
	// keystroke.
	client.search('Container', { limit: 1 }).then(
		() => setStatus('ARKlight', `'${executablePath} search --serve' is running`),
		(err: Error) => reportStartupError(err.message),
	);
}

function completionKindFor(name: string): vscode.CompletionItemKind {
	// Components are PascalCase (Picture, PictureSource, ...); every other
	// closed-vocabulary registry (actions, derivations, predicates, event
	// modifiers, behaviors, platform APIs) is snake_case or a bare verb --
	// see arklight/search/endpoint.py's own precedence-order comment.
	return /^[A-Z]/.test(name) ? vscode.CompletionItemKind.Class : vscode.CompletionItemKind.Function;
}

function toCompletionItem(result: RankedResult): vscode.CompletionItem {
	const item = new vscode.CompletionItem(result.name, completionKindFor(result.name));
	item.detail = `ARKlight · score ${result.score.toFixed(2)}`;
	item.sortText = (1 - result.score).toFixed(6); // highest score first
	item.documentation = new vscode.MarkdownString(
		`**${result.name}**\n\nlexical ${result.signals.lexical.toFixed(2)} · ` +
		`structural ${result.signals.structural.toFixed(2)} · ` +
		`usage ${result.signals.usage.toFixed(2)}` +
		(result.signals.known_typo > 0 ? ` · known-typo ${result.signals.known_typo.toFixed(2)}` : ''),
	);
	// Mirrors arklight's own `--accept` flag: picking a suggestion here
	// records it in ARKlight's usage store, so later lookups in this same
	// session rank it higher -- confirmed by hand that a plain exact-name
	// search's `usage` signal jumps from 0.0 to ~0.5 right after accepting.
	item.command = { command: ACCEPT_COMMAND, title: '', arguments: [result.name] };
	return item;
}

function registerCompletionProvider(context: vscode.ExtensionContext): void {
	const provider: vscode.CompletionItemProvider = {
		async provideCompletionItems(document, position) {
			if (!config().enable || !client) {
				return undefined;
			}
			const range = document.getWordRangeAtPosition(position, WORD_PATTERN);
			const prefix = range ? document.getText(range) : '';
			if (prefix.length === 0) {
				return undefined;
			}
			const { near, suggestionLimit } = config();
			try {
				const results = await client.search(prefix, { limit: suggestionLimit, near });
				return results.map(toCompletionItem);
			} catch (err) {
				if (err instanceof ArklightSearchError) {
					// A request-level rejection (e.g. a bad --near from
					// settings) shouldn't spam a popup on every keystroke --
					// log it once to Output and give up quietly for this call.
					outputChannel.appendLine(`[arklight] completion lookup failed: ${err.message}`);
					return undefined;
				}
				// Transport-level failure already reported via onServerDied.
				return undefined;
			}
		},
	};
	context.subscriptions.push(
		vscode.languages.registerCompletionItemProvider(SELECTOR, provider),
	);
}

function registerHoverProvider(context: vscode.ExtensionContext): void {
	const provider: vscode.HoverProvider = {
		async provideHover(document, position) {
			if (!config().enable) {
				return undefined;
			}
			const range = document.getWordRangeAtPosition(position, WORD_PATTERN);
			if (!range) {
				return undefined;
			}
			const word = document.getText(range);
			const { executablePath } = config();
			try {
				const result = await lookupOneShot(executablePath, word);
				const markdown = new vscode.MarkdownString();
				markdown.appendCodeblock(result.raw, 'text');
				if (!result.found && result.suggestions.length > 0) {
					markdown.appendMarkdown(
						`\n*Not an ARKlight name as written -- did you mean ${result.suggestions
							.map((s) => `\`${s}\``)
							.join(', ')}?*`,
					);
				} else if (!result.found) {
					return undefined; // genuinely unrelated word under the cursor
				}
				return new vscode.Hover(markdown, range);
			} catch {
				return undefined;
			}
		},
	};
	context.subscriptions.push(vscode.languages.registerHoverProvider(SELECTOR, provider));
}

function registerCommands(context: vscode.ExtensionContext): void {
	context.subscriptions.push(
		vscode.commands.registerCommand(ACCEPT_COMMAND, (name: string) => {
			client?.accept(name).catch((err: Error) => {
				outputChannel.appendLine(`[arklight] accept('${name}') failed: ${err.message}`);
			});
		}),
		vscode.commands.registerCommand('arklight.restartServer', () => {
			startClient();
		}),
		vscode.commands.registerCommand('arklight.searchComponent', async () => {
			if (!client) {
				vscode.window.showWarningMessage('ARKlight search server is not running yet.');
				return;
			}
			const query = await vscode.window.showInputBox({
				prompt: 'Search ARKlight components and vocabulary (components, actions, derivations, predicates, platform APIs, …)',
				placeHolder: 'e.g. Picture, increment, notify',
			});
			if (!query) {
				return;
			}
			const { near, suggestionLimit } = config();
			try {
				const results = await client.search(query, { limit: suggestionLimit, near });
				if (results.length === 0) {
					vscode.window.showInformationMessage(`ARKlight: no matches for '${query}'.`);
					return;
				}
				const pick = await vscode.window.showQuickPick(
					results.map((r) => ({
						label: r.name,
						description: `score ${r.score.toFixed(2)}`,
						name: r.name,
					})),
					{ placeHolder: `Results for '${query}'` },
				);
				if (pick) {
					await client.accept(pick.name);
				}
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				vscode.window.showErrorMessage(`ARKlight search failed: ${message}`);
			}
		}),
	);
}

export function activate(context: vscode.ExtensionContext): void {
	outputChannel = vscode.window.createOutputChannel('ARKlight');
	statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
	context.subscriptions.push(outputChannel, statusBarItem);

	registerCommands(context);
	registerCompletionProvider(context);
	registerHoverProvider(context);

	context.subscriptions.push(
		vscode.workspace.onDidChangeConfiguration((event) => {
			if (event.affectsConfiguration('arklight.executablePath') || event.affectsConfiguration('arklight.enable')) {
				startClient();
			}
		}),
	);

	if (config().enable) {
		startClient();
	} else {
		setStatus('ARKlight (disabled)', 'arklight.enable is false in settings');
	}
}

export function deactivate(): void {
	client?.dispose();
}
