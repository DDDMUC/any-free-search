// Web facet for local.free-search:
// - Registers Free Search app view (Home/Apps + Pi Settings shortcut row)
// - Registers FreeSearchKind settings face (Global Settings -> Free Search)
// - Registers session right-sidebar panel (Activity + per-session engine exclusions)
// - Registers transcript tool cards for all 4 Free Search tools

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	appView,
	PiSettings,
	SearchIcon,
	thingPage,
	useHeld,
	useLinkHref,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { SessionParts, sidePart, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { FREE_SEARCH_CARDS } from "./cards.ts";
import { FreeSearchKind, FreeSearchView } from "./contract.ts";
import { messages } from "./messages.ts";
import { FreeSearchBridge } from "./own.ts";
import { freeSearchPlugin } from "./plugin.ts";
import { FreeSearchAppView, FreeSearchConsole } from "./settings-view.tsx";
import { FreeSearchSidePane } from "./side-pane.tsx";

export const FreeSearchApp = freeSearchPlugin.view("app");
const FreeSearchPaneToken = freeSearchPlugin.view("side-pane");

const ROW_READ = ["config"] as const;

function FreeSearchSettingRow() {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const hold = useHeld(FreeSearchBridge, {}, ROW_READ);
	const value = hold.kind === "ready" ? t("piSettingsValue", hold.held.data.config.defaultEngine) : undefined;
	return (
		<ValueRow
			data={{ "data-free-search-pi-row": "" }}
			Icon={SearchIcon}
			href={href({ app: FreeSearchApp })}
			label={t("piSettingsLabel")}
			value={value}
		/>
	);
}

function ThingSettingsView() {
	return <FreeSearchConsole compact />;
}

export default defineFacet((_host, self) => {
	appView(self, {
		id: FreeSearchApp,
		title: messages.message("viewTitle"),
		icon: SearchIcon,
		component: FreeSearchAppView,
	});

	thingPage(self, FreeSearchKind, {
		title: messages.message("kindTitle"),
		icon: SearchIcon,
		configuration: true,
		views: [
			{
				id: FreeSearchView,
				title: messages.message("viewTitle"),
				area: "main",
				component: ThingSettingsView,
				read: ["config"],
			},
		],
		settings: {
			component: ThingSettingsView,
			read: ["config"],
		},
	});

	self.contribute(PiSettings, [
		{
			slot: "this-pi",
			part: freeSearchPlugin.id("pi-settings"),
			order: 40,
			component: FreeSearchSettingRow,
		},
	]);

	self.contribute(SessionParts, [
		sidePart({
			token: FreeSearchPaneToken,
			title: messages.message("sideTitle"),
			icon: SearchIcon,
			component: FreeSearchSidePane,
		}),
	]);

	for (const { tool, card } of FREE_SEARCH_CARDS) {
		toolCard(self, tool, card);
	}

	self.contribute(Translations, messages.translations);
});
