#!/usr/bin/env bash
set -Eeuo pipefail
trap 'printf "拉取搭建失败：第 %s 行，命令：%s\n" "$LINENO" "$BASH_COMMAND" >&2' ERR

if (( EUID != 0 )); then
  echo '请使用 root 执行，或使用 sudo bash install.sh。' >&2
  exit 1
fi

for dependency in curl tar; do
  if ! command -v "$dependency" >/dev/null; then
    printf '缺少命令 %s，请先安装 curl、ca-certificates 和 tar。\n' "$dependency" >&2
    exit 1
  fi
done

DOWNLOAD_DIR="$(mktemp -d)"
trap 'rm -rf -- "$DOWNLOAD_DIR"' EXIT

echo '正在拉取 jingniao/ai-magazine 的 main 分支……'
curl --fail --show-error --location \
  https://codeload.github.com/jingniao/ai-magazine/tar.gz/refs/heads/main \
  --output "$DOWNLOAD_DIR/source.tar.gz"
tar -xzf "$DOWNLOAD_DIR/source.tar.gz" -C "$DOWNLOAD_DIR"

# deploy.sh 会将运行所需文件复制到 /opt，临时源码随后可以删除。
# PORT 环境变量由 deploy.sh 读取；监听地址固定为 127.0.0.1。
bash "$DOWNLOAD_DIR/ai-magazine-main/deploy.sh"
