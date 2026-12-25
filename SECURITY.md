# Security Policy · 安全策略

## 支持范围 / Supported versions

| 版本 / Version | 支持 / Supported |
| --- | --- |
| 1.0.0（最新 / latest） | ✅ |
| 更早版本 / Older versions | ❌ |

## 安全模型 / Security model

`shared_memory` 会把内容明文写入 `$DSH_HOME/cross-agent-memory/memory.json`，请勿写入密码、令牌或隐私数据；迁移审计记录写入同目录 `audit.jsonl`。迁移工具只读源会话、创建新会话，不修改源日志；`tools/verify-migration.mjs` 只读本地 `.zstd` 会话文件，不上传任何内容。

`shared_memory` stores plaintext values in `$DSH_HOME/cross-agent-memory/memory.json` — never put passwords, tokens or private data there; migration audit entries go to `audit.jsonl` in the same directory. Migration only reads the source session and creates a new one; it never modifies the source log. `tools/verify-migration.mjs` only reads local `.zstd` session files and uploads nothing.

## 报告漏洞 / Reporting a vulnerability

请使用 GitHub 的私密漏洞报告渠道（Security → Report a vulnerability），不要为安全问题开公开 Issue，也不要在 Issue 中粘贴真实凭据、主机地址、会话 ID 或日志。

Please use GitHub private vulnerability reporting (Security → Report a vulnerability). Do not open a public issue for security problems and never paste real credentials, host addresses, session IDs or logs into an issue.

请尽量包含：受影响版本、复现步骤、影响范围、最小化脱敏后的证据，以及你希望的修复方向。

Include the affected version, reproduction steps, impact, minimized redacted evidence and any suggested fix.

## 不在范围内的内容 / Out of scope

- 需要本机已被入侵、管理员权限已丢失或恶意插件已安装才能触发的场景 / Scenarios that require an already-compromised machine, admin access or a malicious plugin
- 社会工程、物理访问或第三方软件（DSH、ToDesk、SSH 服务器、pnpm 等）自身漏洞 / Social engineering, physical access or vulnerabilities in third-party software
- 未按 README 提示配置导致的误操作 / Misuse caused by ignoring README guidance
