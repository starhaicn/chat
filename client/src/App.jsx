import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import './App.css';

// 动态 Socket URL 配置：
// 1. 优先使用环境变量 VITE_SOCKET_URL（构建时注入）
// 2. 自动推断当前域名（适合前后端同域部署，如通过 Nginx 反向代理）
// 3. 如果路径是 /chat，则使用同一域名的 3333 端口（uhttpd 部署场景）
const getSocketUrl = () => {
  // 构建时环境变量
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }

  // 运行时推断：使用当前页面的 origin
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  let host = window.location.host; // 包含 host:port

  // 如果有路径前缀（如 /chat），则端口可能不是后端端口
  // 检测路径是否以 /chat 开头
  if (window.location.pathname.startsWith('/chat')) {
    // 对于 uhttpd 部署，当前 host 是 80 端口，需要改为 3333
    // 提取 hostname（去掉可能存在的端口）
    const hostname = window.location.hostname || window.location.host.split(':')[0];
    host = `${hostname}:3333`;
  }

  return `${protocol}//${host}`;
};

const SOCKET_URL = getSocketUrl();

// 应用版本号
const APP_VERSION = 'v0.3.1';

// 格式化时间显示
// - 当天的消息：只显示时间（HH:MM）
// - 昨天及之前的：显示 月/日 HH:MM
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );

  if (isToday) {
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } else {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const time = date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    return `${month}/${day} ${time}`;
  }
}

// 常用emoji列表（40个）
const EMOJI_LIST = [
  '😀','😁','😂','🤣','😃','😄','😅','😆','😉','😊',
  '😋','😎','😍','😘','🥰','🙂','🤗','🤩','😜','😝',
  '🤑','🤓','😏','😒','😔','😟','😕','🙁','😣','😖',
  '😫','😩','🥺','😢','😭','😤','😠','😡','🤬','💀'
];

function App() {
  const [socket, setSocket] = useState(null);
  const [username, setUsername] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [shouldAutoJoin, setShouldAutoJoin] = useState(false); // 标记是否需要自动 join
  const [showEmojiPicker, setShowEmojiPicker] = useState(false); // emoji 面板显示状态
  const messagesEndRef = useRef(null);

  // 组件加载时检查是否有保存的登录状态（自动恢复登录）
  useEffect(() => {
    const savedUsername = localStorage.getItem('chat_username');
    if (savedUsername) {
      console.log('检测到已保存的登录状态:', savedUsername);
      setUsername(savedUsername);
      setIsJoined(true); // 直接设置为已登录状态（刷新后直接进入聊天页）
      setShouldAutoJoin(true); // 标记 socket 连接后自动 join
    }
  }, []);

  // 连接Socket
  useEffect(() => {
    const newSocket = io(SOCKET_URL);
    setSocket(newSocket);

    return () => newSocket.close();
  }, []);

  // 处理自动登录（刷新后）或手动登录后 socket 连接的情况
  useEffect(() => {
    if (!socket || !username.trim() || !isJoined) return;

    const joinChat = () => {
      console.log('加入聊天:', username.trim());
      socket.emit('join', username.trim());
    };

    // 如果 socket 已连接，直接 join
    if (socket.connected) {
      joinChat();
    } else {
      // 主动连接（退出后重新登录需要）
      socket.connect();
      // 等待连接成功后 join
      const handleConnect = () => {
        joinChat();
      };
      socket.on('connect', handleConnect);
      return () => {
        socket.off('connect', handleConnect);
      };
    }
  }, [socket, username, isJoined, shouldAutoJoin]);

  // Socket事件监听
  useEffect(() => {
    if (!socket) return;

    socket.on('user-joined', (data) => {
      setUsers(data.users);
      setOnlineCount(data.onlineCount);
    });

    socket.on('message', (message) => {
      setMessages(prev => [...prev, message]);
    });

    socket.on('load-history', (history) => {
      setMessages(history);
    });

    socket.on('user-left', (data) => {
      setUsers(prev => prev.filter(u => u.id !== data.user.id));
      setOnlineCount(data.onlineCount);
    });

    return () => {
      socket.off('user-joined');
      socket.off('message');
      socket.off('load-history');
      socket.off('user-left');
    };
  }, [socket]);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 点击外部关闭 emoji 面板
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showEmojiPicker && !event.target.closest('.emoji-picker-container')) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showEmojiPicker]);

  const handleJoin = () => {
    if (username.trim()) {
      const name = username.trim();
      localStorage.setItem('chat_username', name);
      setUsername(name);
      setIsJoined(true);
      // join 事件由 useEffect 统一处理（如果 socket 已连接立即执行，否则等待 connect）
    }
  };

  // 退出登录
  const handleLogout = () => {
    console.log('退出登录');
    // 清除 localStorage
    localStorage.removeItem('chat_username');
    // 断开 socket 连接（不销毁对象，保留以便重用）
    if (socket) {
      socket.disconnect();
    }
    // 重置状态
    setUsername('');
    setIsJoined(false);
    setShouldAutoJoin(false);
    setMessages([]);
    setUsers([]);
    setOnlineCount(0);
    setMessageInput('');
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (messageInput.trim() && socket) {
      socket.emit('send-message', { content: messageInput.trim() });
      setMessageInput('');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  // 插入 emoji 到输入框
  const handleEmojiClick = (emoji) => {
    setMessageInput(prev => prev + emoji);
    setShowEmojiPicker(false);
    // 让输入框重新获得焦点
    document.querySelector('.message-form input')?.focus();
  };

  // 登录界面
  if (!isJoined) {
    return (
      <div className="login-container">
        <div className="login-box">
          <h1>1306通信系统</h1>
          <p className="version">版本 {APP_VERSION}</p>
          <input
            type="text"
            placeholder="输入你的昵称..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleJoin()}
            maxLength={20}
          />
          <button onClick={handleJoin} disabled={!username.trim()}>
            进入聊天
          </button>
        </div>
      </div>
    );
  }

  // 聊天界面
  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>1306通信系统</h2>
        <span className="version-badge">{APP_VERSION}</span>
        <button className="logout-button" onClick={handleLogout}>
          退出
        </button>
      </div>

      <div className="chat-main">
        <div className="messages-panel">
          <div className="messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`message ${msg.userId === socket.id ? 'own' : ''}`}
              >
                <div className="message-avatar">
                  <img
                    src={msg.avatar || `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(msg.username)}`}
                    alt={msg.username}
                  />
                </div>
                <div className="message-bubble">
                  <div className="message-header">
                    <span className="username">{msg.username}</span>
                    <span className="time">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                  <div className="message-content">{msg.content}</div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form className="message-form" onSubmit={handleSendMessage}>
            <input
              type="text"
              placeholder="输入消息..."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyPress={handleKeyPress}
              maxLength={500}
            />
            <div className="emoji-picker-container">
              <button
                type="button"
                className="emoji-button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                title="选择表情"
              >
                😊
              </button>
              {showEmojiPicker && (
                <div className="emoji-picker">
                  {EMOJI_LIST.map((emoji, index) => (
                    <button
                      key={index}
                      type="button"
                      className="emoji-item"
                      onClick={() => handleEmojiClick(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" disabled={!messageInput.trim()}>
              发送
            </button>
          </form>
        </div>

        <div className="users-panel">
          <h3>在线用户 ({users.length})</h3>
          <ul>
            {users.map((user) => (
              <li key={user.id} className={user.id === socket.id ? 'self' : ''}>
                <img
                  className="user-avatar"
                  src={user.avatar || `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(user.username)}`}
                  alt={user.username}
                />
                <span>{user.username}</span>
                {user.id === socket.id && ' (我)'}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default App;
