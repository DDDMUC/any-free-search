// Derived directly from the vendored canonical registry (engine/engine_meta.js) — zero duplication!

import { ENGINE_REGISTRY, KEY_SLOTS as REGISTRY_KEY_SLOTS } from "./engine/engine_meta.js";

export type EngineTier = "free" | "keyless" | "setup" | "keyed" | "serp";

export type EngineMeta = {
	readonly id: string;
	readonly label: string;
	readonly tier: EngineTier;
	readonly envVar?: string;
	readonly time?: boolean;
	readonly explicitOnly?: boolean;
	readonly note?: string;
};

export const ENGINE_CATALOG: readonly EngineMeta[] = [
	{
		id: "auto",
		label: "Auto (free routing)",
		tier: "free",
		time: true,
		note: "Routes automatically without spending paid quota",
	},
	...(ENGINE_REGISTRY as readonly {
		id: string;
		label: string;
		labelEn?: string;
		tier: EngineTier;
		time?: boolean;
		explicitOnly?: boolean;
		note?: string;
		envVars?: readonly { envVar: string; label: string }[];
	}[]).map((entry) => ({
		id: entry.id,
		label: entry.labelEn ?? entry.label,
		tier: entry.tier,
		...(entry.envVars?.[0] ? { envVar: entry.envVars[0].envVar } : {}),
		...(entry.time ? { time: true } : {}),
		...(entry.explicitOnly ? { explicitOnly: true } : {}),
		...(entry.note ? { note: entry.note } : {}),
	})),
];

export const KEY_SLOTS: readonly { readonly envVar: string; readonly label: string }[] = REGISTRY_KEY_SLOTS;
