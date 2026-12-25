# 架构说明 · Architecture

## 简体中文

`dsh-cross-agent-kit` 是一个 DSH profile 内置插件包（`package.json#dsh.bundle.patch` 指向 `cordis.patch.yml`）。`cordis.patch.yml` 通过 `insert` 注册 `trans` Agent 预设与 `cross-agent-kit` 插件行，并把随产品附带的 `tool-session-control` 行从 `disabled` 覆盖为启用。

```text
cordis.patch.yml
  ├─ preset-trans（'@deepseek-ai/dsh-agent-preset'，id: trans）
  │    与 standard 等价的插件列表 + 本工具包
  ├─ cross-agent-kit（index.js）
  │    ├─ shared_memory           跨会话键值记忆
  │    ├─ agent_migrate_session   无损 fork 会话到目标预设/模型
  │    └─ agent_set_model         切换已有会话的模型路由
  └─ tool-session-control（disabled: false）→ 启用 session_send_message
        │
        ▼
$DSH_HOME/cross-agent-memory/
  ├─ memory.json   （{ version, entries, updated_at }）
  └─ audit.jsonl   （write / delete / migrate 审计）
```

### 关键设计

- **不依赖私有宿主包**：`defineSimpleTool()` 直接构造与 `dsh-tools` `defineTool` 相同运行时形状的工具定义，bundle 不需要未解析的 peer dependency。
- **无损迁移**：`agent_migrate_session` 通过 `sessionQuery.observeSession(sourceId)` 读取源事件，使用 `observation.data.fork(childId, { at: atSeq, meta: { agentPreset } })` 创建新会话，再经 `sessionController.resolveAgent`、`selectModel` 与 `workspaceRegistry.attachSession` 像普通会话一样恢复；源会话日志不被修改。
- **运行中保护**：如果源会话正在执行 turn（`turnBoundaryOf(...).openTurnStartSeq !== null`），迁移直接返回错误，避免截断运行中的事件。
- **共享记忆**：读写 `$DSH_HOME/cross-agent-memory/memory.json`，支持 `write/read/list/search/delete`，`auditLine()` 记录写/删/迁移操作，审计失败不影响工具结果。
- **隐私边界**：仓库只包含可复用插件代码；原始工作区的 `backup-*`、`handoff/` 与会话日志属于个人数据，未纳入仓库。

## English

`dsh-cross-agent-kit` is a profile-local DSH plugin bundle (`package.json#dsh.bundle.patch` points to `cordis.patch.yml`). The patch inserts the `trans` agent preset and the `cross-agent-kit` row, and flips the shipped `tool-session-control` row from `disabled` to enabled.

```text
cordis.patch.yml
  ├─ preset-trans ('@deepseek-ai/dsh-agent-preset', id: trans)
  │    same plugin list as standard + this kit
  ├─ cross-agent-kit (index.js)
  │    ├─ shared_memory           cross-session key/value memory
  │    ├─ agent_migrate_session   lossless session fork to a preset/model
  │    └─ agent_set_model         switch model route of an existing session
  └─ tool-session-control (disabled: false) → enables session_send_message
        │
        ▼
$DSH_HOME/cross-agent-memory/
  ├─ memory.json   ({ version, entries, updated_at })
  └─ audit.jsonl   (write / delete / migrate audit entries)
```

Key decisions: no unresolved host peer dependency — `defineSimpleTool()` builds the same runtime tool shape as `dsh-tools` `defineTool`; lossless migration reads events via `sessionQuery.observeSession`, forks with `observation.data.fork(childId, { at: atSeq, meta: { agentPreset } })`, then resumes through `sessionController.resolveAgent`, `selectModel` and `workspaceRegistry.attachSession` like a normal session while leaving the source untouched; running turns are rejected via `turnBoundaryOf(...).openTurnStartSeq !== null`; shared memory lives in `$DSH_HOME/cross-agent-memory/memory.json` with best-effort audit; and personal backups, handoff data and session logs from the original workspace are deliberately not included.
