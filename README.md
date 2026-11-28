# ai-magazine

## 安装

支持使用 systemd 的 Linux，以及使用 OpenRC 的 Alpine Linux。以下命令以 **root** 执行，需要 Bash、curl、CA 证书和 tar。

Debian / Ubuntu 缺少下载工具时，先安装：

```bash
apt-get update && apt-get install -y curl ca-certificates tar
```

Alpine Linux 先安装：

```sh
apk add --no-cache bash curl ca-certificates tar
```

Alpine 需要已运行 OpenRC 的完整服务器环境。

一键拉取并搭建：

```bash
curl -fsSL https://raw.githubusercontent.com/jingniao/ai-magazine/main/install.sh -o install-ai-magazine.sh && bash install-ai-magazine.sh
```

脚本会下载 GitHub `main` 分支，安装服务并启用开机自启、进程退出后自动重启。Alpine 使用 OpenRC 的 `supervise-daemon` 保活，其他支持环境使用 systemd。缺少 Node.js 时通过 apk 或 apt 安装；其他包管理器需要预先安装 Node.js 18 或更高版本，可执行文件需位于 `/usr` 或 `/opt` 下。Alpine 会额外安装 coreutils。

默认只监听 **`127.0.0.1:18443`**，同机反代的上游填写 `http://127.0.0.1:18443`。

自定义端口，在下载安装脚本后执行：

```bash
PORT=23456 bash install-ai-magazine.sh
```

端口范围为 1024–65535，监听地址固定为本机。已有项目源码时，也可以在项目目录执行 `./deploy.sh` 安装。

## 终端管理菜单

以 **root** 下载并打开菜单：

```bash
curl -fsSL https://raw.githubusercontent.com/jingniao/ai-magazine/main/manage.sh -o manage.sh && bash manage.sh
```

以后在脚本所在目录执行：

```bash
bash manage.sh
```

非 root 用户使用 `sudo bash manage.sh`。从 Git 克隆项目后，也可以执行 `./manage.sh`。菜单需要交互终端，请下载后运行。

```text
智识志 · 服务器管理
  1. 安装
  2. 更新
  3. 启动
  4. 停止
  5. 重启
  6. 查看日志
  7. 卸载
  0. 退出
```

- **安装**：询问端口，回车使用 18443。
- **更新**：拉取最新版，保留现有端口，重新部署并启动服务，会有短暂中断。
- **启动 / 停止 / 重启**：管理网站服务。停止后保持停止，开机自启设置仍保留。
- **查看日志**：显示最近 100 行后返回菜单。Alpine 日志位于 `/var/log/ai-magazine.log`，systemd 环境使用 journal。
- **卸载**：输入 `UNINSTALL` 确认后，停止服务、取消自启，删除服务文件和 `/opt/ai-magazine` 下所有发布版本。保留 Node.js、源码目录、菜单脚本和日志。

操作失败时会显示原始错误并退出，修正问题后重新运行菜单。
