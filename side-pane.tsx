// Session right-sidebar panel for local.free-search:
// Switch between live search activity (this session or all) and per-session temporary engine exclusions.

import { Button, Text } from "@earendil-works/elanor-react";
import { ErrorLine, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useMemo, useState } from "react";
import { ENGINE_CATALOG } from "./catalog.ts";
import styles from "./free-search.module.css";
import { messages } from "./messages.ts";
import { FreeSearchBridge } from "./own.ts";

const PANE_READ = ["config", "activity", "sessionExclusions"] as const;

export function FreeSearchSidePane({ session }: SidePartProps<undefined>) {
	const { t } = useMessages(messages);
	const hold = useHeld(FreeSearchBridge, {}, PANE_READ);
	const [tab, setTab] = useState<"activity" | "exclusions">("activity");
	const [sessionOnly, setSessionOnly] = useState(true);

	if (hold.kind === "loading") return <div className={styles.paneRoot}><Text>{t("loading")}</Text></div>;
	if (hold.kind === "unavailable") return <div className={styles.paneRoot}><Text>{hold.why ?? t("noAccess")}</Text></div>;
	if (hold.kind === "failed") return <div className={styles.paneRoot}><ErrorLine text={hold.error} /></div>;

	return (
		<PaneBody
			held={hold.held}
			session={session}
			tab={tab}
			setTab={setTab}
			sessionOnly={sessionOnly}
			setSessionOnly={setSessionOnly}
		/>
	);
}

type PaneHeld = Extract<ReturnType<typeof useHeld<typeof FreeSearchBridge, typeof PANE_READ>>, { kind: "ready" }>["held"];

function PaneBody({
	held,
	session,
	tab,
	setTab,
	sessionOnly,
	setSessionOnly,
}: {
	readonly held: PaneHeld;
	readonly session: string;
	readonly tab: "activity" | "exclusions";
	readonly setTab: (next: "activity" | "exclusions") => void;
	readonly sessionOnly: boolean;
	readonly setSessionOnly: (next: boolean) => void;
}) {
	const { t } = useMessages(messages);
	const { config, activity, sessionExclusions } = held.data;
	const action = useAction(held);
	const canManage = held.can.manage !== undefined;

	const currentExcluded = useMemo(
		() => new Set(sessionExclusions[session] ?? []),
		[sessionExclusions, session],
	);
	const globalExcluded = useMemo(() => new Set(config.disabledEngines), [config.disabledEngines]);

	const filtered = sessionOnly ? activity.filter((a) => a.session === session) : activity;

	const toggleSessionEngine = (engineId: string) => {
		if (!canManage) return;
		const next = new Set(currentExcluded);
		if (next.has(engineId)) next.delete(engineId);
		else next.add(engineId);
		void action.run((ctx) => held.can.manage!.setSessionExclusions({ session, engines: [...next] }, ctx));
	};

	return (
		<div className={styles.paneRoot} data-free-search-side="">
			<div className={styles.tabs}>
				<button
					type="button"
					className={`${styles.tab} ${tab === "activity" ? styles.tabActive : ""}`}
					onClick={() => setTab("activity")}
				>
					{t("tabActivity")} ({filtered.length})
				</button>
				<button
					type="button"
					className={`${styles.tab} ${tab === "exclusions" ? styles.tabActive : ""}`}
					onClick={() => setTab("exclusions")}
				>
					{t("tabExclusions")} ({currentExcluded.size})
				</button>
			</div>

			<ErrorLine text={action.error} />

			{tab === "activity" && (
				<>
					<div className={styles.row}>
						<button
							type="button"
							className={`${styles.chip} ${!sessionOnly ? styles.chipOff : ""}`}
							onClick={() => setSessionOnly(true)}
						>
							{t("sessionOnly")}
						</button>
						<button
							type="button"
							className={`${styles.chip} ${sessionOnly ? styles.chipOff : ""}`}
							onClick={() => setSessionOnly(false)}
						>
							{t("showAll")}
						</button>
						{canManage && activity.length > 0 && (
							<Button
								pending={action.pending}
								onClick={() => action.run((ctx) => held.can.manage!.clearActivity({}, ctx))}
							>
								{t("activityClear")}
							</Button>
						)}
					</div>
					{filtered.length === 0 ? (
						<p className={styles.note}>{t("activityEmpty")}</p>
					) : (
						filtered.map((item) => (
							<div key={item.id} className={styles.activityItem}>
								<div className={styles.activityMeta}>
									<span className={`${styles.badge} ${item.ok ? styles.badgeOk : styles.badgeErr}`}>
										{item.ok ? t("testOk") : t("testErr")}
									</span>
									<span className={styles.mono}>{item.tool}</span>
									<span>{item.engine}</span>
									<span>{item.durationMs} ms</span>
								</div>
								<div className={styles.activityTarget}>{item.target}</div>
								{item.preview && <div className={styles.activityPreview}>{item.preview}</div>}
							</div>
						))
					)}
				</>
			)}

			{tab === "exclusions" && (
				<>
					<p className={styles.note}>{t("sessionExclusionsNote")}</p>
					<div className={styles.chipGrid}>
						{ENGINE_CATALOG.filter((e) => e.id !== "auto").map((engine) => {
							const offGlobal = globalExcluded.has(engine.id);
							const offSession = currentExcluded.has(engine.id);
							return (
								<button
									key={engine.id}
									type="button"
									disabled={!canManage || offGlobal}
									className={`${styles.chip} ${offGlobal || offSession ? styles.chipOff : ""}`}
									title={offGlobal ? t("disabledGloballyHint") : engine.id}
									onClick={() => toggleSessionEngine(engine.id)}
								>
									<span>{engine.label}</span>
									{offGlobal && <span className={styles.chipBadge}>{t("badgeGlobal")}</span>}
								</button>
							);
						})}
					</div>
				</>
			)}
		</div>
	);
}
