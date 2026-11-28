#!/usr/bin/env bash
set -Eeuo pipefail
trap 'printf "部署失败：第 %s 行，命令：%s\n" "$LINENO" "$BASH_COMMAND" >&2' ERR

# 在项目目录执行 ./deploy.sh；可设置 PORT=23456。
# 外层反代负责 HTTPS，本服务只提供 HTTP。
if (( EUID != 0 )); then
  echo '请使用 root 执行，或使用 sudo ./deploy.sh。' >&2
  exit 1
fi

PORT="${PORT-18443}"
HOST=127.0.0.1
if [[ ! "$PORT" =~ ^[0-9]{4,5}$ ]] || (( 10#$PORT < 1024 || 10#$PORT > 65535 )); then
  echo 'PORT 必须是 1024 到 65535 之间的高位端口。' >&2
  exit 1
fi
PORT=$((10#$PORT))
if command -v systemctl >/dev/null && [[ -d /run/systemd/system ]]; then
  SERVICE_MANAGER=systemd
  SERVICE_FILE=/etc/systemd/system/ai-magazine.service
elif [[ -f /etc/alpine-release && -d /run/openrc ]] && command -v rc-service >/dev/null && command -v supervise-daemon >/dev/null; then
  SERVICE_MANAGER=openrc
  SERVICE_FILE=/etc/init.d/ai-magazine
else
  echo '需要运行 systemd 的 Linux 主机，或运行 OpenRC 的 Alpine 主机。' >&2
  exit 1
fi

SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
FILES=(
  preview.mjs index.html app.js styles.css favicon.svg content/articles.json
  assets/covers/agent-permissions.svg
  assets/covers/ai-moodboard.svg
  assets/covers/human-ai-editing.svg
  assets/covers/knowledge-base-boundaries.svg
  assets/covers/multimodal-context.svg
  assets/covers/prompt-as-brief.svg
  assets/covers/rag-retrieval-first.svg
  assets/covers/small-models-on-device.svg
)
for file in "${FILES[@]}"; do
  if [[ ! -f "$SOURCE_DIR/$file" ]]; then
    printf '缺少项目文件：%s\n' "$SOURCE_DIR/$file" >&2
    exit 1
  fi
done

if [[ "$SERVICE_MANAGER" == openrc ]]; then
  # coreutils 提供安装发布文件所需的 install 等工具。
  apk add --no-cache coreutils
fi
if ! command -v node >/dev/null; then
  if command -v apk >/dev/null; then
    apk add --no-cache nodejs
  elif command -v apt-get >/dev/null; then
    echo '安装 Node.js（使用系统 apt 软件源）……'
    apt-get update
    apt-get install -y --no-install-recommends nodejs
  else
    echo '未安装 Node.js；请先安装 Node.js（18 或更高版本），再运行脚本。' >&2
    exit 1
  fi
fi
NODE_BIN="$(readlink -f -- "$(command -v node)")"
NODE_VERSION="$("$NODE_BIN" --version)"
NODE_MAJOR="${NODE_VERSION#v}"
NODE_MAJOR="${NODE_MAJOR%%.*}"
if (( NODE_MAJOR < 18 )); then
  printf '当前 Node.js 为 %s，需要 18 或更高版本。\n' "$NODE_VERSION" >&2
  exit 1
fi
case "$NODE_BIN" in
  /usr/*|/opt/*) ;;
  *) echo 'Node.js 需安装在 /usr 或 /opt 下，服务以非 root 用户运行。' >&2; exit 1 ;;
esac

if [[ -e "$SERVICE_FILE" ]] && ! grep -qx '# Managed by ai-magazine/deploy.sh' "$SERVICE_FILE"; then
  echo '同名服务已存在且不属于本脚本，请先检查服务名冲突。' >&2
  exit 1
fi

# 每次部署保留独立目录，避免覆盖正在运行的版本；旧版本不自动删除。
install -d -m 0755 /opt/ai-magazine/releases
RELEASE="$(mktemp -d /opt/ai-magazine/releases/release.XXXXXXXX)"
chmod 0755 "$RELEASE"
install -d -m 0755 "$RELEASE/content" "$RELEASE/assets/covers"
for file in "${FILES[@]}"; do
  install -m 0644 -- "$SOURCE_DIR/$file" "$RELEASE/$file"
done

if [[ "$SERVICE_MANAGER" == systemd ]]; then
  cat > "$SERVICE_FILE" <<EOF
# Managed by ai-magazine/deploy.sh
[Unit]
Description=Intelligence Journal static HTTP server
After=network.target
StartLimitIntervalSec=0

[Service]
Type=exec
DynamicUser=yes
WorkingDirectory=$RELEASE
ExecStart="$NODE_BIN" "$RELEASE/preview.mjs"
Environment="HOST=$HOST" "PORT=$PORT" "NODE_ENV=production"
Restart=always
RestartSec=5s
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
StandardOutput=journal
StandardError=journal
SyslogIdentifier=ai-magazine

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable ai-magazine.service
  if ! systemctl restart ai-magazine.service; then
    journalctl -u ai-magazine.service -n 40 --no-pager >&2
    exit 1
  fi
  sleep 1
  if ! systemctl is-active --quiet ai-magazine.service; then
    echo '服务未保持运行，以下为原始日志：' >&2
    journalctl -u ai-magazine.service -n 40 --no-pager >&2
    exit 1
  fi
else
  # Alpine 自带的 nobody 用户仅用于读取公开站点文件。
  touch /var/log/ai-magazine.log
  # supervise-daemon 在切换运行用户后打开日志，需允许该用户写入。
  chown nobody /var/log/ai-magazine.log
  chmod 0640 /var/log/ai-magazine.log
  cat > "$SERVICE_FILE" <<EOF
#!/sbin/openrc-run
# Managed by ai-magazine/deploy.sh
description="Intelligence Journal static HTTP server"
supervisor="supervise-daemon"
command="$NODE_BIN"
command_args="$RELEASE/preview.mjs"
command_user="nobody"
directory="$RELEASE"
pidfile="/run/ai-magazine.pid"
respawn_delay=5
respawn_max=0
output_log="/var/log/ai-magazine.log"
error_log="/var/log/ai-magazine.log"
export HOST=127.0.0.1
export PORT=$PORT
export NODE_ENV=production

depend() {
  need net
}
EOF
  chmod 0755 "$SERVICE_FILE"
  rc-update add ai-magazine default
  # restart 同时用于首次启动和更新后的重启。
  if ! rc-service ai-magazine restart; then
    tail -n 40 /var/log/ai-magazine.log >&2
    exit 1
  fi
  sleep 1
  if ! rc-service ai-magazine status; then
    tail -n 40 /var/log/ai-magazine.log >&2
    exit 1
  fi
fi

printf '\n服务已启动。监听地址：%s:%s（HTTP）\n' "$HOST" "$PORT"
printf '发布目录：%s\n' "$RELEASE"
if [[ "$SERVICE_MANAGER" == systemd ]]; then
  echo '查看状态：systemctl status ai-magazine --no-pager'
  echo '查看日志：journalctl -u ai-magazine -f'
  echo '重启服务：systemctl restart ai-magazine'
  echo '停止服务：systemctl stop ai-magazine'
  echo '停用自启：systemctl disable --now ai-magazine'
else
  echo '查看状态：rc-service ai-magazine status'
  echo '查看日志：tail -f /var/log/ai-magazine.log'
  echo '重启服务：rc-service ai-magazine restart'
  echo '停止服务：rc-service ai-magazine stop'
  echo '停用自启：rc-update del ai-magazine default'
fi
echo '持续运行情况请查看上述服务状态和日志。'
