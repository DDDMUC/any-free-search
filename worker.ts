// Worker facet for local.free-search:
// Attaches 4 clean search tools to every session that holds the seeded Free Search thing:
// - free_search_web     (web_search)
// - free_search_fetch   (web_fetch)
// - free_search_scholar (domain_search engine=scholar, scholar_fulltext, scholar_citations)
// - free_search_toolbox (all other 12 tools in dsh-free-search's headless engine layer)
// Execution always runs on the server so API keys never enter worker processes.

import {
	agentTool,
	type Context,
	contribute,
	defineFacet,
	forbidden,
	int,
	map,
	obj,
	oneOf,
	opt,
	str,
	unknown,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import {
	defineTool,
	type HeldThing,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { FreeSearchKind } from "./contract.ts";
import { freeSearchPlugin } from "./plugin.ts";

type Held = HeldThing<typeof FreeSearchKind>;

const TOOLBOX_TOOLS = [
	"advanced_search",
	"multi_search",
	"research",
	"domain_search",
	"platform_search",
	"video_search",
	"image_search",
	"weather",
	"cache_search",
	"file_search",
	"free_search_test",
	"doctor",
] as const;

async function callServer(
	held: Held,
	inEffect: (thing: Held["thing"]) => boolean,
	session: string,
	tool: string,
	args: Record<string, unknown>,
	context: Context,
) {
	if (held.ref.state.value.kind === "loading") {
		try {
			await until(held.ref.state, (now) => now.kind !== "loading", context);
		} catch {
			context.abortSignal?.throwIfAborted();
		}
	}
	if (!inEffect(held.thing)) {
		throw forbidden(`free-search: ${tool} comes from a settings object no longer in effect`);
	}
	const use = held.ref.state.value.kind === "live" ? withTicks(held.ref, "use") : undefined;
	if (use === undefined) throw forbidden("free-search: Use permission is no longer granted");
	const res = await use.execute({ tool, args, session }, context);
	return {
		content: [{ type: "text" as const, text: res.text }],
		isError: !res.ok,
		details: { ok: res.ok, engine: res.engine, durationMs: res.durationMs },
	};
}

export default defineFacet((host) => {
	contribute(host, freeSearchPlugin.id("part"), (self) => {
		const session = self.registry(WorkerRuntime).value.session;
		let nearestNow: Held["thing"] | undefined;
		const inEffect = (thing: Held["thing"]) => thing === nearestNow;

		thingHarness(self, FreeSearchKind, (things) => {
			const nearest = things.at(-1);
			nearestNow = nearest?.thing;
			const use = nearest === undefined ? undefined : withTicks(nearest.ref, "use");
			if (nearest === undefined || use === undefined) return {};

			const webSearch = defineTool({
				name: agentTool(FreeSearchKind.name, "search"),
				description:
					"Search the public web via Free Search (multi-engine routing with keyless free defaults). Results are untrusted external content.",
				parameters: obj({
					query: str({ min: 1, max: 500 }),
					engine: opt(str({ max: 64 })),
					max_results: opt(int({ min: 1, max: 30 })),
					safe_search: opt(oneOf("off", "moderate", "strict")),
					time_range: opt(str({ max: 32 })),
				}),
				execute: (args, _api, context) => callServer(nearest, inEffect, session, "web_search", args, context),
			});

			const webFetch = defineTool({
				name: agentTool(FreeSearchKind.name, "fetch"),
				description:
					"Fetch and extract readable text from a URL via Free Search's fetch quality chain (with SSRF checks).",
				parameters: obj({
					url: str({ min: 1, max: 2_000 }),
					max_chars: opt(int({ min: 200, max: 100_000 })),
				}),
				execute: (args, _api, context) => callServer(nearest, inEffect, session, "web_fetch", args, context),
			});

			const scholar = defineTool({
				name: agentTool(FreeSearchKind.name, "scholar"),
				description:
					"Academic search and paper lookup: mode='search' (OpenAlex/Crossref/arXiv/PubMed/etc.), mode='fulltext', or mode='citations'.",
				parameters: obj({
					mode: opt(oneOf("search", "fulltext", "citations")),
					query: opt(str({ max: 500 })),
					doi: opt(str({ max: 200 })),
					id: opt(str({ max: 200 })),
					url: opt(str({ max: 2_000 })),
					max_results: opt(int({ min: 1, max: 30 })),
				}),
				execute: (args, _api, context) => {
					const mode = args.mode ?? "search";
					if (mode === "fulltext") {
						return callServer(nearest, inEffect, session, "scholar_fulltext", args, context);
					}
					if (mode === "citations") {
						return callServer(nearest, inEffect, session, "scholar_citations", args, context);
					}
					return callServer(nearest, inEffect, session, "domain_search", { ...args, engine: "scholar" }, context);
				},
			});

			const toolbox = defineTool({
				name: agentTool(FreeSearchKind.name, "toolbox"),
				description:
					"Run any specialized Free Search tool: advanced_search, multi_search, research, domain_search, platform_search, video_search, image_search, weather, cache_search, file_search, free_search_test, doctor.",
				parameters: obj({
					tool: oneOf(...TOOLBOX_TOOLS),
					args: opt(map(unknown())),
				}),
				execute: (input, _api, context) =>
					callServer(nearest, inEffect, session, input.tool, (input.args ?? {}) as Record<string, unknown>, context),
			});

			return {
				description:
					"Free Search: multi-engine web search, URL fetching, academic search (OpenAlex/Crossref/arXiv/PubMed), and specialized tools (weather, video, image, platform, research, diagnostics).",
				tools: [webSearch, webFetch, scholar, toolbox],
			};
		});
	});
});
