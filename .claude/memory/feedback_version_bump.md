---
name: Version bump on every change
description: Must bump version number for every code modification
type: feedback
---

**规则：** 每次修改代码后，必须同时更新版本号。

**Why:**
- 版本号用于跟踪项目的每次变更
- 用户明确要求版本号管理必须严格执行
- 避免忘记或重复更新版本号的问题

**How to apply:**
- 在修改任何代码文件（.js, .jsx, .css, .json 等）后
- 立即更新 `client/src/App.jsx` 中的 `APP_VERSION` 常量
- 版本号递增规则：补丁版本 +1（v0.0.x → v0.0.x+1）
- 不要等待或遗漏版本号更新
