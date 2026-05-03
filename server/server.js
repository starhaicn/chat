const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// 存储用户和消息
const users = new Map(); // socketId -> user info
const messages = []; // 聊天历史（内存缓存）

// 数据持久化配置（支持环境变量覆盖）
const DATA_DIR = process.env.DATA_DIR || path.join('/opt/chat', 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'chat.db');
const PORT = process.env.PORT || 3333;

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log(`创建数据目录: ${DATA_DIR}`);
}

// 初始化 SQLite 数据库
let db;
try {
  db = new Database(DB_PATH);

  // 启用 WAL 模式，提高并发性能
  db.pragma('journal_mode = WAL');

  // 创建消息表
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      avatar TEXT,
      content TEXT NOT NULL,
      timestamp TEXT NOT NULL
    )
  `);

  // 为时间戳创建索引，加快查询速度
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_timestamp ON messages(timestamp)
  `);

  console.log(`SQLite 数据库初始化完成: ${DB_PATH}`);
} catch (error) {
  console.error('数据库初始化失败:', error.message);
  process.exit(1);
}

// 从数据库加载历史消息
function loadMessagesFromDatabase() {
  try {
    const stmt = db.prepare('SELECT * FROM messages ORDER BY timestamp ASC');
    const rows = stmt.all();
    // 将数据库字段映射为前端字段（user_id -> userId）
    const loaded = rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      username: row.username,
      avatar: row.avatar,
      content: row.content,
      timestamp: row.timestamp
    }));
    messages.push(...loaded);
    console.log(`从数据库加载了 ${loaded.length} 条历史消息`);
  } catch (error) {
    console.error('加载消息失败:', error.message);
  }
}

// 保存消息到数据库
function saveMessageToDatabase(message) {
  try {
    const stmt = db.prepare(`
      INSERT INTO messages (id, user_id, username, avatar, content, timestamp)
      VALUES (@id, @userId, @username, @avatar, @content, @timestamp)
    `);
    stmt.run(message);
  } catch (error) {
    console.error('保存消息到数据库失败:', error.message);
  }
}

// 启动时加载历史消息
loadMessagesFromDatabase();

io.on('connection', (socket) => {
  console.log('用户连接:', socket.id);

  // 用户加入
  socket.on('join', (username) => {
    // 根据用户名生成随机头像 (使用 DiceBear API)
    const avatarUrl = `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(username)}&backgroundColor=b6e3f4`;

    const user = {
      id: socket.id,
      username,
      avatar: avatarUrl
    };
    users.set(socket.id, user);
    console.log(`${username} 加入了聊天`);

    // 通知所有用户有新用户加入
    io.emit('user-joined', {
      user,
      users: Array.from(users.values()),
      onlineCount: users.size
    });

    // 发送历史消息给新用户
    socket.emit('load-history', messages);
  });

  // 接收消息
  socket.on('send-message', (data) => {
    const user = users.get(socket.id);
    if (!user) return;

    const message = {
      id: Date.now(),
      userId: socket.id,
      username: user.username,
      avatar: user.avatar,
      content: data.content,
      timestamp: new Date().toISOString()
    };

    messages.push(message);

    // 持久化保存到数据库
    saveMessageToDatabase(message);

    // 广播给所有用户
    io.emit('message', message);
  });

  // 用户断开连接
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      console.log(`${user.username} 离开了聊天`);
      users.delete(socket.id);

      io.emit('user-left', {
        user: { id: socket.id, username: user.username },
        onlineCount: users.size
      });
    }
  });
});

server.listen(PORT, () => {
  console.log(`服务器运行在 http://0.0.0.0:${PORT}`);
  console.log(`数据存储路径: ${DATA_DIR}`);
});
