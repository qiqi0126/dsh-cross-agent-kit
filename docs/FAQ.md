# 常见问题 · FAQ

## 简体中文

**Q：迁移会修改或消耗源会话吗？**
A：不会。`agent_migrate_session` 只读取源会话事件并创建新的 fork 会话，源会话日志保持不变；源会话正在运行 turn 时会拒绝迁移。

**Q：迁移后的新会话没有立刻出现在列表里？**
A：插件会尝试通过 `workspaceRegistry.attachSession` 把新会话挂到源会话所在工作区；若挂载失败会返回 `ok: true` 与 `warning`，可按返回的 `session_id` 在工作区中手动定位。

**Q：默认模型是什么？可以换吗？**
A：默认 `deepseek-account / deepseek-flash`；可传 `provider`、`model`、`reasoning_effort`，或迁移后用 `agent_set_model` 切换。若模型选择失败，迁移结果会带 `model_warning`，会话本身仍已创建。

**Q：`shared_memory` 存在哪？多人共用吗？**
A：存在 `$DSH_HOME/cross-agent-memory/memory.json`，是当前 DSH home 下的所有会话/预设共享的明文键值库，不跨机器同步。不要写密码或隐私数据。

**Q：如何验证迁移是无损的？**
A：运行 `node tools/verify-migration.mjs --source <源会话> --child <fork 会话>`（可选 `--home` 或 `--sessions-dir`），逐事件比对并输出两侧 SHA-256，`mismatches: 0` 且子会话事件数不少于源会话即通过。

**Q：为什么仓库里没有 `backup-*`、`handoff/` 和 `REPORT*.md`？**
A：它们包含个人会话日志、记忆、工作区路径与私有项目信息，为保护隐私未纳入公开仓库；本仓库只提供可复用插件、校验脚本与通用文档。

## English

**Q: Does migration modify or consume the source session?**
A: No. `agent_migrate_session` only reads source events and creates a new fork; the source log stays untouched, and migration is rejected while the source turn is running.

**Q: The new session does not show up in the list immediately.**
A: The plugin tries `workspaceRegistry.attachSession` to attach the fork to the source workspace. If attaching fails it returns `ok: true` with a `warning` and the new `session_id` so you can locate it manually.

**Q: What is the default model? Can I change it?**
A: The default is `deepseek-account / deepseek-flash`; pass `provider`, `model` and `reasoning_effort`, or call `agent_set_model` afterwards. If model selection fails, the result includes `model_warning` while the session still exists.

**Q: Where is `shared_memory` stored? Is it shared?**
A: In `$DSH_HOME/cross-agent-memory/memory.json` — a plaintext key/value store shared by every session and preset in that DSH home, not synced across machines. Never store passwords or private data there.

**Q: How do I verify a migration is lossless?**
A: Run `node tools/verify-migration.mjs --source <source-id> --child <child-id>` (optionally `--home` or `--sessions-dir`). It compares events and prints both SHA-256 hashes; it passes when `mismatches: 0` and the child has at least as many events as the source.

**Q: Why are `backup-*`, `handoff/` and `REPORT*.md` missing?**
A: They contain personal session logs, memory, workspace paths and private project data and are excluded from the public repository for privacy. This repo ships only the reusable plugin, verifier and generic docs.
