// Internal shared contracts between server and web facets of local.free-search.

import {
	arr,
	bool,
	map,
	method,
	obj,
	Server,
	str,
} from "@earendil-works/pi-roam/v1";
import {
	ActivityEntry,
	ExecuteArgs,
	ExecuteResult,
	FreeSearchConfig,
	FreeSearchId,
	KeyStatus,
} from "./contract.ts";
import { freeSearchPlugin } from "./plugin.ts";

/**
 * Convenience singleton handle for PiSettings and the session side pane, backed by the seeded
 * `local.free-search.settings` thing on the server.
 */
export const FreeSearchBridge = freeSearchPlugin.remote("bridge", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {
		thingId: str<FreeSearchId | "">(),
		config: FreeSearchConfig,
		keyStatuses: map(KeyStatus),
		activity: arr(ActivityEntry),
		sessionExclusions: map(arr(str())),
	},
	methods: {
		execute: method(ExecuteArgs, ExecuteResult),
		updateConfig: method(FreeSearchConfig, FreeSearchConfig),
		setApiKey: method(obj({ envVar: str({ min: 1, max: 80 }), value: str({ max: 4_000 }) }), map(KeyStatus)),
		clearApiKey: method(obj({ envVar: str({ min: 1, max: 80 }) }), map(KeyStatus)),
		setSessionExclusions: method(
			obj({ session: str({ min: 1, max: 200 }), engines: arr(str({ min: 1, max: 64 })) }),
			arr(str()),
		),
		clearActivity: method(obj({}), bool()),
	},
	ticks: {
		read: { gives: ["thingId", "config", "keyStatuses", "activity", "sessionExclusions"] },
		manage: { gives: ["read", "execute", "setSessionExclusions", "clearActivity"] },
		edit: { gives: ["manage", "updateConfig", "setApiKey", "clearApiKey"] },
	},
});
