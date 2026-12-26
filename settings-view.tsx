// Main Free Search Settings & Management UI (shared by FreeSearchApp and FreeSearchKind's Settings face).

import { Button, Text } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	SearchIcon,
	useAction,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo, useState } from "react";
import { ENGINE_CATALOG, type EngineTier, KEY_SLOTS } from "./catalog.ts";
import type { ActivityEntry, FreeSearchConfig, KeyStatus, SafeSearch } from "./contract.ts";
import styles from "./free-search.module.css";
import { messages } from "./messages.ts";
import { FreeSearchBridge } from "./own.ts";

const BRIDGE_READ = ["thingId", "config", "keyStatuses", "activity", "sessionExclusions"] as const;
const UPSTREAM_REPO_URL = "https://github.com/DDDMUC/dsh-free-search";

type TabId = "engines" | "keys" | "test" | "activity";

const TIER_ORDER: readonly EngineTier[] = ["free", "keyless", "setup", "serp", "keyed"];

/** Standalone App view (`appView`). */
export function FreeSearchAppView() {
	return <FreeSearchConsole />;
}

/** Settings/view wrapper reading from the live FreeSearchBridge singleton. */
export function FreeSearchConsole({ compact }: { readonly compact?: boolean }) {
	const { t } = useMessages(messages);
	const hold = useHeld(FreeSearchBridge, {}, BRIDGE_READ);
	if (hold.kind === "loading") return <div className={styles.root}><Text>{t("loading")}</Text></div>;
	if (hold.kind === "unavailable") return <div className={styles.root}><Text>{hold.why ?? t("noAccess")}</Text></div>;
	if (hold.kind === "failed") return <div className={styles.root}><ErrorLine text={hold.error} /></div>;
	return <ConsoleBody held={hold.held} compact={compact} />;
}

type BridgeHeld = Extract<ReturnType<typeof useHeld<typeof FreeSearchBridge, typeof BRIDGE_READ>>, { kind: "ready" }>["held"];

function ConsoleBody({ held, compact }: { readonly held: BridgeHeld; readonly compact?: boolean }) {
	const { t } = useMessages(messages);
	const [tab, setTab] = useState<TabId>("engines");
	const { config, keyStatuses, activity } = held.data;
	const action = useAction(held);

	const run = {
		updateConfig: (next: FreeSearchConfig) =>
			action.run((ctx) => held.can.edit!.updateConfig(next, ctx)),
		setApiKey: (envVar: string, value: string) =>
			action.run((ctx) => held.can.edit!.setApiKey({ envVar, value }, ctx)),
		clearApiKey: (envVar: string) =>
			action.run((ctx) => held.can.edit!.clearApiKey({ envVar }, ctx)),
		execute: (tool: string, args: Record<string, unknown>) =>
			held.can.manage!.execute({ tool, args }),
		clearActivity: () =>
			action.run((ctx) => held.can.manage!.clearActivity({}, ctx)),
	};

	const canEdit = held.can.edit !== undefined;
	const canManage = held.can.manage !== undefined;

	return (
		<div className={styles.root} data-free-search-console="">
			{!compact && (
				<div className={styles.header}>
					<div className={styles.titleGroup}>
						<SearchIcon />
						<Text><strong>{t("viewTitle")}</strong></Text>
						<span className={`${styles.badge} ${styles.badgeMuted}`}>
							{config.defaultEngine} · {t("callsCount", activity.length)}
						</span>
					</div>
				</div>
			)}

			<div className={styles.tabs} role="tablist">
				{(["engines", "keys", "test", "activity"] as const).map((id) => (
					<button
						key={id}
						type="button"
						role="tab"
						aria-selected={tab === id}
						className={`${styles.tab} ${tab === id ? styles.tabActive : ""}`}
						onClick={() => setTab(id)}
					>
						{id === "engines" && t("tabEngines")}
						{id === "keys" && t("tabKeys")}
						{id === "test" && t("tabTest")}
						{id === "activity" && `${t("tabActivity")} (${activity.length})`}
					</button>
				))}
			</div>

			<ErrorLine text={action.error} />

			{tab === "engines" && (
				<EnginesTab
					config={config}
					canEdit={canEdit}
					pending={action.pending}
					onSave={run.updateConfig}
				/>
			)}
			{tab === "keys" && (
				<KeysTab
					keyStatuses={keyStatuses}
					canEdit={canEdit}
					pending={action.pending}
					onSet={run.setApiKey}
					onClear={run.clearApiKey}
				/>
			)}
			{tab === "test" && (
				<TestTab
					defaultEngine={config.defaultEngine}
					canManage={canManage}
					onExecute={run.execute}
				/>
			)}
			{tab === "activity" && (
				<ActivityTab
					activity={activity}
					canManage={canManage}
					pending={action.pending}
					onClear={run.clearActivity}
				/>
			)}

			<div className={styles.starBar}>
				<span className={styles.note}>{t("starText")}</span>
				<a
					className={styles.starLink}
					href={UPSTREAM_REPO_URL}
					target="_blank"
					rel="noopener noreferrer"
				>
					<span>★</span>
					<span>{t("starButton")}</span>
				</a>
			</div>
		</div>
	);
}

function EnginesTab({
	config,
	canEdit,
	pending,
	onSave,
}: {
	readonly config: FreeSearchConfig;
	readonly canEdit: boolean;
	readonly pending: boolean;
	readonly onSave: (next: FreeSearchConfig) => Promise<{ kind: string }>;
}) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<FreeSearchConfig>(config);
	const [savedMsg, setSavedMsg] = useState(false);

	useEffect(() => {
		setDraft(config);
	}, [config]);

	const disabledSet = useMemo(() => new Set(draft.disabledEngines), [draft.disabledEngines]);

	const toggleEngine = (id: string) => {
		if (!canEdit || id === "auto") return;
		setSavedMsg(false);
		setDraft((cur) => {
			const next = new Set(cur.disabledEngines);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return { ...cur, disabledEngines: [...next] };
		});
	};

	const save = async () => {
		if (!canEdit) return;
		const cleaned: FreeSearchConfig = {
			...draft,
			maxResults: Math.max(1, Math.min(30, Math.round(draft.maxResults || 8))),
			fetchTimeoutMs: Math.max(5_000, Math.min(120_000, Math.round(draft.fetchTimeoutMs || 30_000))),
			proxyUrl: draft.proxyUrl.trim(),
		};
		const res = await onSave(cleaned);
		if (res.kind === "done") setSavedMsg(true);
	};

	const tierLabel = (tier: EngineTier) => {
		if (tier === "free") return t("tierFree");
		if (tier === "keyless") return t("tierKeyless");
		if (tier === "setup") return t("tierSetup");
		if (tier === "serp") return t("tierSerp");
		return t("tierKeyed");
	};

	return (
		<>
			<div className={styles.card}>
				<div className={styles.grid}>
					<label className={styles.field}>
						<span className={styles.label}>{t("defaultEngine")}</span>
						<select
							className={styles.control}
							value={draft.defaultEngine}
							disabled={!canEdit}
							onChange={(e) => {
								setSavedMsg(false);
								setDraft({ ...draft, defaultEngine: e.target.value });
							}}
						>
							{ENGINE_CATALOG.map((engine) => (
								<option key={engine.id} value={engine.id}>
									{engine.label} ({engine.id})
								</option>
							))}
						</select>
					</label>

					<label className={styles.field}>
						<span className={styles.label}>{t("safeSearch")}</span>
						<select
							className={styles.control}
							value={draft.safeSearch}
							disabled={!canEdit}
							onChange={(e) => {
								setSavedMsg(false);
								setDraft({ ...draft, safeSearch: e.target.value as SafeSearch });
							}}
						>
							<option value="off">{t("safeOff")}</option>
							<option value="moderate">{t("safeModerate")}</option>
							<option value="strict">{t("safeStrict")}</option>
						</select>
					</label>

					<label className={styles.field}>
						<span className={styles.label}>{t("maxResults")}</span>
						<input
							className={styles.control}
							type="number"
							min={1}
							max={30}
							value={draft.maxResults}
							disabled={!canEdit}
							onChange={(e) => {
								setSavedMsg(false);
								setDraft({ ...draft, maxResults: Number(e.target.value) });
							}}
						/>
					</label>

					<label className={styles.field}>
						<span className={styles.label}>{t("fetchTimeout")}</span>
						<input
							className={styles.control}
							type="number"
							min={5000}
							max={120000}
							step={1000}
							value={draft.fetchTimeoutMs}
							disabled={!canEdit}
							onChange={(e) => {
								setSavedMsg(false);
								setDraft({ ...draft, fetchTimeoutMs: Number(e.target.value) });
							}}
						/>
					</label>
				</div>

				<label className={styles.field}>
					<span className={styles.label}>{t("proxyUrl")}</span>
					<input
						className={styles.control}
						type="text"
						placeholder={t("proxyPlaceholder")}
						value={draft.proxyUrl}
						disabled={!canEdit}
						onChange={(e) => {
							setSavedMsg(false);
							setDraft({ ...draft, proxyUrl: e.target.value });
						}}
					/>
				</label>

				{canEdit && (
					<div className={styles.row}>
						<Button pending={pending} onClick={save}>{t("save")}</Button>
						{savedMsg && <span className={styles.statusOk}>{t("saved")}</span>}
					</div>
				)}
			</div>

			<div className={styles.card}>
				<div className={styles.label}>{t("disabledEngines")}</div>
				<p className={styles.note}>{t("disabledNote")}</p>
				{TIER_ORDER.map((tier) => {
					const items = ENGINE_CATALOG.filter((e) => e.tier === tier && e.id !== "auto");
					if (items.length === 0) return null;
					return (
						<div key={tier}>
							<div className={styles.sectionTitle}>{tierLabel(tier)}</div>
							<div className={styles.chipGrid}>
								{items.map((engine) => {
									const off = disabledSet.has(engine.id);
									return (
										<button
											key={engine.id}
											type="button"
											disabled={!canEdit}
											className={`${styles.chip} ${off ? styles.chipOff : ""}`}
											title={engine.note ?? engine.id}
											onClick={() => toggleEngine(engine.id)}
										>
											<span>{engine.label}</span>
											{engine.explicitOnly && <span className={styles.chipBadge}>{t("badgeExplicit")}</span>}
										</button>
									);
								})}
							</div>
						</div>
					);
				})}
			</div>
		</>
	);
}

function KeysTab({
	keyStatuses,
	canEdit,
	pending,
	onSet,
	onClear,
}: {
	readonly keyStatuses: Readonly<Record<string, KeyStatus>>;
	readonly canEdit: boolean;
	readonly pending: boolean;
	readonly onSet: (envVar: string, value: string) => Promise<{ kind: string }>;
	readonly onClear: (envVar: string) => Promise<{ kind: string }>;
}) {
	const { t } = useMessages(messages);
	const [drafts, setDrafts] = useState<Record<string, string>>({});

	const saveOne = async (envVar: string) => {
		const val = (drafts[envVar] ?? "").trim();
		if (!val) return;
		const res = await onSet(envVar, val);
		if (res.kind === "done") {
			setDrafts((cur) => ({ ...cur, [envVar]: "" }));
		}
	};

	return (
		<div className={styles.card}>
			<p className={styles.note}>{t("keysNote")}</p>
			{KEY_SLOTS.map((slot) => {
				const status: KeyStatus = keyStatuses[slot.envVar] ?? "missing";
				return (
					<div key={slot.envVar} className={styles.keyRow}>
						<div>
							<div style={{ fontSize: 13, fontWeight: 500 }}>{slot.label}</div>
							<div className={`${styles.mono} ${styles.note}`}>{slot.envVar}</div>
						</div>
						<div>
							{status === "plugin" && <span className={`${styles.badge} ${styles.badgeOk}`}>{t("keySet")}</span>}
							{status === "env" && <span className={`${styles.badge} ${styles.badgeWarn}`}>{t("keyEnv")}</span>}
							{status === "missing" && <span className={`${styles.badge} ${styles.badgeMuted}`}>{t("keyMissing")}</span>}
						</div>
						<input
							className={styles.control}
							type="password"
							autoComplete="off"
							disabled={!canEdit}
							placeholder={t("keyPlaceholder")}
							value={drafts[slot.envVar] ?? ""}
							onChange={(e) => setDrafts((cur) => ({ ...cur, [slot.envVar]: e.target.value }))}
						/>
						<div className={styles.row}>
							<Button
								disabled={!canEdit || pending || !(drafts[slot.envVar] ?? "").trim()}
								onClick={() => saveOne(slot.envVar)}
							>
								{t("keySave")}
							</Button>
							{status === "plugin" && canEdit && (
								<Button disabled={pending} onClick={() => onClear(slot.envVar)}>
									{t("keyClear")}
								</Button>
							)}
						</div>
					</div>
				);
			})}
		</div>
	);
}

function TestTab({
	defaultEngine,
	canManage,
	onExecute,
}: {
	readonly defaultEngine: string;
	readonly canManage: boolean;
	readonly onExecute: (tool: string, args: Record<string, unknown>) => Promise<{ ok: boolean; text: string; engine: string; durationMs: number }>;
}) {
	const { t } = useMessages(messages);
	const [engine, setEngine] = useState(defaultEngine);
	const [query, setQuery] = useState("Pi Roam");
	const [running, setRunning] = useState(false);
	const [output, setOutput] = useState<{ ok: boolean; meta: string; text: string } | undefined>();

	const runSearch = async () => {
		if (!canManage || !query.trim()) return;
		setRunning(true);
		try {
			const res = await onExecute("web_search", { query: query.trim(), engine, max_results: 5 });
			setOutput({ ok: res.ok, meta: `${res.engine} · ${res.durationMs} ms`, text: res.text });
		} catch (e) {
			setOutput({ ok: false, meta: "error", text: e instanceof Error ? e.message : String(e) });
		} finally {
			setRunning(false);
		}
	};

	const runDoctor = async () => {
		if (!canManage) return;
		setRunning(true);
		try {
			const res = await onExecute("doctor", {});
			setOutput({ ok: res.ok, meta: `doctor · ${res.durationMs} ms`, text: res.text });
		} catch (e) {
			setOutput({ ok: false, meta: "error", text: e instanceof Error ? e.message : String(e) });
		} finally {
			setRunning(false);
		}
	};

	return (
		<div className={styles.card}>
			<div className={styles.grid}>
				<label className={styles.field}>
					<span className={styles.label}>{t("testEngine")}</span>
					<select className={styles.control} value={engine} onChange={(e) => setEngine(e.target.value)}>
						{ENGINE_CATALOG.map((item) => (
							<option key={item.id} value={item.id}>
								{item.label} ({item.id})
							</option>
						))}
					</select>
				</label>
				<label className={styles.field}>
					<span className={styles.label}>{t("testQuery")}</span>
					<input
						className={styles.control}
						type="text"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
			</div>
			<div className={styles.row}>
				<Button disabled={!canManage || running || !query.trim()} pending={running} onClick={runSearch}>
					{running ? t("testing") : t("testRun")}
				</Button>
				<Button disabled={!canManage || running} onClick={runDoctor}>
					{t("doctorRun")}
				</Button>
			</div>
			{output && (
				<>
					<div className={styles.row}>
						<span className={`${styles.badge} ${output.ok ? styles.badgeOk : styles.badgeErr}`}>
							{output.ok ? t("testOk") : t("testErr")}
						</span>
						<span className={styles.note}>{output.meta}</span>
					</div>
					<pre className={styles.pre}>{output.text}</pre>
				</>
			)}
		</div>
	);
}

function ActivityTab({
	activity,
	canManage,
	pending,
	onClear,
}: {
	readonly activity: readonly ActivityEntry[];
	readonly canManage: boolean;
	readonly pending: boolean;
	readonly onClear: () => Promise<{ kind: string }>;
}) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.card}>
			<div className={styles.header}>
				<span className={styles.note}>{t("recentCalls", activity.length)}</span>
				{canManage && activity.length > 0 && (
					<Button pending={pending} onClick={onClear}>{t("activityClear")}</Button>
				)}
			</div>
			{activity.length === 0 ? (
				<p className={styles.note}>{t("activityEmpty")}</p>
			) : (
				activity.map((item) => (
					<div key={item.id} className={styles.activityItem}>
						<div className={styles.activityMeta}>
							<span className={`${styles.badge} ${item.ok ? styles.badgeOk : styles.badgeErr}`}>
								{item.ok ? t("testOk") : t("testErr")}
							</span>
							<span className={styles.mono}>{item.tool}</span>
							<span>{t("activityVia", item.engine)}</span>
							<span>{item.durationMs} ms</span>
							<span>{new Date(item.at).toLocaleTimeString()}</span>
						</div>
						<div className={styles.activityTarget}>{item.target}</div>
						{item.preview && <div className={styles.activityPreview}>{item.preview}</div>}
					</div>
				))
			)}
		</div>
	);
}
