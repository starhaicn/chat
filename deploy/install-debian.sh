#!/bin/bash

# Chat 系统 Debian/Raspberry Pi OS 自动安装脚本
# 用法: sudo ./install-debian.sh [install-dir]
# 例如: sudo ./install-debian.sh /opt/chat

set -e  # 遇到错误停止执行

INSTALL_DIR=${1:-/opt/chat}
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否以 root 运行
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "请使用 root 权限运行此脚本"
        echo "用法: sudo ./install-debian.sh [install-dir]"
        exit 1
    fi
}

# 检测架构
detect_arch() {
    arch=$(uname -m)
    log_info "检测到系统架构: $arch"

    case "$arch" in
        aarch64|arm64)
            log_info "平台: Raspberry Pi OS / Debian (aarch64)"
            ;;
        x86_64)
            log_info "平台: Debian/Ubuntu (x86_64)"
            ;;
        *)
            log_warn "未识别的架构: $arch，安装将继续，但可能存在问题"
            ;;
    esac
}

# 检查 Node.js
check_nodejs() {
    log_info "检查 Node.js..."

    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$NODE_VERSION" -ge 16 ]; then
            log_info "Node.js 版本: $(node --version)"
            return 0
        else
            log_warn "Node.js 版本过低: $(node --version)，需要 16+"
            return 1
        fi
    else
        log_error "未找到 Node.js"
        return 1
    fi
}

# 检查 npm
check_npm() {
    if command -v npm &> /dev/null; then
        log_info "npm 版本: $(npm --version)"
        return 0
    else
        log_error "未找到 npm"
        return 1
    fi
}

# 检查构建工具（better-sqlite3 需要编译）
check_build_tools() {
    log_info "检查构建工具..."

    local missing_tools=()

    if ! command -v gcc &> /dev/null; then
        missing_tools+=("gcc")
    fi

    if ! command -v make &> /dev/null; then
        missing_tools+=("make")
    fi

    if ! command -v python3 &> /dev/null; then
        missing_tools+=("python3")
    fi

    if [ ${#missing_tools[@]} -gt 0 ]; then
        log_warn "缺少编译工具: ${missing_tools[*]}"
        log_warn "better-sqlite3 模块需要编译，请安装构建工具："
        log_warn "  sudo apt update"
        log_warn "  sudo apt install -y build-essential python3"
        return 1
    fi

    log_info "构建工具检查通过"
    return 0
}

# 创建 chat 用户
create_chat_user() {
    log_info "检查 chat 用户..."

    if id "chat" &>/dev/null; then
        log_info "chat 用户已存在，跳过创建"
    else
        log_info "创建 chat 用户和组..."
        groupadd -r chat
        useradd -r -g chat -d /opt/chat -s /usr/sbin/nologin chat || true
        log_info "chat 用户创建完成"
    fi
}

# 安装依赖
install_dependencies() {
    log_info "安装服务器依赖..."

    if [ ! -d "$INSTALL_DIR/server" ]; then
        log_error "未找到服务器目录: $INSTALL_DIR/server"
        log_info "请确保已将 server/ 目录复制到 $INSTALL_DIR"
        exit 1
    fi

    cd "$INSTALL_DIR/server"

    # 清理可能的旧依赖
    if [ -d "node_modules" ]; then
        log_info "清理现有 node_modules..."
        rm -rf node_modules
    fi

    log_info "执行 npm install --production..."
    if npm install --production; then
        log_info "服务器依赖安装完成"
    else
        log_error "npm install 失败"
        exit 1
    fi
}

# 创建数据目录
setup_data_dir() {
    log_info "设置数据目录..."

    mkdir -p "$INSTALL_DIR/data"
    chown -R chat:chat "$INSTALL_DIR/data" || true
    chmod 755 "$INSTALL_DIR/data"

    # 删除旧的 JSON 消息文件（如果存在，数据不考虑迁移）
    if [ -f "$INSTALL_DIR/data/messages.json" ]; then
        log_info "删除旧的 JSON 消息文件..."
        rm -f "$INSTALL_DIR/data/messages.json"
    fi

    log_info "数据目录: $INSTALL_DIR/data"
}

# 配置 systemd 服务
setup_systemd() {
    log_info "配置 systemd 服务..."

    local service_file="$PROJECT_ROOT/deploy/chat.service"
    local target_file="/etc/systemd/system/chat.service"

    if [ ! -f "$service_file" ]; then
        log_error "未找到服务文件: $service_file"
        exit 1
    fi

    # 替换安装目录（如果用户指定了非默认目录）
    if [ "$INSTALL_DIR" != "/opt/chat" ]; then
        log_info "自定义安装目录: $INSTALL_DIR"
        sed "s|/opt/chat|$INSTALL_DIR|g" "$service_file" > /tmp/chat.service
        cp /tmp/chat.service "$target_file"
    else
        cp "$service_file" "$target_file"
    fi

    chmod 644 "$target_file"

    log_info "重新加载 systemd..."
    systemctl daemon-reload

    log_info "启用服务自启动..."
    systemctl enable chat.service || true

    log_info "systemd 服务配置完成"
}

# 配置 nginx
setup_nginx() {
    log_info "配置 nginx..."

    if ! command -v nginx &> /dev/null; then
        log_warn "未找到 nginx，请先安装: apt install nginx"
        return 1
    fi

    local nginx_conf="$PROJECT_ROOT/deploy/nginx.conf"
    local target_conf="/etc/nginx/sites-available/chat"

    if [ ! -f "$nginx_conf" ]; then
        log_error "未找到 nginx 配置: $nginx_conf"
        exit 1
    fi

    # 替换安装目录（如果不是默认）
    if [ "$INSTALL_DIR" != "/opt/chat" ]; then
        log_info "自定义安装目录: $INSTALL_DIR"
        sed "s|/opt/chat|$INSTALL_DIR|g" "$nginx_conf" > /tmp/chat.nginx.conf
        cp /tmp/chat.nginx.conf "$target_conf"
    else
        cp "$nginx_conf" "$target_conf"
    fi

    # 启用站点
    if [ -L "/etc/nginx/sites-enabled/chat" ]; then
        log_info "nginx 站点已启用，跳过"
    else
        ln -sf /etc/nginx/sites-available/chat /etc/nginx/sites-enabled/
    fi

    # 测试配置
    log_info "测试 nginx 配置..."
    if nginx -t; then
        log_info "nginx 配置验证通过"
    else
        log_error "nginx 配置验证失败"
        return 1
    fi

    log_info "重启 nginx..."
    systemctl restart nginx

    log_info "nginx 配置完成"
}

# 设置目录权限
set_permissions() {
    log_info "设置目录权限..."

    chown -R chat:chat "$INSTALL_DIR" || true
    chmod -R 755 "$INSTALL_DIR"

    # 确保数据目录可写
    chmod 755 "$INSTALL_DIR/data"

    log_info "权限设置完成"
}

# 启动服务
start_services() {
    log_info "启动服务..."

    # 先启动后端服务
    log_info "启动 chat.service..."
    systemctl start chat.service

    sleep 2

    # 检查服务状态
    if systemctl is-active --quiet chat.service; then
        log_info "chat.service 运行正常"
    else
        log_error "chat.service 启动失败"
        systemctl status chat.service || true
        return 1
    fi

    # 重启 nginx（确保新配置生效）
    log_info "重启 nginx..."
    systemctl restart nginx

    sleep 1

    if systemctl is-active --quiet nginx; then
        log_info "nginx 运行正常"
    else
        log_error "nginx 启动失败"
        systemctl status nginx || true
        return 1
    fi

    log_info "所有服务启动完成"
}

# 显示安装摘要
show_summary() {
    local ip_addr=$(hostname -I | awk '{print $1}')

    echo ""
    echo "=========================================="
    echo "      Chat 系统安装完成！"
    echo "=========================================="
    echo ""
    echo "安装目录: $INSTALL_DIR"
    echo "数据目录: $INSTALL_DIR/data"
    echo "后端地址: http://localhost:3333"
    echo ""
    echo "访问地址:"
    echo "  本地: http://localhost:8080/chat/"
    echo "  局域网: http://$ip_addr:8080/chat/"
    echo ""
    echo "服务管理:"
    echo "  查看状态: sudo systemctl status chat"
    echo "  查看日志: sudo journalctl -u chat -f"
    echo "  重启服务: sudo systemctl restart chat"
    echo "  停止服务: sudo systemctl stop chat"
    echo ""
    echo "nginx 管理:"
    echo "  重启: sudo systemctl restart nginx"
    echo "  测试配置: sudo nginx -t"
    echo ""
    echo "注意事项:"
    echo "  - 如果修改了配置，运行: systemctl daemon-reload"
    echo "  - 日志位置: journalctl -u chat -f"
    echo "  - nginx 日志: /var/log/nginx/chat-*.log"
    echo ""
}

# 主流程
main() {
    echo "=========================================="
    echo "   Chat 系统安装脚本 (Debian/Raspberry Pi)"
    echo "=========================================="
    echo ""
    echo "安装目录: $INSTALL_DIR"
    echo "项目目录: $PROJECT_ROOT"
    echo ""

    check_root
    detect_arch

    # 检查文件是否存在
    if [ ! -d "$PROJECT_ROOT/server" ]; then
        log_error "未找到 server 目录: $PROJECT_ROOT/server"
        exit 1
    fi

    if [ ! -d "$PROJECT_ROOT/client/dist" ]; then
        log_error "未找到前端构建目录: $PROJECT_ROOT/client/dist"
        log_info "请先在开发机上运行: cd client && npm run build"
        exit 1
    fi

    # 复制文件到安装目录
    log_info "复制文件到 $INSTALL_DIR ..."

    # 创建目录
    mkdir -p "$INSTALL_DIR"

    # 复制 server（排除 data 目录，因为我们会创建新的）
    log_info "复制 server/ ..."
    rm -rf "$INSTALL_DIR/server"
    cp -r "$PROJECT_ROOT/server" "$INSTALL_DIR/"
    # 删除 server 自带的 data 目录（如果有）
    if [ -d "$INSTALL_DIR/server/data" ]; then
        log_info "删除 server/data 目录（使用新的数据目录）..."
        rm -rf "$INSTALL_DIR/server/data"
    fi

    # 复制 client/dist
    log_info "复制 client/dist ..."
    rm -rf "$INSTALL_DIR/client"
    cp -r "$PROJECT_ROOT/client/dist" "$INSTALL_DIR/client"

    # 复制 README（可选）
    if [ -f "$PROJECT_ROOT/README.md" ]; then
        cp "$PROJECT_ROOT/README.md" "$INSTALL_DIR/" || true
    fi

    log_info "文件复制完成"

    # 创建 chat 用户
    create_chat_user

    # 安装依赖
    if ! check_nodejs; then
        log_error "Node.js 检查失败，请安装 Node.js 16+"
        exit 1
    fi

    check_npm

    # 检查构建工具（better-sqlite3 可能需要编译）
    if ! check_build_tools; then
        log_warn "构建工具检查未通过，npm install 可能会失败或较慢"
    fi

    install_dependencies
    setup_data_dir
    set_permissions

    # 配置服务
    setup_systemd
    setup_nginx

    # 启动服务
    start_services

    # 显示摘要
    show_summary
}

# 运行主流程
main
