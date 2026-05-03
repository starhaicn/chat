---
name: User Work Preferences for Chat Project
description: Work preferences and coding standards for this project
type: user
---

**工作方式偏好：**

1. **版本号管理**
   - ✅ 每次修改代码后，必须增加版本号（v0.0.x → v0.0.x+1）
   - ✅ 版本号显示位置：客户端 App.jsx 中的 `APP_VERSION` 常量
   - ✅ 版本号会在登录页面和聊天页面显示
   - ✅ 浏览器标题不含版本号（仅显示"实时聊天"）

2. **部署流程**
   - 在 Windows 上开发，代码改完后在 Windows 构建
   - 将 `server/` 和 `client/dist/` 手动拷贝到树莓派
   - 在树莓派使用 systemd 服务管理（不使用 rc.local）
   - 服务需要支持开机自启
   - 树莓派环境: Debian GNU/Linux 12 (bookworm) aarch64

3. **测试反馈流程**
   - 每次修改后给出清晰的测试步骤
   - 等待用户测试并反馈结果后再继续下一步
   - 不要一次性给太多步骤

4. **平台限制**
   - 不在 Windows 上运行
   - 不在 OpenWrt 上运行
   - 仅支持 Debian/Raspberry Pi OS

5. **数据存储**
   - 使用 SQLite（better-sqlite3）
   - 旧 JSON 数据直接删除，不考虑迁移

6. **系统服务**
   - 使用 systemd 管理服务
   - 服务以 `chat` 用户运行（非 root）
   - 需要配置适当的目录权限

**已建立信任的模式：**
- 构建命令：`cd client && npm run build`
- 服务重启：`sudo systemctl restart chat`
- 日志查看：`sudo journalctl -u chat -f`
- 部署后需要用户亲自测试，然后根据反馈继续

**沟通风格：**
- 简洁直接，提供明确的执行步骤
- 每次修改说明版本号变化
- 提供测试验证清单
