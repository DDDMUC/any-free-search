// Transcript tool cards for local.free-search.

import { agentTool } from "@earendil-works/pi-roam/v1";
import type { CardCall, Label, ToolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { FreeSearchKind } from "./contract.ts";
import { messages } from "./messages.ts";

function stringArg(call: CardCall, key: string): string | undefined {
	if (call.args.kind !== "object") return undefined;
	const value = call.args.value[key];
	return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function labelWithArg(
	call: CardCall,
	key: string,
	present: (v: string) => ReturnType<typeof messages.message>,
	absent: ReturnType<typeof messages.message>,
): Label {
	const value = stringArg(call, key);
	return value !== undefined
		? { kind: "tool", verb: present(value), object: value }
		: { kind: "tool", verb: absent };
}

export const FREE_SEARCH_CARDS: readonly { readonly tool: string; readonly card: ToolCard }[] = [
	{
		tool: agentTool(FreeSearchKind.name, "search"),
		card: {
			running: (call) => labelWithArg(call, "query", (q) => messages.message("cardSearching", q), messages.message("cardSearchingEmpty")),
			describe: (call) => labelWithArg(call, "query", (q) => messages.message("cardSearch", q), messages.message("cardSearchEmpty")),
		},
	},
	{
		tool: agentTool(FreeSearchKind.name, "fetch"),
		card: {
			running: (call) => labelWithArg(call, "url", (u) => messages.message("cardFetching", u), messages.message("cardFetchingEmpty")),
			describe: (call) => labelWithArg(call, "url", (u) => messages.message("cardFetch", u), messages.message("cardFetchEmpty")),
		},
	},
	{
		tool: agentTool(FreeSearchKind.name, "scholar"),
		card: {
			running: (call) => labelWithArg(call, "query", (q) => messages.message("cardScholaring", q), messages.message("cardScholaringEmpty")),
			describe: (call) => labelWithArg(call, "query", (q) => messages.message("cardScholar", q), messages.message("cardScholarEmpty")),
		},
	},
	{
		tool: agentTool(FreeSearchKind.name, "toolbox"),
		card: {
			running: (call) => labelWithArg(call, "tool", (name) => messages.message("cardToolboxing", name), messages.message("cardToolboxingEmpty")),
			describe: (call) => labelWithArg(call, "tool", (name) => messages.message("cardToolbox", name), messages.message("cardToolboxEmpty")),
		},
	},
];
