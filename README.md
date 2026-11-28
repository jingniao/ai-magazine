# 智识志 · INTELLIGENCE JOURNAL

独立中文 AI 观察与实践静态杂志站前端。

---

## 1. 概览与定位

- **名称**：智识志 / INTELLIGENCE JOURNAL
- **副标题**：关于人工智能的观察、方法与创作
- **视觉风格**：参考 Homeadore 杂志排版韵律，白底、黑色粗标题、顶端横向导航、主体大图文章流、右侧窄栏，克制留白，突出原创构图与排版节奏，摒弃通用 SaaS 卡片风格。
- **技术栈与架构特点**：
  - 本地纯净静态架构：纯静态原生前端（HTML5 / CSS3 / ES2022 Vanilla JavaScript）；
  - 零外部依赖：无 npm 依赖、无外部 CDN、无第三方跟踪、无外部字体依赖（采用系统原生排版字体栈）；
  - 辅助文字字号保证在 12px 及以上，兼顾排版紧凑与阅读可读性。

---

## 2. 目录与文件结构

```text
C:\Users\luanf\ai-magazine\
├── content\
│   ├── articles.json              # [只读，由 CodeBuddy 维护] 8篇原创文章及全站元数据 JSON
│   └── CONTENT-NOTES.md           # [只读，由 CodeBuddy 维护] 事实核对与编辑取舍笔记
├── assets\
│   └── covers\                    # [只读] 原创矢量封面配图 (8张，与各文章 slug 及 coverAlt 严格对应)
│       ├── small-models-on-device.svg       # 俯拍桌面、设备虚线隔离环、冷色调
│       ├── multimodal-context.svg           # 图表+截图+声波图汇向空白方框
│       ├── prompt-as-brief.svg              # 摊开方格纸四栏+精细铅笔
│       ├── knowledge-base-boundaries.svg    # 阴影未引卡片 vs 别回形针标签卡片连向正文
│       ├── ai-moodboard.svg                 # 软木板图卡分组与右下角定调留白区
│       ├── human-ai-editing.svg             # 双栏对照、左栏红线旁注 vs 右栏留白定稿
│       ├── rag-retrieval-first.svg          # 漏斗过滤、仅少数通过、下方散落噪声
│       └── agent-permissions.svg            # 一排开关、两个受透明罩盖住标有「请确认」
├── favicon.svg                    # 杂志网站图标
├── index.html                     # 语义化骨架与杂志排版
├── styles.css                     # 响应式杂志排版样式与系统字体栈
├── app.js                         # 原生前端状态管理、路由与安全 DOM 渲染
├── preview.mjs                    # Node.js 标准库静态服务 (默认绑定 127.0.0.1:4178)
├── deploy.sh                      # Linux 原生部署与 systemd 自动保活
├── install.sh                     # 从 GitHub 拉取最新版并调用 deploy.sh
├── manage.sh                      # 服务器交互管理菜单
└── README.md                      # 本说明文档
```

---

## 3. 本地预览服务 (preview.mjs)

`preview.mjs` 默认供本地开发与内容审查使用，无需安装第三方依赖，直接使用 Node.js 标准库运行；也可通过下文的 `deploy.sh` 交由 systemd 托管：

```powershell
# 在 C:\Users\luanf\ai-magazine 目录下执行
node preview.mjs
```

服务将监听：`http://127.0.0.1:4178/`

- **固定白名单路由映射**：显式限定只发布公开静态资源（`/` 与 `/index.html`、`app.js`、`styles.css`、`favicon.svg`、`content/articles.json`、以及 8 张 `assets/covers/<slug>.svg`），禁止泛化路径拼接与任意文件访问；
- **非公开文件与未知路径保护**：未在白名单中的路径（如 `preview.mjs` 源码、`content/CONTENT-NOTES.md`、`README.md` 等）一律返回 404 Not Found；无目录列表功能；
- **HTTP 方法限制**：仅支持 GET 与 HEAD 请求，其余方法返回 405 Method Not Allowed 并带有 `Allow: GET, HEAD` 响应头；
- **错误处理**：服务端读取异常只记录在控制台 `console.error`，HTTP 响应只返回通用状态码与说明，不向客户端泄露本机文件系统绝对路径；读取文件采用先确认后发送状态头机制，避免先发送 200 状态后吞掉异常；
- **安全响应头**：提供标准安全响应头（`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-cache`）。

---

## 4. 路由与交互规范

站点采用基于原生 URL 查询参数（Query Parameters）与 `history.pushState` / `popstate` 的轻量路由机制，直接刷新或直接输入链接均可精确还原，无需服务器端 SPA 路径重写：

1. **首页文章流**：
   - 默认访问：`http://127.0.0.1:4178/`
   - 展示精选头条 Showcase、最新文章流、分类统计、精选聚焦、创刊宣言与主题标签。
2. **分类筛选**：
   - 参数格式：`?category=models`（有效分类：`models`, `practice`, `creative`, `engineering`）；
   - 若参数指定未知分类（如 `?category=missing`），界面明确显示未找到该分类，不静默伪装成首页或回退为全部文章；
   - 导航使用标准导航链接/按钮语义及 `aria-current="page"` 状态，不声明无 tabpanel 的 tabs 角色。
3. **本地全文搜索与组合筛选**：
   - 参数格式：`?q=关键词` 或 `?category=models&q=关键词`；
   - 支持分类与搜索组合生效；搜索表单提供明确可点击的「搜索」提交按钮及「×」清除按钮；
   - 检索范围覆盖：文章标题、摘要、标签、正文小节标题、正文段落及核心结论；
   - 若筛选结果为空，展示真实空状态反馈，不残留旧筛选条。
4. **文章详情页与列表返回状态**：
   - 参数格式：`?article=<slug>`；
   - 若 slug 为空或不存在，明确显示未找到文章；
   - 从特定搜索/分类列表进入文章后，点击「← 返回文章列表」按钮可准确返回上一轮筛选状态（如原分类与搜索词）；直接打开文章链接时返回全部文章列表；浏览器后退/前进按钮行为一致。
5. **关于本刊页面**：
   - 参数格式：`?page=about`；
   - 若指定非 about 的其他 page 参数，明确显示未找到页面；
   - 展示创刊词、办刊定位与四项核心编辑准则。
6. **无障碍与交互细节**：
   - 内部链接导航仅拦截无修饰键的鼠标主键点击（Ctrl / Meta / Shift / Alt 点击及中键点击保持原生新标签页打开行为）；
   - 视图切换后将键盘焦点合理移动至主要内容区，避免焦点遗留在隐藏 DOM 节点；
   - 滚动行为遵守用户的 `prefers-reduced-motion` 偏好设置。

---

## 5. 安全设计与校验边界

1. **安全 DOM 构建**：
   - 所有文本、搜索词、文章小节、URL 参数和元数据全部使用 `textContent` 和 DOM 节点工厂函数创建，代码中无 `innerHTML`、`eval()` 或动态代码执行，降低脚本注入风险。
2. **内容边界严格校验**：
   - 在 `validateData()` 统一校验载入的数据结构：
     - `site` 包含完整的名称、英文名与说明段落；
     - `categories` 检验小写/数字/连字符格式及唯一性；
     - `articles` 校验 slug 格式及全局唯一性、分类存在性、`publishedAt` 日期格式（YYYY-MM-DD）、`readMinutes` 正整数、`featured` 布尔值、`cover` 精确匹配 `assets/covers/<slug>.svg`、`tags` 与 `takeaways` 纯文本数组、`sections` 的小节标题及 `paragraphs` 非空字符串数组；
   - 校验在数据加载边界一次性完成，不使用降级伪造数据或默认分类标签。
3. **参数内存查验**：
   - URL 中的 `article`、`category`、`page` 仅在内存 Map 中检索，绝不用于动态拼接网络请求或文件路径。
4. **内容安全策略 (CSP)**：
   - `index.html` 包含与实际静态资源严格相符的 Meta CSP：
     ```html
     <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self';">
     ```
   - 样式操作全部基于 CSS 类名（移除内联 style 赋值），消除 `unsafe-inline`；
   - 无 Data URI 图片依赖，移除 `data:`；
   - Meta 标签遵循标准不包含 `frame-ancestors`。

---

## 6. 后续静态部署说明

- **纯静态交付**：生产环境部署时只需将公开静态文件部署到标准 Web 服务器（如 Nginx、Caddy、Cloudflare Pages 等）：
  - 必需公开文件：`index.html`、`app.js`、`styles.css`、`favicon.svg`、`content/articles.json`、`assets/covers/*.svg`；
  - 开发/审查辅助文件（`preview.mjs`、`content/CONTENT-NOTES.md`、`README.md`）无需且不应发布至公开网络；
- **独立站点**：本项目为独立前台静态杂志，无需 Node.js 运行时或后台数据库支持，不与 QUI 平台管理端逻辑耦合；
- **HTTP 响应头建议**：生产部署时建议在 Web 服务器上补充配置 `X-Content-Type-Options: nosniff` 以及 `Content-Security-Policy: frame-ancestors 'self'`（或 `X-Frame-Options: SAMEORIGIN`）。

## 7. Linux 一键部署（宿主机运行，无容器）

**从 GitHub 直接拉取搭建：** 在实际服务器以 root 执行以下一行，无需预先下载整个项目，也不需要 Git：

```bash
curl -fsSL https://raw.githubusercontent.com/jingniao/ai-magazine/main/install.sh -o install-ai-magazine.sh && bash install-ai-magazine.sh
```

需要 Bash、curl、有效的系统 CA 证书、tar 和 systemd。Debian/Ubuntu 缺少下载工具时，先执行 `apt-get update && apt-get install -y curl ca-certificates tar`。Node.js 依赖由现有部署脚本处理。

脚本下载仓库 `main` 分支的源码到临时目录，再调用 `deploy.sh`。下载或解压失败会直接退出；成功或失败退出均清理本次临时目录。它不会修改已有源码目录，运行文件仍发布到 `/opt/ai-magazine/releases/`。需要更新时再次执行相同命令，服务会重新部署并短暂重启。默认仍只监听 `127.0.0.1:18443`。

若需指定端口，在首次下载后执行 `PORT=23456 bash install-ai-magazine.sh`；非 root 用户使用 `sudo env PORT=23456 bash install-ai-magazine.sh`。直接下载的文件由 Bash 执行，无需手动添加执行权限。通过 Git 克隆或下载源码包时，也可以执行 `./install.sh`。

**已有项目文件时：**

适用于使用 systemd 的 Linux。将部署包解压到实际服务器，以 root 在解压后的项目目录执行：

```bash
./deploy.sh
```

若通过 Windows 文件传输工具上传项目导致执行权限丢失，先执行一次 `chmod +x deploy.sh`；非 root 用户使用 `sudo ./deploy.sh`。

固定监听本机 `127.0.0.1:18443`，协议为 **HTTP**，不绑定公网或局域网接口。脚本安装名为 `ai-magazine.service` 的独立 systemd 服务，使用动态非 root 用户运行。服务器已有 Node.js 时直接使用；没有 Node.js 时使用系统 apt 源安装 `nodejs`，不支持 apt 的机器需预先安装 Node.js 18 或更高版本。Node.js 可执行文件需位于 `/usr` 或 `/opt` 下。

自定义高位端口：

```bash
PORT=23456 ./deploy.sh
# 非 root 用户传递参数：
sudo env PORT=23456 ./deploy.sh
```

端口范围为 1024–65535。部署脚本固定使用 `127.0.0.1`，不接受 HOST 环境变量覆盖。已有端口占用、文件缺失、依赖安装失败或服务启动失败均明确报错，不自动换端口。脚本不会修改防火墙。

**发布与更新：** 每次执行会将运行所需文件复制到 `/opt/ai-magazine/releases/release.*`，更新 `/etc/systemd/system/ai-magazine.service` 并重启服务。修改源码后再次运行相同命令即可更新，会产生短暂重启中断。旧发布目录保留，不自动删除。脚本和 README、编辑笔记不会复制到发布目录；`preview.mjs` 运行代码由原有 URL 白名单禁止对外访问。

**自动保活：** `Restart=always` 使进程退出后间隔 5 秒重启，不设重试次数上限；启用开机自启。管理员主动执行 `systemctl stop` 后保持停止。此机制不监测应用卡死或外网反代故障。启动时检查服务状态，后续异常记录在 journal，查看方式：

```bash
systemctl status ai-magazine --no-pager
journalctl -u ai-magazine -f
systemctl restart ai-magazine
systemctl stop ai-magazine
systemctl disable --now ai-magazine   # 同时关闭开机自启
```

**外网反代：** 同机反代或同机隧道客户端的上游填写 `http://127.0.0.1:18443`，其他机器不能直接连接这个监听端口。域名挂在站点根路径 `/`，完整保留查询参数；前端文章与筛选使用查询参数路由，不需要路径重写。

已部署旧版本时，在项目目录重新执行 `./deploy.sh`，脚本会更新并重启服务，将监听地址改为本机。

外层反代负责有效域名证书、TLS 1.3 与 HTTP/2；若该域名用作 REALITY 的目标，`target/dest` 指向外层的 TLS 服务。这个 `18443` 端口是 HTTP 上游，不能直接充当 REALITY 的 TLS 目标。外层实际域名、证书与 REALITY 配置尚未提供，未进行端到端验证。

## 8. 服务器管理菜单

在使用 systemd 的 Linux 服务器上，以 root 下载并打开菜单：

```bash
curl -fsSL https://raw.githubusercontent.com/jingniao/ai-magazine/main/manage.sh -o manage.sh && bash manage.sh
```

以后在脚本所在目录执行 `bash manage.sh` 即可；从 Git 克隆的项目也可以直接执行 `./manage.sh`。非 root 用户使用 `sudo bash manage.sh`。菜单需要交互终端，不能用 `curl | bash` 执行。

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

- 安装：询问端口，回车使用 18443，调用现有 GitHub 一键安装入口。依赖要求与第 7 节相同。
- 更新：从当前 systemd 服务读取并保留端口，下载 `main` 分支重新部署。更新会启动服务并产生短暂中断；监听地址继续固定为 `127.0.0.1`。
- 启动、停止、重启：管理 `ai-magazine.service`。停止后不会被保活机制立即拉起，开机自启设置仍保留。
- 查看日志：显示最近 100 行后返回菜单；持续跟踪可另行执行 `journalctl -u ai-magazine -f`。
- 卸载：列出删除范围，输入 `UNINSTALL` 后停止服务、取消自启，删除服务文件及 `/opt/ai-magazine`（包含所有旧发布版本）。保留 Node.js、源码目录、下载的菜单脚本和系统 journal 日志。删除前检查安装路径，遇到指向其他位置的链接会停止。

命令失败时保留原始错误并退出菜单；修正原因后重新运行。菜单仅操作带有本项目标记的服务，不接管同名的其他服务。
