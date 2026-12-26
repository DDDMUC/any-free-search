// The Free Search singleton thing (`local.free-search.settings`): global routing config, server-only API key status,
// live call activity, per-session temporary exclusions, and the `execute` method workers call.

import {
	arr,
	bool,
	editor,
	type IdOf,
	int,
	map,
	method,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	unknown,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { freeSearchPlugin } from "./plugin.ts";

export { messages } from "./messages.ts";

/** Safe search modes accepted by the engine core. */
export const SafeSearch = oneOf("off", "moderate", "strict");
export type SafeSearch = Static<typeof SafeSearch>;

/** Persisted non-secret Free Search configuration. */
export const FreeSearchConfig = obj({
	defaultEngine: str({ min: 1, max: 64 }),
	safeSearch: SafeSearch,
	maxResults: int({ min: 1, max: 30 }),
	fetchTimeoutMs: int({ min: 5_000, max: 120_000 }),
	disabledEngines: arr(str({ min: 1, max: 64 })),
	proxyUrl: str({ max: 512 }),
});
export type FreeSearchConfig = Static<typeof FreeSearchConfig>;

export const DEFAULT_CONFIG: FreeSearchConfig = {
	defaultEngine: "auto",
	safeSearch: "moderate",
	maxResults: 8,
	fetchTimeoutMs: 30_000,
	disabledEngines: [],
	proxyUrl: "",
};

/** Status of each API key slot without ever returning its value. */
export const KeyStatus = oneOf("plugin", "env", "missing");
export type KeyStatus = Static<typeof KeyStatus>;

/** One recent search/fetch/tool invocation recorded on the server. */
export const ActivityEntry = obj({
	id: str(),
	at: str(),
	tool: str(),
	target: str(),
	engine: str(),
	session: str(),
	ok: bool(),
	durationMs: int(),
	preview: str(),
});
export type ActivityEntry = Static<typeof ActivityEntry>;

/** Input to execute any engine tool on the server. */
export const ExecuteArgs = obj({
	tool: str({ min: 1, max: 64 }),
	args: map(unknown()),
	session: opt(str({ max: 200 })),
});
export type ExecuteArgs = Static<typeof ExecuteArgs>;

/** Result of executing a tool on the server. */
export const ExecuteResult = obj({
	ok: bool(),
	text: str(),
	engine: str(),
	durationMs: int(),
});
export type ExecuteResult = Static<typeof ExecuteResult>;

export const FreeSearchView = freeSearchPlugin.view("settings");

/** Seeded singleton holding Free Search settings, live activity, and tool execution. */
export const FreeSearchKind = freeSearchPlugin.thing("settings", {
	version: 1,
	seed: { name: "Free Search", input: {} },
	input: obj({}),
	state: {
		config: FreeSearchConfig,
		keyStatuses: map(KeyStatus),
		activity: arr(ActivityEntry),
		sessionExclusions: map(arr(str())),
	},
	methods: {
		/** Run a search/fetch/research/doctor tool using server-held config and keys. */
		execute: method(ExecuteArgs, ExecuteResult),
		/** Update non-secret global configuration. */
		updateConfig: method(FreeSearchConfig, FreeSearchConfig),
		/** Set an API key in server-only storage (never echoed back). */
		setApiKey: method(obj({ envVar: str({ min: 1, max: 80 }), value: str({ max: 4_000 }) }), map(KeyStatus)),
		/** Remove an API key from server-only storage. */
		clearApiKey: method(obj({ envVar: str({ min: 1, max: 80 }) }), map(KeyStatus)),
		/** Set temporary excluded engines for one session (memory only). */
		setSessionExclusions: method(
			obj({ session: str({ min: 1, max: 200 }), engines: arr(str({ min: 1, max: 64 })) }),
			arr(str()),
		),
		/** Clear the in-memory activity feed. */
		clearActivity: method(obj({}), bool()),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["config", "keyStatuses", "activity", "sessionExclusions"],
			atLeast: viewer,
		},
		use: {
			label: messages.message("tickUse"),
			gives: ["execute"],
			atLeast: viewer,
		},
		manage: {
			label: messages.message("tickManage"),
			gives: ["read", "use", "setSessionExclusions", "clearActivity"],
			atLeast: editor,
		},
		edit: {
			label: messages.message("tickEdit"),
			gives: ["manage", "updateConfig", "setApiKey", "clearApiKey"],
		},
	},
});

export type FreeSearchId = IdOf<typeof FreeSearchKind>;
export const FreeSearchId = str<FreeSearchId>();
