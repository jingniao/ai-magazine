#!/usr/bin/env bash
set -Eeuo pipefail
trap 'printf "操作失败：第 %s 行，命令：%s\n" "$LINENO" "$BASH_COMMAND" >&2' ERR

INSTALL_DIR=/opt/ai-magazine

if (( EUID != 0 )); then
  echo '请使用 root 执行，或使用 sudo bash manage.sh。' >&2
  exit 1
fi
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
if [[ ! -t 0 ]]; then
  echo '请下载脚本后在交互终端运行，不要通过管道执行。' >&2
  exit 1
fi

require_service() {
  if [[ ! -f "$SERVICE_FILE" ]]; then
    echo '尚未安装，请先选择安装。' >&2
    exit 1
  fi
  if ! grep -qx '# Managed by ai-magazine/deploy.sh' "$SERVICE_FILE"; then
    echo '同名服务不属于本项目，已停止操作。' >&2
    exit 1
  fi
}

service_action() {
  if [[ "$SERVICE_MANAGER" == systemd ]]; then
    systemctl "$1" ai-magazine.service
  else
    rc-service ai-magazine "$1"
  fi
}

deploy_latest() (
  # 子 shell 只清理本次下载的安装入口，不影响菜单或已有源码。
  local port="$1"
  if ! command -v curl >/dev/null; then
    echo '缺少 curl，请先安装 curl 和 ca-certificates。' >&2
    exit 1
  fi
  local installer
  installer="$(mktemp)"
  trap 'rm -f -- "$installer"' EXIT
  curl --fail --show-error --location \
    https://raw.githubusercontent.com/jingniao/ai-magazine/main/install.sh \
    --output "$installer"
  PORT="$port" bash "$installer"
)

install_service() {
  if [[ -e "$SERVICE_FILE" ]]; then
    echo '服务文件已存在；本项目已安装时请选择更新。' >&2
    exit 1
  fi
  local port
  read -r -p '监听端口 [18443]：' port
  deploy_latest "${port:-18443}"
}

update_service() {
  require_service
  local service_environment port
  if [[ "$SERVICE_MANAGER" == systemd ]]; then
    service_environment="$(systemctl show ai-magazine.service --property=Environment --value)"
    if [[ ! "$service_environment" =~ (^|[[:space:]])PORT=([0-9]+)($|[[:space:]]) ]]; then
      echo '无法从现有服务读取 PORT，请检查 systemctl cat ai-magazine。' >&2
      exit 1
    fi
    port="${BASH_REMATCH[2]}"
  else
    service_environment="$(grep -E '^export PORT=[0-9]+$' "$SERVICE_FILE")"
    port="${service_environment#export PORT=}"
  fi
  printf '将保留端口 %s，拉取最新版并重新部署。\n' "$port"
  deploy_latest "$port"
}

uninstall_service() {
  require_service
  # 数据保护：递归删除前确认固定安装目录没有被链接到其他位置。
  if [[ -e "$INSTALL_DIR" || -L "$INSTALL_DIR" ]]; then
    if [[ "$(readlink -f -- "$INSTALL_DIR")" != "$INSTALL_DIR" ]]; then
      echo '安装目录指向其他位置，已停止卸载，请先检查 /opt/ai-magazine。' >&2
      exit 1
    fi
  fi
  printf '将停止服务、取消自启，并删除：\n  %s\n  %s（含所有旧发布版本）\n' \
    "$SERVICE_FILE" "$INSTALL_DIR"
  local confirmation
  read -r -p '确认卸载请输入 UNINSTALL，其他输入取消：' confirmation
  if [[ "$confirmation" != UNINSTALL ]]; then
    echo '已取消卸载。'
    return
  fi
  if [[ "$SERVICE_MANAGER" == systemd ]]; then
    systemctl disable --now ai-magazine.service
  else
    rc-update del ai-magazine default
    rc-service ai-magazine stop
  fi
  rm -- "$SERVICE_FILE"
  if [[ "$SERVICE_MANAGER" == systemd ]]; then
    systemctl daemon-reload
  fi
  rm -rf -- "$INSTALL_DIR"
  echo '已卸载服务并删除发布目录。'
}

while true; do
  printf '\n智识志 · 服务器管理\n'
  printf '  1. 安装\n  2. 更新\n  3. 启动\n  4. 停止\n  5. 重启\n  6. 查看日志\n  7. 卸载\n  0. 退出\n'
  if ! read -r -p '请选择：' choice; then
    exit 0
  fi
  case "$choice" in
    1) install_service ;;
    2) update_service ;;
    3)
      require_service
      service_action start
      if [[ "$SERVICE_MANAGER" == systemd ]]; then
        service_action is-active
      else
        service_action status
      fi
      ;;
    4)
      require_service
      service_action stop
      echo '已停止服务，开机自启设置保留。'
      ;;
    5)
      require_service
      service_action restart
      if [[ "$SERVICE_MANAGER" == systemd ]]; then
        service_action is-active
      else
        service_action status
      fi
      ;;
    6)
      require_service
      if [[ "$SERVICE_MANAGER" == systemd ]]; then
        journalctl -u ai-magazine.service -n 100 --no-pager
      else
        tail -n 100 /var/log/ai-magazine.log
      fi
      ;;
    7) uninstall_service ;;
    0) exit 0 ;;
    *) echo '请输入菜单中的数字。' ;;
  esac
done
