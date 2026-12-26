# any-free-search

**Multi-engine web search, URL fetching, academic lookup, and diagnostics plugin for Pi Roam — with native Settings UI, session side panel, tool cards, and automatic localization (`en` / `zh-Hans` / `zh-Hant`).**

Powered by the standalone headless engine layer from [**DDDMUC/dsh-free-search**](https://github.com/DDDMUC/dsh-free-search) (free web search even without an API key, plus MCP support). If you find this useful, please consider giving the upstream repo a **Star**!

[中文](#中文) · [English](#english)

---

## 中文

### 功能特性

- **开箱即用**：内置 76 个纯 Node 无头引擎模块（0 外部 npm 依赖），支持 40 个内置路由/引擎 ID（含免密钥免费引擎 `auto` / `bing` / `ddg` / `ddg-lite`、可选 Key 引擎、HTML SERP 抓取及需 Key 的商业引擎）。
- **原生 UI**：
  - **应用页 / 全局设置 → Free Search**：4 个标签页
    - **引擎与路由**：默认引擎、安全搜索、最大结果数、抓取超时、代理覆盖、全局禁用引擎开关
    - **API 密钥**：30 个环境变量槽位（由 `engine/engine_meta.js` 唯一派生），密钥仅保存在服务端，绝不回传浏览器或 Worker
    - **测试与诊断**：在线测试搜索延迟与结果，一键运行 `doctor` 诊断
    - **搜索动态**：查看最近 100 条调用记录并支持清空
  - **会话右侧栏面板（`+` → `Free Search`）**：查看当前会话/全部搜索动态，临时排除当前会话的搜索引擎
  - **对话流工具卡片**：搜索、抓取、学术检索、工具箱调用自动渲染摘要卡片
  - **自动跟随语言**：内置 `en` / `zh-Hans` / `zh-Hant`，自动跟随 Pi Roam 与浏览器语言设置
- **Agent 工具**：
  - `local__free_search__settings__search`（网页搜索 `web_search`）
  - `local__free_search__settings__fetch`（网页抓取 `web_fetch`）
  - `local__free_search__settings__scholar`（学术搜索、全文与引用关系）
  - `local__free_search__settings__toolbox`（透传 `advanced_search`、`multi_search`、`research`、`domain_search`、`platform_search`、`video_search`、`image_search`、`weather`、`cache_search`、`file_search`、`free_search_test`、`doctor`）

### 安装到 Pi Roam

将本仓库克隆或复制到你的 Pi Roam 插件目录（例如 `<Pi 配置目录>/server/default/plugins/free-search`），然后执行：

```sh
pi-roam plugin check <插件目录>
pi-roam apply
```

刷新 Pi Roam 页面后即可在 **应用列表**、**全局设置 → Free Search** 以及任意会话的 **`+` → Free Search** 中使用。

### 上游与致谢

核心搜索引擎与工具层移植自 [DDDMUC/dsh-free-search](https://github.com/DDDMUC/dsh-free-search)：

> 为 DeepSeek Harness 提供的免费网络搜索服务商：即使没有 API 密钥也可使用；同时提供 MCP。

觉得好用的话，欢迎去 [DDDMUC/dsh-free-search](https://github.com/DDDMUC/dsh-free-search) 点一个 Star。

### 许可证

本项目沿用上游的 `MIT + NO CLAUDE License (MITNC-1.0)`，详见 [LICENSE](./LICENSE)。

---

## English

### Features

- **Zero-dependency headless search core**: 76 pure Node modules vendored from `dsh-free-search` supporting 40 built-in routing/engine IDs (free keyless `auto` / `bing` / `ddg` / `ddg-lite`, optional-key engines, HTML SERP scrapers, and keyed APIs).
- **Native Pi Roam UI**:
  - **App view / Global Settings → Free Search**: 4 tabs (`Engines`, `API Keys`, `Test & Doctor`, `Activity`).
  - **Server-only API keys**: Stored on the server via `thingValue` and never sent back to browsers or workers (UI displays `Set (plugin)` / `Set (env)` / `Not set`).
  - **Session side panel (`+` → `Free Search`)**: View live activity filtered to the current session (or all sessions) and temporarily exclude engines for that session only.
  - **Transcript tool cards**: Clean summary cards for search, fetch, scholar, and toolbox calls.
  - **Automatic localization**: Ships `en`, `zh-Hans`, and `zh-Hant`, automatically following Pi Roam / browser language settings.
- **Agent tools**:
  - `local__free_search__settings__search` (`web_search`)
  - `local__free_search__settings__fetch` (`web_fetch`)
  - `local__free_search__settings__scholar` (academic search, fulltext, citations)
  - `local__free_search__settings__toolbox` (`advanced_search`, `multi_search`, `research`, `domain_search`, `platform_search`, `video_search`, `image_search`, `weather`, `cache_search`, `file_search`, `free_search_test`, `doctor`)

### Install in Pi Roam

Clone or copy this repository into your Pi Roam plugins folder (for example `<pi-config>/server/default/plugins/free-search`), then run:

```sh
pi-roam plugin check <plugin-dir>
pi-roam apply
```

Reload the Pi Roam page to open **Free Search** from the app switcher, **Global Settings**, or any session's **`+` → Free Search** side panel.

### Upstream Credit

The search engine core is ported from [DDDMUC/dsh-free-search](https://github.com/DDDMUC/dsh-free-search) (*Free web search provider for DeepSeek Harness: usable even without an API key; also provides MCP.*).

If this helps you, please consider starring [DDDMUC/dsh-free-search](https://github.com/DDDMUC/dsh-free-search) on GitHub!

### License

Distributed under the upstream `MIT + NO CLAUDE License (MITNC-1.0)`. See [LICENSE](./LICENSE).
