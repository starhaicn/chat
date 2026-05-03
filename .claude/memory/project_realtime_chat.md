---
name: Real-time Chat System
description: Real-time chat application with WebSocket, SQLite, and emoji support
type: project
---

**项目名称：** 实时聊天系统 (Real-time Chat)
**当前版本：** v0.0.8
**最终状态：** ✅ 已完成并部署

**技术栈：**
- 前端: React 18 + Vite
- 后端: Node.js + Express + Socket.IO
- 数据库: SQLite (better-sqlite3)
- 部署: nginx + systemd
- 目标平台: Debian/Raspberry Pi OS (aarch64)

**核心功能：**
1. ✅ WebSocket 实时通讯（Socket.IO）
2. ✅ 多用户在线和广播
3. ✅ SQLite 持久化存储（聊天历史）
4. ✅ 用户头像生成（DiceBear API）
5. ✅ 登录状态持久化（localStorage，刷新自动恢复）
6. ✅ Emoji 表情（80个常用表情）
7. ✅ 响应式界面（移动端支持）
8. ✅ nginx 反向代理（WebSocket 支持）
9. ✅ systemd 服务（自启动）

**版本历史：**
- v0.0.1-0.0.2: 初始版本，基础功能
- v0.0.3: 版本号显示更新
- v0.0.4: 修复退出登录后无法重新登录 bug
- v0.0.5: 修复版本号重复显示问题
- v0.0.6: 去掉浏览器标题中的版本号
- v0.0.7: 添加 emoji 表情功能（80个表情）
- v0.0.8: 修复刷新后返回登录页面的 bug（自动恢复登录）

**部署路径：**
- 安装目录: `/opt/chat/`
- 数据目录: `/opt/chat/data/`
- 数据库: `/opt/chat/data/chat.db`
- 服务名: `chat.service`
- nginx 配置: `/etc/nginx/sites-available/chat`

**环境变量：**
- `PORT=3333`
- `DATA_DIR=/opt/chat/data`
- `DB_PATH=/opt/chat/data/chat.db`

**服务管理：**
- 查看状态: `sudo systemctl status chat`
- 重启服务: `sudo systemctl restart chat`
- 查看日志: `sudo journalctl -u chat -f`

**特别说明：**
- 已删除旧的 JSON 数据存储（server/data/messages.json）
- 不进行数据迁移（旧数据不考虑）
- 服务以 `chat` 用户运行（权限分离）
- 前端自动推断 Socket 地址（支持 /chat 子路径）
