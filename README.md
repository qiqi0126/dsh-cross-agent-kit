# 跨 Agent 协作套件 · DSH Cross-Agent Kit

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/qiqi0126/dsh-cross-agent-kit@main/assets/icon.png" alt="DSH Cross-Agent Kit icon" width="180" height="180">
</p>

<p align="center">
  <strong>为 DeepSeek Harness 提供跨 Agent 协作基础 —— 无损会话迁移、跨会话共享记忆、模型切换、Trans Agent 预设与跨会话消息。</strong><br>
  <strong>Cross-agent collaboration for DeepSeek Harness — lossless session migration, shared cross-session memory, model switching, the Trans Agent preset and cross-session messaging.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2563EB.svg"></a>
  <a href="CHANGELOG.md"><img alt="DSH Plugin v1.0.0" src="https://img.shields.io/badge/dsh%20plugin-v1.0.0-7C3AED.svg"></a>
  <a href="docs/ARCHITECTURE.md"><img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6.svg"></a>
  <a href="docs/ARCHITECTURE.md"><img alt="Runtime" src="https://img.shields.io/badge/runtime-Node.js%2022%2B-5391FE.svg"></a>
  <a href="docs/ARCHITECTURE.md"><img alt="Tools" src="https://img.shields.io/badge/tools-3%20builtin-512BD4.svg"></a>
  <a href="#文档索引"><img alt="Docs" src="https://img.shields.io/badge/docs-bilingual%20%E4%B8%AD%2FEN-10B981.svg"></a>
</p>

<p align="center">
  <a href="#简体中文">简体中文</a> · <a href="#english">English</a> · <a href="docs/ARCHITECTURE.md">架构 ARCHITECTURE.md</a> · <a href="docs/HANDOFF_GUIDE.md">交接指南 HANDOFF_GUIDE.md</a>
</p>

---

## 简体中文

### 项目简介

**跨 Agent 协作套件（dsh-cross-agent-kit）** 是一个 DeepSeek Harness（DSH）profile 内置插件包：以 `cordis.patch.yml` 注册 **Trans Agent 预设** 与插件本体，并启用随产品附带的跨会话消息能力，让一个会话里的工作可以无损交给另一个预设或模型的会话继续。

- **3 个内置工具**：`shared_memory`（跨会话键值记忆）、`agent_migrate_session`（无损 fork 会话到目标预设 / 模型）、`agent_set_model`（切换已有会话的模型路由）。
- **Trans Agent 预设**：`id: trans`，名称 `Trans Agent · GPT-6.3`，工具与技能列表与 `standard` 等价，供迁移后的 Agent 使用。
- **跨会话消息**：将随产品附带的 `tool-session-control` 行从 `disabled` 覆盖为启用，获得 `session_send_message`。
- **无损迁移**：通过 `observeSession` → `data.fork(...)` 创建子会话，源会话日志不被修改；源会话正在运行 turn 时直接拒绝迁移。
- **共享记忆带审计**：读写 `$DSH_HOME/cross-agent-memory/memory.json`，写 / 删 / 迁移追加到 `audit.jsonl`。
- **只读校验工具**：`tools/verify-migration.mjs` 解压 `.zstd` 会话日志，逐事件比较源会话与子会话并输出 SHA-256。

> 版本：**1.0.0** · 许可证：**MIT** · 平台：**Windows 10 / 11**（DSH 桌面端）· 运行时：Node.js `^22.19.0 || >=24` · 宿主：DeepSeek Harness `>=0.2.0-rc.2`（建议最新版）

### 核心特性

| 工具 / 组件 | 作用 | 关键参数 / 结果 |
| --- | --- | --- |
| **`shared_memory`** | 跨会话键值记忆 | `write` / `read` / `list` / `search` / `delete`；存储于 `$DSH_HOME/cross-agent-memory/memory.json`，写 / 删记入审计 |
| **`agent_migrate_session`** | 无损 fork 源会话到目标 Agent 预设 / 模型 | 源会话 ID、目标预设（如 `trans`）、可选模型与推理强度；校验参数，拒绝运行中的源会话，返回子会话与迁移点 `atSeq` |
| **`agent_set_model`** | 切换已有会话的模型路由 | 会话 ID、`provider`、`model`、`reasoningEffort`；转发给会话控制器 |
| **Trans Agent 预设** | 与 `standard` 等价的插件列表 + 本工具包 | `cordis.patch.yml` 中 `preset-trans` 行（`id: trans`，`order: 90`） |
| **`tool-session-control`** | 启用跨会话消息 `session_send_message` | `cordis.patch.yml` 将随产品附带的该行覆盖为 `disabled: false` |
| **`tools/verify-migration.mjs`** | 迁移结果只读校验 | `--source` `--child` `--home` `--sessions-dir` `--workspace`；自动定位工作区并输出两侧 SHA-256 |

| 机制 | 说明 |
| --- | --- |
| **无宿主 peer dependency** | `defineSimpleTool()` 直接构造与 `dsh-tools` 的 `defineTool` 相同运行时形状的工具定义，bundle 不依赖未解析的宿主包。 |
| **无损 fork** | `agent_migrate_session` 用 `sessionQuery.observeSession(sourceId)` 读取源事件，调用 `observation.data.fork(childId, { at: atSeq, meta: { agentPreset } })` 创建子会话，再经 `sessionController.resolveAgent`、`selectModel`、`workspaceRegistry.attachSession` 像普通会话一样恢复。 |
| **运行中保护** | 通过 `turnBoundaryOf(...).openTurnStartSeq !== null` 判断源会话是否正在执行 turn，是则直接返回错误。 |
| **共享记忆** | `memory.json` 结构 `{ version, entries, updated_at }`；`auditLine()` 记录写 / 删 / 迁移，审计失败不影响工具结果。 |
| **隐私边界** | 仓库只包含可复用插件代码与文档；原始工作区的 `backup-*`、`handoff/` 与会话日志属于个人数据，未纳入仓库。 |

### 实测验证摘要

2026-12-25 发布前沿用与历史一致的检查（在 Node.js 22 环境执行）：

- **JavaScript 语法**：`index.js`、`tools/verify-migration.mjs` 通过 `node --check`。
- **Node 测试**：`node --test tests/kit.test.mjs` **4 / 4 通过** —— 模拟 `ctx` 验证插件导出 `name` / `inject` 并注册 3 个工具；`shared_memory` 在临时 `DSH_HOME` 中完成 write / read / search / list / delete；`agent_migrate_session` 缺失参数返回错误；`agent_set_model` 正确转发 provider / model / reasoning effort。
- **迁移校验脚本**：`tools/verify-migration.mjs` 语法通过；用于本地已有 `.zstd` 会话日志时逐事件比对。
- **真实 DSH 会话迁移**：发布前未执行，需要完整 DSH 运行时与真实会话；请在测试 profile 中验证后再用于重要会话。

完整记录见 [docs/TESTING.md](docs/TESTING.md)。

### 系统要求 / Requirements

- **宿主**：DeepSeek Harness 桌面端（Windows 10 / 11），版本 `>=0.2.0-rc.2`（使用越新越好）
- **运行时**：Node.js `^22.19.0 || >=24`（用于自测与校验脚本）
- **DSH profile**：可写入 `cordis.patch.yml` 的 profile 目录（默认 `%USERPROFILE%\\.dsh` 或 `$DSH_HOME`）
- **可选**：若会话日志为 `.zstd` 压缩，`tools/verify-migration.mjs` 使用 Node 内置 `zstdDecompressSync` 解压（Node 22 及以上）
- **权限**：对 `$DSH_HOME/cross-agent-memory/` 有读写权限以使用共享记忆

> 仅面向 DSH 插件环境；独立 CLI 用法仅限 `tools/verify-migration.mjs` 校验脚本。

### 安装与启用

#### 方式 A：从源码加入 DSH profile

```powershell
dsh plugin --profile desktop add "<插件绝对路径>\dsh-cross-agent-kit"
```

然后**重启 DeepSeek Harness**。`cordis.patch.yml` 会：

1. `insert` 名为 `preset-trans` 的 Agent 预设（`id: trans`，`order: 90`），其插件列表与 `standard` 等价并包含本工具包；
2. `insert` `cross-agent-kit` 插件行（`name: dsh-cross-agent-kit`，空配置）；
3. 把随产品附带的 `tool-session-control` 行覆盖为 `disabled: false`，启用跨会话消息。

> 若你的 profile 已有自定义的 `trans` 预设或 `tool-session-control` 设置，请先备份 `cordis.patch.yml`。从 Web 编辑器保存的 profile patch 会按 id 覆盖该行的 `config.plugins`。

卸载：

```powershell
dsh plugin --profile desktop remove dsh-cross-agent-kit
```

#### 方式 B：从 Release 下载完整包

从 [Releases](https://github.com/qiqi0126/dsh-cross-agent-kit/releases/latest) 下载 `dsh-cross-agent-kit-v1.0.0.zip` 与 `SHA256SUMS-dsh-cross-agent-kit.txt`，解压到任意目录后执行 `dsh plugin --profile desktop add "<解压目录>"`。

#### 方式 C：目录权限与数据位置

| 路径 | 用途 |
| --- | --- |
| `$DSH_HOME/cross-agent-memory/memory.json` | 共享记忆条目（`{ version, entries, updated_at }`） |
| `$DSH_HOME/cross-agent-memory/audit.jsonl` | 写 / 删 / 迁移审计日志 |
| `$DSH_HOME/sessions/<workspace>/...` | 会话日志（`.zstd` JSONL），供迁移与校验读取 |

### 快速开始

#### 1. 共享记忆

```text
shared_memory { "action": "write", "key": "project.deploy", "value": "release v1.0.0 uses tag + SHA256SUMS" }
shared_memory { "action": "read",  "key": "project.deploy" }
shared_memory { "action": "search", "query": "deploy" }
shared_memory { "action": "list" }
shared_memory { "action": "delete", "key": "project.deploy" }
```

#### 2. 迁移会话

1. 确认源会话**没有正在执行的 turn**。
2. 在源会话中调用 `agent_migrate_session`，指定目标预设（如 `trans`）与可选模型。
3. 插件通过 `observeSession` → `fork` 生成子会话，并在 `$DSH_HOME/cross-agent-memory/audit.jsonl` 记录迁移。
4. 用校验脚本核对子会话是否完整保留了源事件前缀：

```powershell
node tools\verify-migration.mjs --source <源会话ID> --child <子会话ID> --home "$env:USERPROFILE\.dsh"
```

脚本会在 `<home>/sessions` 下寻找同时包含两个会话的工作区目录；也可用 `--sessions-dir` 或 `--workspace` 指定。退出码 `0` 表示一致，`1` 表示不匹配或子会话缺少源前缀。

#### 3. 切换模型

```text
agent_set_model { "sessionId": "<会话ID>", "provider": "<provider>", "model": "<model>", "reasoningEffort": "high" }
```

#### 4. 跨会话消息

安装后，随产品附带的 `tool-session-control` 已启用，可直接使用 `session_send_message` 向其他会话发送消息。

### 命令速览

本插件没有独立 CLI（仅附带只读校验脚本）；以下为主要工具与检查命令：

| 分类 | 工具 / 命令 | 作用 |
| --- | --- | --- |
| 记忆 | `shared_memory` | write / read / list / search / delete，带审计 |
| 迁移 | `agent_migrate_session` | 无损 fork 源会话到目标预设 / 模型 |
| 模型 | `agent_set_model` | 切换已有会话的模型路由 |
| 消息 | `session_send_message` | 跨会话消息（由启用的 `tool-session-control` 提供） |
| 校验 | `node tools\verify-migration.mjs --source <id> --child <id> [--home <dir>]` | 逐事件比较源会话与子会话并输出 SHA-256 |
| 测试 | `node --test tests\kit.test.mjs` | 4 项自测 |
| 语法 | `node --check index.js` | 入口语法检查 |

### 架构总览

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

tools/verify-migration.mjs（只读）
  └─ 定位 sessions 工作区 → 解压 .zstd JSONL → 逐事件规范化比较 → SHA-256
```

- **`cordis.patch.yml`**：DSH bundle patch，注册 `preset-trans`、`cross-agent-kit` 并启用 `tool-session-control`。
- **`index.js`**：插件本体；`defineSimpleTool()` 构造工具定义，注册 `shared_memory`、`agent_migrate_session`、`agent_set_model`；`inject` 声明所需宿主服务。
- **`tools/verify-migration.mjs`**：通用只读校验脚本，参数 `--source` / `--child` / `--home` / `--sessions-dir` / `--workspace`。
- **详细设计与边界**见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，交接规范见 [docs/HANDOFF_GUIDE.md](docs/HANDOFF_GUIDE.md)。

### 安全与可靠性

- **源会话只读**：`agent_migrate_session` 只读取源事件并 fork 到新会话，不修改源会话日志。
- **运行中保护**：源会话正在执行 turn 时拒绝迁移，避免截断运行中的事件。
- **参数校验**：缺失参数、未知预设或无法解析的模型直接返回错误，不进行半迁移。
- **审计可追溯**：写 / 删 / 迁移记录追加到 `audit.jsonl`；审计写入失败不会破坏工具结果，但不会静默丢数据。
- **隐私边界**：共享记忆位于本地 `$DSH_HOME/cross-agent-memory/`；仓库不包含个人备份、交接会话日志、`memory.json` 或本机路径。切勿把 `memory.json`、`audit.jsonl` 或会话日志提交到公开仓库。
- **校验脚本只读**：`tools/verify-migration.mjs` 不写入任何会话文件；仅解压读取并比较。

### 目录结构

```text
dsh-cross-agent-kit/
├── index.js                   # 插件本体：shared_memory / agent_migrate_session / agent_set_model
├── cordis.patch.yml           # bundle patch：Trans Agent 预设、插件行、启用 tool-session-control
├── package.json               # 元数据、exports、dsh.bundle 与 scripts.test
├── icon.svg                   # DSH 插件图标
├── locale/                    # en.json / zh.json 菜单文案
├── tools/
│   └── verify-migration.mjs   # 通用只读迁移校验脚本（SHA-256）
├── tests/
│   └── kit.test.mjs           # 4 项 node:test 自测
├── docs/
│   ├── ARCHITECTURE.md        # 架构与关键设计（中英双语）
│   ├── TESTING.md             # 测试说明（中英双语）
│   ├── FAQ.md                 # 常见问题（中英双语）
│   └── HANDOFF_GUIDE.md       # 交接文档最小结构与隐私边界（中英双语）
├── assets/icon.png            # 512×512 项目图标
├── README.md                  # 本文件（中英双语）
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / AGENTS.md
├── LICENSE                    # MIT License
└── .github/                   # CI 工作流、Issue 与 PR 模板
```

### 文档索引

| 文档 | 内容 | 语言 |
| --- | --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | bundle patch、3 个工具、无损 fork 与共享记忆设计 | 中英双语 |
| [docs/TESTING.md](docs/TESTING.md) | 语法检查、4 项自测与真实迁移测试边界 | 中英双语 |
| [docs/FAQ.md](docs/FAQ.md) | 迁移失败、预设冲突、记忆位置、`.zstd` 校验与隐私 | 中英双语 |
| [docs/HANDOFF_GUIDE.md](docs/HANDOFF_GUIDE.md) | 跨会话交接最小结构、禁止入库清单 | 中英双语 |
| [CHANGELOG.md](CHANGELOG.md) | 版本记录与验证结果 | 中英双语 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献流程与规范 | 中英双语 |
| [SECURITY.md](SECURITY.md) | 数据位置、隐私边界与报告方式 | 中英双语 |
| [AGENTS.md](AGENTS.md) | 面向 AI 编程代理的仓库约定 | 中英双语 |
| [LICENSE](LICENSE) | MIT License | English |

### 开发与测试

```powershell
# 语法检查
node --check index.js
node --check tools\verify-migration.mjs

# 4 项自测（模拟 ctx + 临时 DSH_HOME）
node --test tests\kit.test.mjs

# 用本地真实会话日志校验迁移（只读）
node tools\verify-migration.mjs --source <源会话ID> --child <子会话ID> --home "$env:USERPROFILE\.dsh"
```

- **CI**：`.github/workflows/ci.yml` 在 `ubuntu-latest` 上执行 `node --check` 与 `node --test tests/kit.test.mjs`。
- **修改约定**：改工具字段或 `cordis.patch.yml` 时同步更新 README、`docs/ARCHITECTURE.md` 与 `docs/TESTING.md`；不引入宿主未解析的 peer dependency；中英文文档保持同步。
- **测试说明**：`node --test tests` 目录方式在 Node 22 下行为不稳定，请直接指定测试文件。

### 已知限制与注意事项

- **真实 DSH 迁移未在发布前复跑**：`tests/kit.test.mjs` 使用模拟 `ctx`，真实 `observeSession` / `fork` 路径需在完整 DSH 运行时中验证。
- **依赖 DSH 内部服务形状**：`agent_migrate_session` 与 `agent_set_model` 依赖 `sessionQuery`、`sessionController`、`workspaceRegistry` 等宿主服务；DSH 升级后若签名变化需适配。
- **预设冲突**：`cordis.patch.yml` 会 insert `trans` 预设并覆盖 `tool-session-control`；与已有同 id 配置可能冲突，安装前备份 profile patch。
- **共享记忆是本地明文**：`memory.json` 与 `audit.jsonl` 为本地明文 JSON，不要存密钥或敏感凭据。
- **校验脚本面向 JSONL / `.zstd`**：其他压缩格式或损坏的日志会返回明确错误。
- **Windows 桌面端**：预设按 `process.platform` 在 `tool-bash` 与 `tool-pwsh` 间切换，在 Windows 上使用 PowerShell；其他平台未验证。

### 贡献与反馈

欢迎提交 Issue 与 Pull Request。提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md) 与 [AGENTS.md](AGENTS.md)，保持中英文档同步，并附上 DSH 版本、Node 版本、复现步骤与脱敏后的错误输出。请勿在 Issue 中粘贴会话 ID、共享记忆内容、真实路径或审计日志。安全问题请通过 GitHub 私密漏洞报告渠道反馈。

### 许可证

本项目采用 [MIT License](LICENSE) 开源。Copyright © 2026 qiqi0126。

### 免责声明

本插件会创建会话分支、修改已有会话的模型路由，并启用跨会话消息；共享记忆与审计日志以明文保存在本机。使用者应自行备份重要会话与数据，并确认跨会话消息与模型切换符合所在环境的使用规范。作者不对因配置冲突、DSH 版本升级、会话迁移不完整、消息误发或数据丢失造成的任何损失承担责任。

---

## English

### Overview

**DSH Cross-Agent Kit (`dsh-cross-agent-kit`)** is a profile-local plugin bundle for DeepSeek Harness (DSH): its `cordis.patch.yml` registers the **Trans Agent preset** and the plugin itself, and enables the shipped cross-session messaging capability, so work from one session can continue losslessly in another preset or model.

- **Three built-in tools**: `shared_memory` (cross-session key/value memory), `agent_migrate_session` (lossless session fork to a target preset/model) and `agent_set_model` (switch the model route of an existing session).
- **Trans Agent preset**: `id: trans`, named `Trans Agent · GPT-6.3`, with the same tool and skill list as `standard`, intended for the migrated agent.
- **Cross-session messaging**: overrides the shipped `tool-session-control` row from `disabled` to enabled, exposing `session_send_message`.
- **Lossless migration**: forks a child session via `observeSession` → `data.fork(...)` without touching the source log; refuses while the source has an open turn.
- **Audited shared memory**: reads/writes `$DSH_HOME/cross-agent-memory/memory.json`; write / delete / migrate entries are appended to `audit.jsonl`.
- **Read-only verifier**: `tools/verify-migration.mjs` decompresses `.zstd` session logs, compares source and child event by event and prints SHA-256 hashes.

> Version: **1.0.0** · License: **MIT** · Platform: **Windows 10 / 11** (DSH desktop) · Runtime: Node.js `^22.19.0 || >=24` · Host: DeepSeek Harness `>=0.2.0-rc.2` (latest recommended)

### Key Features

| Tool / component | Purpose | Key parameters / results |
| --- | --- | --- |
| **`shared_memory`** | Cross-session key/value memory | `write` / `read` / `list` / `search` / `delete`; stored in `$DSH_HOME/cross-agent-memory/memory.json`, writes/deletes audited |
| **`agent_migrate_session`** | Lossless fork of a source session to a target preset/model | source session id, target preset (e.g. `trans`), optional model and reasoning effort; validates arguments, rejects running sources, returns the child session and `atSeq` |
| **`agent_set_model`** | Switch the model route of an existing session | session id, `provider`, `model`, `reasoningEffort`; forwarded to the session controller |
| **Trans Agent preset** | Same plugin list as `standard` + this kit | `preset-trans` row in `cordis.patch.yml` (`id: trans`, `order: 90`) |
| **`tool-session-control`** | Enables cross-session messaging `session_send_message` | `cordis.patch.yml` overrides the shipped row to `disabled: false` |
| **`tools/verify-migration.mjs`** | Read-only verification of a migration | `--source` `--child` `--home` `--sessions-dir` `--workspace`; auto-locates the workspace bucket and prints both SHA-256 hashes |

| Mechanism | Details |
| --- | --- |
| **No host peer dependency** | `defineSimpleTool()` builds the same runtime tool shape as `dsh-tools` `defineTool`, so the bundle needs no unresolved host package. |
| **Lossless fork** | `agent_migrate_session` reads source events via `sessionQuery.observeSession(sourceId)`, calls `observation.data.fork(childId, { at: atSeq, meta: { agentPreset } })`, then resumes through `sessionController.resolveAgent`, `selectModel` and `workspaceRegistry.attachSession` like a normal session. |
| **Running-turn guard** | `turnBoundaryOf(...).openTurnStartSeq !== null` detects an active turn and rejects the migration. |
| **Shared memory** | `memory.json` shape `{ version, entries, updated_at }`; `auditLine()` records write / delete / migrate, and audit failures never break a tool result. |
| **Privacy boundary** | The repository contains only reusable plugin code and docs; `backup-*`, `handoff/` and session logs from the original workspace are personal data and are not included. |

### Verified Test Summary

Checks run before publication on 2026-12-25, matching earlier development runs (Node.js 22):

- **JavaScript syntax**: `index.js` and `tools/verify-migration.mjs` pass `node --check`.
- **Node tests**: `node --test tests/kit.test.mjs` — **4 / 4 passed**: mock `ctx` verifies exports `name`/`inject` and registration of three tools; `shared_memory` completes write / read / search / list / delete in a temporary `DSH_HOME`; `agent_migrate_session` returns an error on missing arguments; `agent_set_model` forwards provider / model / reasoning effort.
- **Migration verifier**: `tools/verify-migration.mjs` passes syntax checks; compares local `.zstd` session logs event by event.
- **Live DSH session migration**: not run before publication — requires the full DSH runtime and a real session; validate in a test profile before using it on important sessions.

Full record in [docs/TESTING.md](docs/TESTING.md).

### 系统要求 / Requirements

- **Host**: DeepSeek Harness desktop (Windows 10 / 11), version `>=0.2.0-rc.2` (newer is better)
- **Runtime**: Node.js `^22.19.0 || >=24` (for self-tests and the verifier)
- **DSH profile**: a profile directory whose `cordis.patch.yml` is writable (default `%USERPROFILE%\\.dsh` or `$DSH_HOME`)
- **Optional**: `.zstd` session logs are decompressed with Node's built-in `zstdDecompressSync` (Node 22+)
- **Permissions**: read/write access to `$DSH_HOME/cross-agent-memory/` for shared memory

> Built for the DSH plugin environment; the only standalone CLI is the `tools/verify-migration.mjs` verifier.

### Installation

#### Option A — Add from source to a DSH profile

```powershell
dsh plugin --profile desktop add "<absolute-path>\dsh-cross-agent-kit"
```

Then **restart DeepSeek Harness**. `cordis.patch.yml` will:

1. `insert` the `preset-trans` agent preset (`id: trans`, `order: 90`) with the same plugin list as `standard` plus this kit;
2. `insert` the `cross-agent-kit` row (`name: dsh-cross-agent-kit`, empty config);
3. override the shipped `tool-session-control` row to `disabled: false`, enabling cross-session messaging.

> If your profile already defines a custom `trans` preset or `tool-session-control` setting, back up `cordis.patch.yml` first. A profile patch saved from the Web editor overrides this row's `config.plugins` by id.

Uninstall:

```powershell
dsh plugin --profile desktop remove dsh-cross-agent-kit
```

#### Option B — Download the release package

Download `dsh-cross-agent-kit-v1.0.0.zip` and `SHA256SUMS-dsh-cross-agent-kit.txt` from [Releases](https://github.com/qiqi0126/dsh-cross-agent-kit/releases/latest), extract anywhere and run `dsh plugin --profile desktop add "<extracted-dir>"`.

#### Option C — Data locations

| Path | Purpose |
| --- | --- |
| `$DSH_HOME/cross-agent-memory/memory.json` | Shared memory entries (`{ version, entries, updated_at }`) |
| `$DSH_HOME/cross-agent-memory/audit.jsonl` | Write / delete / migrate audit log |
| `$DSH_HOME/sessions/<workspace>/...` | Session logs (`.zstd` JSONL) read by migration and verification |

### Quick Start

#### 1. Shared memory

```text
shared_memory { "action": "write", "key": "project.deploy", "value": "release v1.0.0 uses tag + SHA256SUMS" }
shared_memory { "action": "read",  "key": "project.deploy" }
shared_memory { "action": "search", "query": "deploy" }
shared_memory { "action": "list" }
shared_memory { "action": "delete", "key": "project.deploy" }
```

#### 2. Migrating a session

1. Confirm the source session has **no running turn**.
2. In the source session, call `agent_migrate_session` with the target preset (e.g. `trans`) and optional model.
3. The plugin creates the child via `observeSession` → `fork` and records the migration in `$DSH_HOME/cross-agent-memory/audit.jsonl`.
4. Verify the child has preserved the full source prefix:

```powershell
node tools\verify-migration.mjs --source <source-session-id> --child <child-session-id> --home "$env:USERPROFILE\.dsh"
```

The script locates the workspace bucket under `<home>/sessions` containing both ids; `--sessions-dir` and `--workspace` override discovery. Exit code `0` means identical; `1` means mismatch or a child missing the source prefix.

#### 3. Switching models

```text
agent_set_model { "sessionId": "<session-id>", "provider": "<provider>", "model": "<model>", "reasoningEffort": "high" }
```

#### 4. Cross-session messaging

After installation, the shipped `tool-session-control` is enabled and `session_send_message` is directly available.

### Command Overview

The plugin has no standalone CLI (only the read-only verifier); key tools and checks:

| Category | Tool / command | Purpose |
| --- | --- | --- |
| Memory | `shared_memory` | write / read / list / search / delete, audited |
| Migration | `agent_migrate_session` | lossless fork of a source session to a target preset/model |
| Model | `agent_set_model` | switch the model route of an existing session |
| Messaging | `session_send_message` | cross-session messages (provided by the enabled `tool-session-control`) |
| Verify | `node tools\verify-migration.mjs --source <id> --child <id> [--home <dir>]` | event-by-event comparison with SHA-256 |
| Tests | `node --test tests\kit.test.mjs` | 4 self-tests |
| Syntax | `node --check index.js` | entry syntax check |

### Architecture Overview

```text
cordis.patch.yml
  ├─ preset-trans ('@deepseek-ai/dsh-agent-preset', id: trans)
  │    same plugin list as standard + this kit
  ├─ cross-agent-kit (index.js)
  │    ├─ shared_memory           cross-session key/value memory
  │    ├─ agent_migrate_session   lossless session fork to a preset/model
  │    └─ agent_set_model         switch the model route of an existing session
  └─ tool-session-control (disabled: false) → enables session_send_message
        │
        ▼
$DSH_HOME/cross-agent-memory/
  ├─ memory.json   ({ version, entries, updated_at })
  └─ audit.jsonl   (write / delete / migrate audit entries)

tools/verify-migration.mjs (read-only)
  └─ locate sessions workspace → decompress .zstd JSONL → canonical event compare → SHA-256
```

- **`cordis.patch.yml`**: DSH bundle patch registering `preset-trans`, `cross-agent-kit` and enabling `tool-session-control`.
- **`index.js`**: the plugin; `defineSimpleTool()` builds tool definitions and registers `shared_memory`, `agent_migrate_session`, `agent_set_model`; `inject` declares host services.
- **`tools/verify-migration.mjs`**: generic read-only verifier with `--source` / `--child` / `--home` / `--sessions-dir` / `--workspace`.
- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design and [docs/HANDOFF_GUIDE.md](docs/HANDOFF_GUIDE.md) for handoff conventions.

### Security & Reliability

- **Source session is read-only**: `agent_migrate_session` only reads source events and forks into a new session, never edits the source log.
- **Running-turn guard**: migrations are refused while the source executes a turn, preventing truncated active events.
- **Argument validation**: missing arguments, unknown presets or unresolvable models fail explicitly instead of half-migrating.
- **Auditable**: write / delete / migrate actions are appended to `audit.jsonl`; audit write failures never corrupt results and are not silently dropped.
- **Privacy boundary**: shared memory lives locally in `$DSH_HOME/cross-agent-memory/`; the repository contains no personal backups, handoff session logs, `memory.json` or local paths. Never commit `memory.json`, `audit.jsonl` or session logs to a public repository.
- **Verifier is read-only**: `tools/verify-migration.mjs` writes nothing; it only decompresses, reads and compares.

### Repository Layout

```text
dsh-cross-agent-kit/
├── index.js                   # plugin body: shared_memory / agent_migrate_session / agent_set_model
├── cordis.patch.yml           # bundle patch: Trans Agent preset, kit row, enable tool-session-control
├── package.json               # metadata, exports, dsh.bundle and scripts.test
├── icon.svg                   # DSH plugin icon
├── locale/                    # en.json / zh.json menu strings
├── tools/
│   └── verify-migration.mjs   # generic read-only migration verifier (SHA-256)
├── tests/
│   └── kit.test.mjs           # 4 node:test self-tests
├── docs/
│   ├── ARCHITECTURE.md        # architecture and key decisions (bilingual)
│   ├── TESTING.md             # testing guide (bilingual)
│   ├── FAQ.md                 # FAQ (bilingual)
│   └── HANDOFF_GUIDE.md       # minimal handoff structure and privacy boundary (bilingual)
├── assets/icon.png            # 512×512 project icon
├── README.md                  # This file (bilingual)
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / AGENTS.md
├── LICENSE                    # MIT License
└── .github/                   # CI workflow, issue and PR templates
```

### Documentation Index

| Document | Contents | Language |
| --- | --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | bundle patch, three tools, lossless fork and shared memory design | 中文 + English |
| [docs/TESTING.md](docs/TESTING.md) | syntax checks, 4 self-tests and live-migration test boundary | 中文 + English |
| [docs/FAQ.md](docs/FAQ.md) | failed migration, preset conflicts, memory location, `.zstd` verification and privacy | 中文 + English |
| [docs/HANDOFF_GUIDE.md](docs/HANDOFF_GUIDE.md) | minimal cross-session handoff structure and do-not-commit list | 中文 + English |
| [CHANGELOG.md](CHANGELOG.md) | version history and verification results | 中文 + English |
| [CONTRIBUTING.md](CONTRIBUTING.md) | contribution flow and conventions | 中文 + English |
| [SECURITY.md](SECURITY.md) | data locations, privacy boundary and reporting | 中文 + English |
| [AGENTS.md](AGENTS.md) | repository conventions for AI coding agents | 中文 + English |
| [LICENSE](LICENSE) | MIT License | English |

### Development & Testing

```powershell
# Syntax checks
node --check index.js
node --check tools\verify-migration.mjs

# 4 self-tests (mock ctx + temporary DSH_HOME)
node --test tests\kit.test.mjs

# Verify a migration against real local session logs (read-only)
node tools\verify-migration.mjs --source <source-id> --child <child-id> --home "$env:USERPROFILE\.dsh"
```

- **CI**: `.github/workflows/ci.yml` runs `node --check` and `node --test tests/kit.test.mjs` on `ubuntu-latest`.
- **Editing conventions**: when changing tool fields or `cordis.patch.yml`, update README, `docs/ARCHITECTURE.md` and `docs/TESTING.md` together; do not add unresolved host peer dependencies; keep Chinese and English docs in sync.
- **Testing note**: `node --test tests` (directory mode) behaves inconsistently on Node 22 — pass the test file explicitly.

### Known Limitations

- **Live DSH migration was not re-run before publication**: `tests/kit.test.mjs` uses a mock `ctx`; the real `observeSession` / `fork` path must be validated in the full DSH runtime.
- **Depends on internal host service shapes**: `agent_migrate_session` and `agent_set_model` rely on `sessionQuery`, `sessionController`, `workspaceRegistry` and friends; a DSH upgrade that changes their signatures needs an adapter.
- **Preset conflicts**: `cordis.patch.yml` inserts the `trans` preset and overrides `tool-session-control`; this can conflict with existing same-id configuration — back up the profile patch before installing.
- **Shared memory is local plaintext**: `memory.json` and `audit.jsonl` are plain local JSON; never store secrets or credentials there.
- **Verifier expects JSONL / `.zstd`**: other compression formats or corrupted logs fail with an explicit error.
- **Windows desktop**: the preset switches between `tool-bash` and `tool-pwsh` by `process.platform`, so Windows uses PowerShell; other platforms are untested.

### Contributing & Feedback

Issues and Pull Requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [AGENTS.md](AGENTS.md) first, keep Chinese and English docs in sync, and include DSH version, Node version, reproduction steps and redacted error output. Never paste session ids, shared memory contents, local paths or audit logs into an issue. Report security issues through GitHub private vulnerability reporting.

### License

Released under the [MIT License](LICENSE). Copyright © 2026 qiqi0126.

### Disclaimer

This plugin creates session branches, changes the model route of existing sessions and enables cross-session messaging; shared memory and audit logs are stored locally in plaintext. Users should back up important sessions and data themselves and ensure that cross-session messaging and model switching comply with the rules of their environment. The authors accept no liability for loss caused by configuration conflicts, DSH upgrades, incomplete migrations, mis-sent messages or data loss.

---

## 更多项目 · More Projects

**qiqi0126** 持续发布 DeepSeek Harness 插件、Windows 桌面自动化、Agent 技能与独立游戏。浏览全部项目与中英双语介绍：[github.com/qiqi0126](https://github.com/qiqi0126)

**qiqi0126** keeps shipping DeepSeek Harness plugins, Windows desktop automation, agent skills and indie games. Browse every project with bilingual docs at [github.com/qiqi0126](https://github.com/qiqi0126).
