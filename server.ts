// Server facet for local.free-search:
// - Persists non-secret config and server-only API keys via thingValue on the seeded singleton thing.
// - Never exposes raw API keys to the page or session workers (only "plugin" | "env" | "missing").
// - Serializes tool execution through the vendored dsh-free-search headless engine layer (engine/mcp_server.js).
// - Keeps live in-memory call activity and per-session temporary engine exclusions.

import {
	allow,
	constant,
	defineFacet,
	deny,
	map,
	str,
} from "@earendil-works/pi-roam/v1";
import { OneThing, thingServer } from "@earendil-works/pi-roam/v1/server";
import { KEY_SLOTS } from "./catalog.ts";
import {
	type ActivityEntry,
	DEFAULT_CONFIG,
	type ExecuteArgs,
	type ExecuteResult,
	FreeSearchConfig,
	FreeSearchKind,
	type KeyStatus,
} from "./contract.ts";
import { createMcpHandler } from "./engine/mcp_server.js";
import { FreeSearchBridge } from "./own.ts";
import { freeSearchPlugin } from "./plugin.ts";

const ACTIVITY_MAX = 100;
const PREVIEW_MAX = 220;

const ConfigValue = freeSearchPlugin.thingValue(FreeSearchKind, "config", {
	version: 1,
	schema: FreeSearchConfig,
	empty: DEFAULT_CONFIG,
});

const ApiKeysValue = freeSearchPlugin.thingValue(FreeSearchKind, "api-keys", {
	version: 1,
	schema: map(str()),
	empty: {},
});

const mcpHandle = createMcpHandler();

/** Base env snapshot so clearing a plugin key or proxy restores original process env. */
const BASE_ENV = new Map<string, string | undefined>();
for (const slot of KEY_SLOTS) BASE_ENV.set(slot.envVar, process.env[slot.envVar]);
BASE_ENV.set("HTTP_PROXY", process.env.HTTP_PROXY);
BASE_ENV.set("HTTPS_PROXY", process.env.HTTPS_PROXY);
BASE_ENV.set("FREE_SEARCH_PROXY", process.env.FREE_SEARCH_PROXY);

/** Simple async mutex to prevent concurrent calls from clobbering temporary process.env overrides. */
let runChain: Promise<void> = Promise.resolve();
function withMutex<T>(fn: () => Promise<T>): Promise<T> {
	const next = runChain.then(fn, fn);
	runChain = next.then(
		() => undefined,
		() => undefined,
	);
	return next;
}

function keyStatusesOf(pluginKeys: Readonly<Record<string, string>>): Record<string, KeyStatus> {
	const out: Record<string, KeyStatus> = {};
	for (const { envVar } of KEY_SLOTS) {
		if ((pluginKeys[envVar] ?? "").trim() !== "") out[envVar] = "plugin";
		else if ((BASE_ENV.get(envVar) ?? "").trim() !== "") out[envVar] = "env";
		else out[envVar] = "missing";
	}
	return out;
}

function summarizeTarget(tool: string, args: Readonly<Record<string, unknown>>): string {
	if (typeof args.query === "string" && args.query.trim()) return args.query.trim().slice(0, 120);
	if (typeof args.url === "string" && args.url.trim()) return args.url.trim().slice(0, 140);
	if (typeof args.city === "string" && args.city.trim()) return args.city.trim().slice(0, 80);
	if (typeof args.doi === "string" && args.doi.trim()) return args.doi.trim().slice(0, 100);
	if (typeof args.id === "string" && args.id.trim()) return args.id.trim().slice(0, 100);
	return tool;
}

function summarizePreview(text: string): string {
	const flat = text.replace(/\s+/g, " ").trim();
	return flat.length > PREVIEW_MAX ? `${flat.slice(0, PREVIEW_MAX)}…` : flat;
}

function detectEngine(tool: string, args: Readonly<Record<string, unknown>>, fallback: string, text: string): string {
	const match = text.match(/(?:via|engine[:\s]+)\s*([a-z0-9][a-z0-9_-]*)/i);
	if (match?.[1]) return match[1];
	if (typeof args.engine === "string" && args.engine.trim()) return args.engine.trim();
	if (tool === "web_fetch") return "fetch";
	if (tool === "doctor") return "doctor";
	if (tool === "weather") return "weather";
	return fallback;
}

function applyTemporaryEnv(pluginKeys: Readonly<Record<string, string>>, proxyUrl: string): () => void {
	const touched = new Map<string, string | undefined>();
	const setVar = (name: string, val: string | undefined) => {
		if (!touched.has(name)) touched.set(name, process.env[name]);
		if (val === undefined || val === "") delete process.env[name];
		else process.env[name] = val;
	};
	for (const { envVar } of KEY_SLOTS) {
		const pluginVal = (pluginKeys[envVar] ?? "").trim();
		if (pluginVal !== "") setVar(envVar, pluginVal);
		else setVar(envVar, BASE_ENV.get(envVar));
	}
	const trimmedProxy = proxyUrl.trim();
	if (trimmedProxy !== "") {
		setVar("FREE_SEARCH_PROXY", trimmedProxy);
		setVar("HTTP_PROXY", trimmedProxy);
		setVar("HTTPS_PROXY", trimmedProxy);
	} else {
		setVar("FREE_SEARCH_PROXY", BASE_ENV.get("FREE_SEARCH_PROXY"));
	}
	return () => {
		for (const [name, prev] of touched) {
			if (prev === undefined) delete process.env[name];
			else process.env[name] = prev;
		}
	};
}

let callSeq = 0;

export default defineFacet((host) => {
	// Shared in-memory runtime state so both FreeSearchKind and FreeSearchBridge stay live in sync.
	const liveActivity: ActivityEntry[] = [];
	const liveSessionExclusions = new Map<string, string[]>();
	let latestConfig: FreeSearchConfig = DEFAULT_CONFIG;
	let latestKeys: Record<string, string> = {};
	const activityListeners = new Set<() => void>();
	const exclusionListeners = new Set<() => void>();
	const configListeners = new Set<() => void>();
	const keyListeners = new Set<() => void>();

	const notifyAll = (listeners: Set<() => void>) => {
		for (const fn of listeners) fn();
	};
	const notifyActivity = () => notifyAll(activityListeners);
	const notifyExclusions = () => notifyAll(exclusionListeners);
	const notifyConfig = () => notifyAll(configListeners);
	const notifyKeys = () => notifyAll(keyListeners);

	const snapshotExclusions = (): Record<string, string[]> => {
		const out: Record<string, string[]> = {};
		for (const [session, engines] of liveSessionExclusions) {
			if (engines.length > 0) out[session] = [...engines];
		}
		return out;
	};

	const pushActivity = (entry: ActivityEntry) => {
		liveActivity.unshift(entry);
		if (liveActivity.length > ACTIVITY_MAX) liveActivity.length = ACTIVITY_MAX;
		notifyActivity();
	};

	const runTool = async (
		input: ExecuteArgs,
		cfg: FreeSearchConfig,
		pluginKeys: Readonly<Record<string, string>>,
	): Promise<ExecuteResult> => {
		const started = Date.now();
		const session = input.session ?? "";
		const rawArgs = { ...(input.args ?? {}) } as Record<string, unknown>;
		const excluded = new Set<string>([
			...cfg.disabledEngines,
			...(session ? (liveSessionExclusions.get(session) ?? []) : []),
		]);

		const requestedEngine = typeof rawArgs.engine === "string" ? rawArgs.engine.trim() : "";
		if (requestedEngine && requestedEngine !== "auto" && excluded.has(requestedEngine)) {
			const durationMs = Date.now() - started;
			const msg = `Engine "${requestedEngine}" is excluded by global or session policy.`;
			pushActivity({
				id: `fs-${++callSeq}-${started}`,
				at: new Date(started).toISOString(),
				tool: input.tool,
				target: summarizeTarget(input.tool, rawArgs),
				engine: requestedEngine,
				session,
				ok: false,
				durationMs,
				preview: msg,
			});
			return { ok: false, text: msg, engine: requestedEngine, durationMs };
		}

		if (input.tool === "web_search" || input.tool === "advanced_search") {
			if (!rawArgs.engine) {
				rawArgs.engine = excluded.has(cfg.defaultEngine) ? "auto" : cfg.defaultEngine;
			}
			if (!rawArgs.safe_search && !rawArgs.safeSearch) rawArgs.safe_search = cfg.safeSearch;
			if (rawArgs.max_results === undefined && rawArgs.maxResults === undefined) {
				rawArgs.max_results = cfg.maxResults;
			}
		}
		if (input.tool === "web_fetch" && rawArgs.timeout_ms === undefined) {
			rawArgs.timeout_ms = cfg.fetchTimeoutMs;
		}
		if (excluded.size > 0 && rawArgs.exclude_engines === undefined && input.tool === "multi_search") {
			rawArgs.exclude_engines = [...excluded];
		}

		return withMutex(async () => {
			const restoreEnv = applyTemporaryEnv(pluginKeys, cfg.proxyUrl);
			try {
				const rpc = await mcpHandle({
					jsonrpc: "2.0",
					id: callSeq + 1,
					method: "tools/call",
					params: { name: input.tool, arguments: rawArgs },
				});
				const durationMs = Date.now() - started;
				const result = rpc?.result as { content?: { type: string; text?: string }[]; isError?: boolean } | undefined;
				const text = (result?.content ?? [])
					.map((c) => (c.type === "text" ? (c.text ?? "") : ""))
					.join("\n")
					.trim();
				const ok = result?.isError !== true && rpc?.error === undefined;
				const fallbackEngine =
					typeof rawArgs.engine === "string" && rawArgs.engine.trim() ? rawArgs.engine.trim() : cfg.defaultEngine;
				const engine = detectEngine(input.tool, rawArgs, fallbackEngine, text);
				const outText = ok ? text : text || String(rpc?.error?.message ?? "Tool failed");
				pushActivity({
					id: `fs-${++callSeq}-${started}`,
					at: new Date(started).toISOString(),
					tool: input.tool,
					target: summarizeTarget(input.tool, rawArgs),
					engine,
					session,
					ok,
					durationMs,
					preview: summarizePreview(outText),
				});
				return { ok, text: outText, engine, durationMs };
			} catch (error) {
				const durationMs = Date.now() - started;
				const outText = error instanceof Error ? error.message : String(error);
				pushActivity({
					id: `fs-${++callSeq}-${started}`,
					at: new Date(started).toISOString(),
					tool: input.tool,
					target: summarizeTarget(input.tool, rawArgs),
					engine: typeof rawArgs.engine === "string" ? rawArgs.engine : cfg.defaultEngine,
					session,
					ok: false,
					durationMs,
					preview: summarizePreview(outText),
				});
				return { ok: false, text: outText, engine: cfg.defaultEngine, durationMs };
			} finally {
				restoreEnv();
			}
		});
	};

	const setSessionExclusions = (session: string, engines: readonly string[]): string[] => {
		const cleaned = [...new Set(engines.map((e) => e.trim()).filter(Boolean))];
		if (cleaned.length === 0) liveSessionExclusions.delete(session);
		else liveSessionExclusions.set(session, cleaned);
		notifyExclusions();
		return cleaned;
	};

	const clearActivity = (): boolean => {
		liveActivity.length = 0;
		notifyActivity();
		return true;
	};

	const makeLiveCell = <T>(
		self: {
			writable: <V>(initial: V) => { value: V; set: (v: V) => void };
			derive: <V, R>(sources: readonly V[], fn: (values: readonly [T]) => R) => unknown;
		},
		read: () => T,
		listeners: Set<() => void>,
	) => {
		const cell = self.writable<T>(read());
		const sync = () => {
			try {
				cell.set(read());
			} catch {
				listeners.delete(sync);
			}
		};
		listeners.add(sync);
		return self.derive([cell], ([v]) => v);
	};

	// Keep a reference to the seeded thing's values for FreeSearchBridge once mounted.
	let activeConfigRef: {
		read: () => FreeSearchConfig;
		update: (next: FreeSearchConfig, ctx: unknown) => Promise<void>;
	} | undefined;
	let activeKeysRef: {
		read: () => Record<string, string>;
		update: (fn: (cur: Record<string, string>) => Record<string, string>, ctx: unknown) => Promise<void>;
	} | undefined;

	thingServer(host, FreeSearchKind, {
		values: [ConfigValue, ApiKeysValue],
		making: async ({ thing }, ctx) => {
			await ConfigValue.start(thing, DEFAULT_CONFIG, ctx);
			await ApiKeysValue.start(thing, {}, ctx);
		},
		implement: ({ thing, self }) => {
			const config = ConfigValue.at(self, thing);
			const apiKeys = ApiKeysValue.at(self, thing);
			const configCell = self.derive([config.value], ([cfg]) => {
				const resolved = cfg ?? DEFAULT_CONFIG;
				latestConfig = resolved;
				notifyConfig();
				return resolved;
			});
			const keyStatusCell = self.derive([apiKeys.value], ([keys]) => {
				const resolved = keys ?? {};
				latestKeys = resolved;
				notifyKeys();
				return keyStatusesOf(resolved);
			});
			const readConfig = () => latestConfig;
			const readKeys = () => latestKeys;
			activeConfigRef = {
				read: readConfig,
				update: async (next, ctx) => {
					await config.update(() => next, ctx as never);
					latestConfig = next;
					notifyConfig();
				},
			};
			activeKeysRef = {
				read: readKeys,
				update: async (fn, ctx) => {
					let updated: Record<string, string> = {};
					await apiKeys.update((cur) => {
						updated = fn(cur ?? {});
						return updated;
					}, ctx as never);
					latestKeys = updated;
					notifyKeys();
				},
			};
			const activityCell = makeLiveCell(self as never, () => [...liveActivity], activityListeners);
			const exclusionsCell = makeLiveCell(self as never, snapshotExclusions, exclusionListeners);
			return {
				config: () => configCell,
				keyStatuses: () => keyStatusCell,
				activity: () => activityCell,
				sessionExclusions: () => exclusionsCell,
				execute: (args) => runTool(args, readConfig(), readKeys()),
				updateConfig: async (next, ctx) => {
					await config.update(() => next, ctx);
					latestConfig = next;
					notifyConfig();
					return next;
				},
				setApiKey: async ({ envVar, value }, ctx) => {
					const trimmed = value.trim();
					let updated: Record<string, string> = {};
					await apiKeys.update((cur) => {
						const copy = { ...(cur ?? {}) };
						if (trimmed === "") delete copy[envVar];
						else copy[envVar] = trimmed;
						updated = copy;
						return copy;
					}, ctx);
					latestKeys = updated;
					notifyKeys();
					return keyStatusesOf(updated);
				},
				clearApiKey: async ({ envVar }, ctx) => {
					let updated: Record<string, string> = {};
					await apiKeys.update((cur) => {
						const copy = { ...(cur ?? {}) };
						delete copy[envVar];
						updated = copy;
						return copy;
					}, ctx);
					latestKeys = updated;
					notifyKeys();
					return keyStatusesOf(updated);
				},
				setSessionExclusions: async ({ session, engines }) => setSessionExclusions(session, engines),
				clearActivity: async () => clearActivity(),
			};
		},
	});

	host.serve(
		FreeSearchBridge,
		(_params, _principal, _admitted, self) => {
			const one = self.get(OneThing, { kind: FreeSearchKind.name });
			const config = () => activeConfigRef?.read() ?? latestConfig;
			const keys = () => activeKeysRef?.read() ?? latestKeys;
			const thingId = self.derive([one.thing], ([id]) => id ?? "");
			const configCell = makeLiveCell(self as never, config, configListeners);
			const statusesCell = makeLiveCell(self as never, () => keyStatusesOf(keys()), keyListeners);
			const activityCell = makeLiveCell(self as never, () => [...liveActivity], activityListeners);
			const exclusionsCell = makeLiveCell(self as never, snapshotExclusions, exclusionListeners);
			return {
				thingId: () => thingId,
				config: () => configCell,
				keyStatuses: () => statusesCell,
				activity: () => activityCell,
				sessionExclusions: () => exclusionsCell,
				execute: (args) => runTool(args, config(), keys()),
				updateConfig: async (next, ctx) => {
					if (!activeConfigRef) throw new Error("Free Search settings are not ready yet");
					await activeConfigRef.update(next, ctx);
					return next;
				},
				setApiKey: async ({ envVar, value }, ctx) => {
					if (!activeKeysRef) throw new Error("Free Search settings are not ready yet");
					const trimmed = value.trim();
					await activeKeysRef.update((cur) => {
						const copy = { ...cur };
						if (trimmed === "") delete copy[envVar];
						else copy[envVar] = trimmed;
						return copy;
					}, ctx);
					return keyStatusesOf(keys());
				},
				clearApiKey: async ({ envVar }, ctx) => {
					if (!activeKeysRef) throw new Error("Free Search settings are not ready yet");
					await activeKeysRef.update((cur) => {
						const copy = { ...cur };
						delete copy[envVar];
						return copy;
					}, ctx);
					return keyStatusesOf(keys());
				},
				setSessionExclusions: async ({ session, engines }) => setSessionExclusions(session, engines),
				clearActivity: async () => clearActivity(),
			};
		},
		{
			admit: (_params, principal) => {
				if (principal.kind !== "person") return constant(deny("free-search: people only"));
				return constant(allow({ granted: ["read", "manage", "edit"] }));
			},
		},
	);
});
