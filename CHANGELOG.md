# Changelog · 更新日志

All notable changes to **Cross-Agent Kit** are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

本项目的重要变更均记录于此，格式参考 Keep a Changelog 与语义化版本。

## [1.0.0] — 2026-12-25

### Added / 新增

- `trans` Agent 预设：插件列表与 `standard` 等价，额外暴露 `shared_memory`、`agent_migrate_session` 与 `agent_set_model`。
- `agent_migrate_session`：把源会话完整事件前缀（含思考、工具调用、工具结果）fork 成新会话，可指定目标预设、provider/model、reasoning effort、截止 seq 与标题，不修改源会话。
- `shared_memory`：`$DSH_HOME/cross-agent-memory/memory.json` 下的跨会话键值记忆，支持 write / read / list / search / delete，并记录审计日志。
- `agent_set_model`：通过 session controller 切换已有会话的模型路由并保留历史。
- 启用随产品附带的 `tool-session-control` 行，使 `session_send_message` 可用。
- `tools/verify-migration.mjs`：通用迁移校验脚本，按事件逐条比对源会话与 fork 会话并输出 SHA-256。

- `trans` Agent preset: same plugin list as `standard`, plus `shared_memory`, `agent_migrate_session` and `agent_set_model`.
- `agent_migrate_session`: losslessly forks the full source event prefix (reasoning, tool calls, tool results) into a new session with configurable preset, provider/model, reasoning effort, cutoff seq and title; the source stays untouched.
- `shared_memory`: cross-session key/value memory under `$DSH_HOME/cross-agent-memory/memory.json` with write / read / list / search / delete and an audit log.
- `agent_set_model`: switches an existing session's model route through the session controller while preserving history.
- Enables the shipped `tool-session-control` row so `session_send_message` becomes available.
- `tools/verify-migration.mjs`: generic migration checker that compares source and fork events one by one and prints SHA-256 hashes.

### Verified / 验证

- `index.js`、`tools/verify-migration.mjs` 通过 `node --check`。
- Node 测试：**4 / 4 通过**，覆盖工具注册、`shared_memory` 全流程、`agent_migrate_session` 参数校验与 `agent_set_model` 转发。
- 仓库不包含任何个人会话日志、备份或交接数据；原始工作区的 `backup-*`、`handoff/`、`REPORT*.md` 均未入库。

### Documentation / 文档

- 统一为 `local-desktop-control` 风格的中英双语 README 与配套文档；README 图片使用 jsDelivr CDN 地址，避免 `raw.githubusercontent.com` 不可达导致裂图。
- Bilingual README unified with the `local-desktop-control` template; README images use jsDelivr CDN URLs so they load even when `raw.githubusercontent.com` is unreachable.
- Public release sanitized: personal paths, real server credentials, private session logs and backups removed.
