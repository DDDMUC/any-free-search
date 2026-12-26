// Static engine metadata for UI grouping, routing defaults, and API key fields.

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
	{ id: "auto", label: "Auto (free routing)", tier: "free", time: true, note: "Routes automatically without spending paid quota" },
	{ id: "bing", label: "Bing", tier: "free", time: false },
	{ id: "ddg", label: "DuckDuckGo HTML", tier: "free", time: true },
	{ id: "ddg-lite", label: "DuckDuckGo Lite", tier: "free", time: true },
	{ id: "anysearch", label: "AnySearch", tier: "keyless", envVar: "ANYSEARCH_API_KEY" },
	{ id: "searxng", label: "SearXNG", tier: "keyless", envVar: "MCP_SEARXNG_INSTANCES", time: true, note: "Comma-separated custom instance URLs" },
	{ id: "exa", label: "Exa", tier: "keyless", envVar: "EXA_API_KEY", time: true, note: "Anonymous MCP fallback available" },
	{ id: "tavily", label: "Tavily", tier: "keyless", envVar: "TAVILY_API_KEY", time: true, note: "Anonymous fallback available" },
	{ id: "keenable", label: "Keenable", tier: "keyless", envVar: "KEENABLE_API_KEY", time: true },
	{ id: "firecrawl", label: "Firecrawl", tier: "keyless", envVar: "FIRECRAWL_API_KEY", time: true },
	{ id: "parallel", label: "Parallel", tier: "keyless", envVar: "PARALLEL_API_KEY", time: true },
	{ id: "you", label: "You.com", tier: "keyless", envVar: "YDC_API_KEY" },
	{ id: "degoog", label: "Degoog", tier: "setup", envVar: "MCP_DEGOOG_INSTANCES", time: true, note: "Comma-separated self-hosted instance URLs" },
	{ id: "agy", label: "Antigravity CLI", tier: "setup", note: "Requires local agy CLI" },
	{ id: "baidu-html", label: "Baidu HTML", tier: "serp" },
	{ id: "so360", label: "360 Search", tier: "serp" },
	{ id: "so360-baike", label: "360 Baike", tier: "serp" },
	{ id: "so360-image", label: "360 Image", tier: "serp" },
	{ id: "so360-news", label: "360 News", tier: "serp" },
	{ id: "sogou", label: "Sogou", tier: "serp" },
	{ id: "wechat", label: "WeChat (Sogou)", tier: "serp" },
	{ id: "toutiao", label: "Toutiao", tier: "serp" },
	{ id: "google", label: "Google (Serp/CSE)", tier: "keyed", envVar: "GOOGLE_CSE_API_KEY", time: true },
	{ id: "serper", label: "Serper", tier: "keyed", envVar: "SERPER_API_KEY", time: true },
	{ id: "serpapi", label: "SerpApi", tier: "keyed", envVar: "SERPAPI_API_KEY", time: true, explicitOnly: true },
	{ id: "searchapi", label: "SearchApi", tier: "keyed", envVar: "SEARCHAPI_API_KEY", time: true, explicitOnly: true },
	{ id: "serpbase", label: "SerpBase", tier: "keyed", envVar: "SERPBASE_API_KEY" },
	{ id: "serply", label: "Serply", tier: "keyed", envVar: "SERPLY_API_KEY" },
	{ id: "perplexity", label: "Perplexity", tier: "keyed", envVar: "PERPLEXITY_API_KEY" },
	{ id: "zhipu", label: "Zhipu", tier: "keyed", envVar: "ZHIPU_API_KEY", time: true },
	{ id: "metaso", label: "Metaso", tier: "keyed", envVar: "METASO_API_KEY", explicitOnly: true },
	{ id: "yandex", label: "Yandex", tier: "keyed", envVar: "YANDEX_API_KEY", explicitOnly: true },
	{ id: "yuanbao", label: "Yuanbao", tier: "keyed", envVar: "YUANBAO_API_KEY", time: true, explicitOnly: true },
	{ id: "doubao", label: "Doubao (Volcengine)", tier: "keyed", envVar: "DOUBAO_SEARCH_API_KEY", time: true },
	{ id: "zhihu_global", label: "Zhihu Global", tier: "keyed", envVar: "ZHIHU_API_KEY", time: true },
	{ id: "zhihu_site", label: "Zhihu Site", tier: "keyed", envVar: "ZHIHU_API_KEY" },
	{ id: "specstream", label: "SpecStream", tier: "keyed", envVar: "SPECSTREAM_API_KEY", explicitOnly: true },
	{ id: "tapline", label: "Tapline", tier: "keyed", envVar: "TAPLINE_API_KEY", time: true, explicitOnly: true },
	{ id: "deepseek-official", label: "DeepSeek Official", tier: "keyed", envVar: "DEEPSEEK_API_KEY" },
	{ id: "deepseek-tools", label: "DeepSeek Tools", tier: "keyed", envVar: "DEEPSEEK_API_KEY", time: true },
];

/** Unique env var names that can be stored on the server. */
export const KEY_SLOTS: readonly { readonly envVar: string; readonly label: string }[] = [
	{ envVar: "TAVILY_API_KEY", label: "Tavily API Key" },
	{ envVar: "EXA_API_KEY", label: "Exa API Key" },
	{ envVar: "KEENABLE_API_KEY", label: "Keenable API Key" },
	{ envVar: "FIRECRAWL_API_KEY", label: "Firecrawl API Key" },
	{ envVar: "PARALLEL_API_KEY", label: "Parallel API Key" },
	{ envVar: "YDC_API_KEY", label: "You.com API Key" },
	{ envVar: "ANYSEARCH_API_KEY", label: "AnySearch API Key" },
	{ envVar: "MCP_SEARXNG_INSTANCES", label: "SearXNG Instances (comma-separated)" },
	{ envVar: "MCP_SEARXNG_BEARER_TOKEN", label: "SearXNG Bearer Token" },
	{ envVar: "MCP_DEGOOG_INSTANCES", label: "Degoog Instances (comma-separated)" },
	{ envVar: "MCP_DEGOOG_API_KEY", label: "Degoog API Key" },
	{ envVar: "SERPER_API_KEY", label: "Serper API Key" },
	{ envVar: "GOOGLE_CSE_API_KEY", label: "Google CSE API Key" },
	{ envVar: "GOOGLE_CSE_ID", label: "Google CSE ID (CX)" },
	{ envVar: "SERPAPI_API_KEY", label: "SerpApi Key" },
	{ envVar: "SEARCHAPI_API_KEY", label: "SearchApi Key" },
	{ envVar: "SERPBASE_API_KEY", label: "SerpBase Key" },
	{ envVar: "SERPLY_API_KEY", label: "Serply Key" },
	{ envVar: "PERPLEXITY_API_KEY", label: "Perplexity Key" },
	{ envVar: "ZHIPU_API_KEY", label: "Zhipu Key" },
	{ envVar: "METASO_API_KEY", label: "Metaso Key" },
	{ envVar: "YANDEX_API_KEY", label: "Yandex Key" },
	{ envVar: "YANDEX_FOLDER_ID", label: "Yandex Folder ID" },
	{ envVar: "YUANBAO_API_KEY", label: "Yuanbao Key" },
	{ envVar: "DOUBAO_SEARCH_API_KEY", label: "Doubao Search Key" },
	{ envVar: "ZHIHU_API_KEY", label: "Zhihu API Key" },
	{ envVar: "SPECSTREAM_API_KEY", label: "SpecStream Key" },
	{ envVar: "TAPLINE_API_KEY", label: "Tapline Key" },
	{ envVar: "DEEPSEEK_API_KEY", label: "DeepSeek API Key" },
];
