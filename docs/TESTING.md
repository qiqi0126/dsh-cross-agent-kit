# 测试说明 · Testing

## 简体中文

| 检查项 | 命令 | 结果 |
| --- | --- | --- |
| JavaScript 语法 | `node --check index.js`、`node --check tools/verify-migration.mjs` | 通过 |
| Node 测试 | `node --test tests/kit.test.mjs` | **4 / 4 通过** |
| 迁移校验脚本 | `node tools/verify-migration.mjs --source <id> --child <id> --sessions-dir <dir>` | 语法通过；用于本地已有会话日志时逐事件比对 |
| 真实 DSH 会话迁移 | 未在发布前执行 | 需要完整 DSH 运行时与真实会话 |

`tests/kit.test.mjs` 使用模拟 `ctx` 验证：插件导出 `name`/`inject` 并注册三个工具；`shared_memory` 在临时 `DSH_HOME` 中完成 write / read / search / list / delete；`agent_migrate_session` 对缺失参数返回错误；`agent_set_model` 正确转发 provider/model/reasoning effort。

`tools/verify-migration.mjs` 是只读校验脚本：自动在 `<DSH_HOME>/sessions` 下寻找同时包含源会话与子会话的工作区目录，解压 `.zstd` JSONL，逐事件比较规范化 JSON，输出两侧 SHA-256；不匹配或子会话缺少源前缀时退出码为 1。

## English

| Check | Command | Result |
| --- | --- | --- |
| JavaScript syntax | `node --check index.js`, `node --check tools/verify-migration.mjs` | passed |
| Node tests | `node --test tests/kit.test.mjs` | **4 / 4 passed** |
| Migration verifier | `node tools/verify-migration.mjs --source <id> --child <id> --sessions-dir <dir>` | syntax checked; compares local session logs event by event |
| Live DSH session migration | not run before publication | requires the full DSH runtime and a real session |

`tests/kit.test.mjs` uses a mock `ctx` to verify exports and registration of all three tools; the full `shared_memory` flow (write / read / search / list / delete) in a temporary `DSH_HOME`; `agent_migrate_session` error on missing arguments; and `agent_set_model` forwarding provider/model/reasoning effort.

`tools/verify-migration.mjs` is read-only: it locates the workspace bucket under `<DSH_HOME>/sessions` containing both session ids, decompresses `.zstd` JSONL, compares canonical JSON event by event and prints both SHA-256 hashes; it exits 1 on mismatch or when the child is missing the source prefix.
