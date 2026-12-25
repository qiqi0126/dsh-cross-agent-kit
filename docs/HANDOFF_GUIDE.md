# 交接文档指南 · Handoff Guide

## 简体中文

把工作从旧会话交给新 Agent 时，交接内容应只包含**继续工作所必需的事实**，不要复制完整会话日志、个人路径或凭据。

推荐的最小交接结构：

1. **身份与范围**：工作区名称、项目名称、当前版本与目标；路径使用相对路径或环境变量（如 `$DSH_HOME`），不要写个人用户名目录。
2. **硬约束**：不可违反的产品规则、兼容性要求与禁止事项，逐条编号。
3. **已完成与未完成**：已完成项附验证方式与结果；未完成项写清下一步、依赖与验收标准。
4. **关键引用**：只引用仓库内路径或公开链接，不写会话 ID、私有消息 ID 或本机绝对路径。
5. **只读声明**：说明哪些日志/存档只能读取，不能修改。

不要提交到公开仓库的内容：`backup-*`、会话 `.zstd` 日志、`memory.json`、`workspace.json`、`projcache`、个人微信/文档路径、真实主机与账号。需要保留时请留在本机并加入 `.gitignore`。

## English

When handing work from an old session to a new agent, include only the **facts required to continue** — never the full session log, personal paths or credentials.

Recommended minimal handoff structure:

1. **Identity and scope**: workspace and project names, current version and goal; use relative paths or environment variables such as `$DSH_HOME`, never a personal home directory.
2. **Hard constraints**: numbered product rules, compatibility requirements and prohibitions.
3. **Done and next**: completed items with how they were verified; pending items with next step, dependencies and acceptance criteria.
4. **Key references**: only in-repo paths or public links — no session IDs, private message IDs or absolute local paths.
5. **Read-only declaration**: which logs/archives must only be read, never modified.

Never commit to a public repository: `backup-*`, `.zstd` session logs, `memory.json`, `workspace.json`, `projcache`, personal chat/document paths, real hosts or accounts. Keep them locally and add them to `.gitignore`.
