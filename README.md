# 实时聊天系统 (Real-time Chat)

一个基于 WebSocket 的实时通讯项目，支持多人文字聊天。

## 技术栈

- **前端**: React 18 + Vite
- **后端**: Node.js + Express + Socket.IO
- **实时通信**: Socket.IO

## 项目结构

```
.
├── server/          # 后端服务器
│   ├── server.js   # 服务器入口
│   └── package.json
└── client/          # 前端应用
    ├── src/
    │   ├── App.jsx   # 主组件
    │   ├── App.css   # 样式
    │   ├── main.jsx  # 入口文件
    │   └── index.css # 全局样式
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## 快速开始

### 1. 安装依赖

```bash
# 安装服务器依赖
cd server
npm install

# 安装客户端依赖
cd ../client
npm install
```

### 2. 启动应用

**启动服务器（后端）：**
```bash
cd server
npm start
# 服务器运行在 http://localhost:3333
```

**启动前端开发服务器：**
```bash
cd client
npm run dev
# 前端运行在 http://localhost:5173
```

### 3. 使用

1. 打开浏览器访问 http://localhost:5173
2. 输入昵称加入聊天室
3. 开始聊天！

**打开多个浏览器标签页**可以模拟多个用户，实时看到消息同步。

## 功能特点

- ✅ 实时消息推送
- ✅ 多用户在线
- ✅ 聊天历史记录
- ✅ 用户加入/离开提示
- ✅ 响应式设计
- ✅ 区分自己和他人的消息

## 后续扩展方向

- 语音消息
- 视频通话
- 私聊功能
- 消息持久化（数据库存储）
- 用户认证
- 表情支持
- 文件传输

## Linux 部署（Debian/Raspberry Pi OS）

本项目可部署在 Debian GNU/Linux 或 Raspberry Pi OS (aarch64) 上。

### 前提条件

- Node.js 16+ 已安装
- npm 已安装
- nginx 已安装（用于提供静态文件）
- 构建工具（编译 SQLite 模块）：
  ```bash
  sudo apt update
  sudo apt install -y build-essential python3
  ```

**注意**：better-sqlite3 模块需要编译，如果树莓派上缺少编译工具，npm install 会失败。

### 部署步骤

1. **安装服务器依赖**：
```bash
cd server
npm install --production
```

2. **构建前端**（在开发机或目标机器）：
```bash
cd client
npm run build
```

3. **传输文件到目标机器**：
```bash
# 拷贝整个项目目录
scp -r server/ user@raspberrypi:/opt/chat/
scp -r client/dist/ user@raspberrypi:/opt/chat/client/
```

4. **配置 nginx**：
```bash
# 复制配置到 nginx 配置目录
sudo cp deploy/nginx.conf /etc/nginx/sites-available/chat

# 启用配置
sudo ln -sf /etc/nginx/sites-available/chat /etc/nginx/sites-enabled/

# 测试配置
sudo nginx -t

# 重启 nginx
sudo systemctl restart nginx
```

5. **安装并配置系统服务**：
```bash
# 复制服务文件
sudo cp deploy/chat.service /etc/systemd/system/

# 重新加载 systemd
sudo systemctl daemon-reload

# 启用并启动服务
sudo systemctl enable chat
sudo systemctl start chat
```

6. **访问**：
打开浏览器访问 `http://raspberrypi-ip:8080/chat/`

### 服务管理

```bash
# 查看状态
sudo systemctl status chat

# 查看日志
sudo journalctl -u chat -f

# 重启服务
sudo systemctl restart chat

# 停止服务
sudo systemctl stop chat
```

### 环境变量

服务器支持以下环境变量：

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `PORT` | 监听端口 | 3333 |
| `DATA_DIR` | 数据存储目录 | `/opt/chat/data` |
| `DB_PATH` | SQLite 数据库路径（将来支持） | `$DATA_DIR/chat.db` |

可以在 `/etc/systemd/system/chat.service` 文件中配置。

前端支持：
- `VITE_SOCKET_URL` - 构建时指定后端地址（可选）

---

