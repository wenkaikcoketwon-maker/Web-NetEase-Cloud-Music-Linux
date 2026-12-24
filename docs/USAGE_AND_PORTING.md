# Web NetEase Cloud Music-Linux 详细调用说明书与移植下载清单

本文档面向需要在新 Linux 机器上完整移植部署、通过 HTTP API 集成或开发社区插件的开发者与用户。

---

## 一、移植所需下载清单（Porting Download Checklist）

### 1. 系统环境要求

| 组件 | 最低版本 | 推荐版本 | 备注 |
| --- | --- | --- | --- |
| 操作系统 | Linux x86_64 / arm64 | Ubuntu 22.04+ / Linux Mint 21+ / Arch / Fedora | 亦支持通过 Docker 在其他平台运行 |
| Git | 2.30+ | 最新版 | 拉取仓库与社区插件 |
| Node.js | 20.x | **22 LTS**（推荐用 `fnm` 管理） | 运行网关服务并构建 Vue 3 前端 |
| Python | 3.10+ | **3.12+** | 运行日语振假名 FastAPI 微服务 |
| `uv` 或 `python3-venv` | - | `uv`（安装更快） | 创建隔离的 Python 虚拟环境 |
| Google Chrome / Chromium | 可选 | 最新版 | 仅用于 `--app` 独立桌面窗口模式 |
| Docker + Compose v2 | 可选 | Docker 24+ | 使用容器部署时无需手动安装 Node/Python |

### 2. 发行版系统依赖安装命令

- **Ubuntu / Linux Mint / Debian**
  ```bash
  sudo apt update && sudo apt install -y git curl build-essential python3 python3-venv python3-pip
  ```
- **Arch Linux / Manjaro**
  ```bash
  sudo pacman -S --needed git curl base-devel python python-pip nodejs npm
  ```
- **Fedora**
  ```bash
  sudo dnf install -y git curl gcc gcc-c++ make python3 python3-pip nodejs npm
  ```
- **安装 Node.js 22 LTS（使用 `fnm`，避免污染系统 Node）**
  ```bash
  curl -fsSL https://fnm.vercel.app/install | bash
  source ~/.bashrc   # 或 ~/.zshrc
  fnm install 22 && fnm default 22
  node -v && npm -v
  ```
- **安装 `uv`（可选，加速 Python 依赖安装）**
  ```bash
  curl -LsSf https://astral.sh/uv/install.sh | sh
  ```

### 3. 依赖下载清单与预计磁盘占用

| 模块目录 | 主要依赖 | 大约下载体积 | 安装后磁盘占用 |
| --- | --- | --- | --- |
| `frontend/` (npm) | `vue`, `pinia`, `vue-router`, `lucide-vue-next`, `qrcode`, `vite`, `typescript`, `vue-tsc` | ~35–55 MB | ~110–160 MB |
| `services/gateway/` (npm) | `express`, `cors`, `http-proxy-middleware`, `netease-cloud-music-api-alger`, `@unblockneteasemusic/server` | ~25–40 MB | ~70–110 MB |
| `services/furigana-api/` (PyPI) | `fastapi`, `uvicorn[standard]`, `fugashi`, **`unidic-lite`（词典约 47 MB）**, `jaconv`, `pydantic` | ~65–80 MB | ~190–240 MB |
| `frontend/dist/` (构建产物) | 静态打包产物 | - | ~1–2 MB |

### 4. 国内镜像加速（可选）

```bash
# npm 镜像
npm config set registry https://registry.npmmirror.com

# Python / uv 镜像（清华 TUNA）
export UV_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
export PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
```

---

## 二、两种一键部署方式

### 环境变量表（`.env`）

复制模板：`cp .env.example .env`

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `GATEWAY_HOST` | `127.0.0.1` | 网关监听地址（Docker 内设为 `0.0.0.0`） |
| `GATEWAY_PORT` | `4321` | 统一入口 Web 与 API 端口 |
| `NCM_API_HOST` | `127.0.0.1` | 内置网易云 API 监听地址 |
| `NCM_API_PORT` | `30488` | 内置网易云 API 端口 |
| `FURIGANA_HOST` | `127.0.0.1` | 振假名服务监听地址（Docker 内设为 `0.0.0.0`） |
| `FURIGANA_PORT` | `4322` | 振假名服务端口 |
| `FURIGANA_URL` | `http://127.0.0.1:4322` | 网关转发振假名请求的 upstream 地址 |
| `WEBNCM_DATA_DIR` | `./data` | 持久化数据目录（Cookie、缓存、覆盖词典、主题状态、上传壁纸） |
| `WEBNCM_REGISTRY_URL` | 官方 GitHub `registry/index.json` raw 地址 | 留空 `""` 时强制仅使用本地 `registry/index.json` |
| `ENABLE_UNBLOCK` | `0` | 可选音源替换开关；默认 `0`（关闭），仅用户显式设 `1` 时启用 |

### 方式 A：Docker Compose 部署

```bash
git clone https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux.git
cd Web-NetEase-Cloud-Music-Linux
cp .env.example .env
docker compose up -d --build
```

查看状态与日志：

```bash
docker compose ps
docker compose logs -f gateway furigana-api
```

数据全部持久化在宿主机的 `./data/` 目录（对应容器 `/data`），更新镜像不会丢失登录状态、自定义词典或壁纸。

### 方式 B：原生 Linux + `systemd --user` + 桌面图标

```bash
git clone https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux.git
cd Web-NetEase-Cloud-Music-Linux
chmod +x scripts/*.sh
./scripts/setup.sh --systemd
```

常用运维命令：

```bash
# 查看/重启 user 服务
systemctl --user status webncm-furigana.service webncm-gateway.service
systemctl --user restart webncm-gateway.service webncm-furigana.service
journalctl --user -u webncm-gateway.service -n 50 --no-pager

# 手动前后台启停（未使用 systemd 时）
./scripts/start.sh
./scripts/stop.sh

# 开发热重载模式
./scripts/dev.sh
```

**创建 Chrome / Chromium 独立应用窗口桌面图标**（`~/.local/share/applications/web-ncm.desktop`）：

```ini
[Desktop Entry]
Type=Application
Name=Web NetEase Cloud Music-Linux
Comment=暗色磨砂亚克力网易云音乐客户端
Exec=/usr/bin/google-chrome --app=http://127.0.0.1:4321/?app=v2 --class=WebNCM
Icon=multimedia-audio-player
Terminal=false
Categories=AudioVideo;Audio;Player;
StartupWMClass=WebNCM
```

---

## 三、网关 HTTP API 调用说明书

所有接口默认通过统一网关 `http://127.0.0.1:4321` 提供。

### 1. 健康检查

- **`GET /health`** — 聚合检查网关、内嵌 NCM API 与振假名服务状态。
  ```bash
  curl -sf http://127.0.0.1:4321/health
  ```
  响应示例（全健康返回 HTTP `200`，否则 `503`）：
  ```json
  {
    "ok": true,
    "gateway": { "ok": true, "port": 4321 },
    "ncmApi": { "ok": true, "url": "http://127.0.0.1:30488", "status": 200 },
    "furiganaApi": { "ok": true, "url": "http://127.0.0.1:4322", "status": 200 }
  }
  ```

### 2. 登录会话与单用户 Cookie 管理

Cookie 持久化于 `data/ncm-cookie.json`（文件权限 `0o600`）。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/auth/session` | 查询本地是否已保存 Cookie（`{ ok: true, hasCookie: boolean }`） |
| `POST` | `/api/auth/cookie` | 提交 `{ "cookie": "MUSIC_U=...;" }` 或纯 `MUSIC_U` 值，校验有效后保存 |
| `POST` | `/api/auth/logout` | 请求上游退出并删除本地 `data/ncm-cookie.json` |

### 3. 网易云 API 反向代理

- **`ANY /api/ncm/*`** — 原样透传至内置 `netease-cloud-music-api-alger`（`30488`）。
  - 播放直链建议附带 `crypto=weapi` 与 `timestamp` 防止风控：
    ```bash
    curl -sf "http://127.0.0.1:4321/api/ncm/song/url/v1?id=1382359170&level=exhigh&crypto=weapi&timestamp=$(date +%s000)"
    ```
  - 常用路径：`/api/ncm/personalized`、`/api/ncm/cloudsearch`、`/api/ncm/toplist`、`/api/ncm/playlist/detail`、`/api/ncm/playlist/track/all`、`/api/ncm/lyric`、`/api/ncm/login/qr/*`。

### 4. 日语振假名与自定义读音词典

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/furigana` | 批量为日语歌词行注音（自动缓存至 SQLite，跳过纯中文/纯英文与纯中文制作人员行） |
| `GET` | `/api/furigana/overrides` | 获取自定义读音词典及文件 `mtime` |
| `PUT` | `/api/furigana/overrides` | 校验并原子写入自定义读音词典（最多 5000 条，键值长度 ≤ 64），自动使相关缓存失效 |

```bash
# 批量注音
curl -sf -X POST http://127.0.0.1:4321/api/furigana \
  -H 'Content-Type: application/json' \
  -d '{"songId":"demo-1","lines":["夜に駆ける","沈むように"]}'

# 更新自定义读音覆盖词典
curl -sf -X PUT http://127.0.0.1:4321/api/furigana/overrides \
  -H 'Content-Type: application/json' \
  -d '{"overrides":{"明日":"あす","本気":"マジ"}}'
```

### 5. 插件管理、配置与社区商店

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/plugins` | 列出已安装插件（自动忽略 `_template` 等以下划线开头的目录） |
| `GET` | `/api/plugins/market` | 获取已审核插件商店索引（加 `?refresh=1` 强制刷新远端缓存） |
| `POST` | `/api/plugins/install` | 请求体 `{ "id": "<plugin-id>" }`；严格白名单校验并拒绝动态分支（`main`/`master`/`HEAD`） |
| `DELETE` | `/api/plugins/:id` | 卸载非内置插件（内置 `glass-theme`、`jp-furigana`、`custom-backdrop` 返回 HTTP `400` 保护） |
| `GET` / `PUT` | `/api/plugins/:id/config` | 读写 `data/plugin-configs/<id>.json` |
| `GET` / `PUT` | `/api/state` | 读写全局状态 `data/webncm-state.json`（启用插件、顺序、当前主题、全局 CSS） |
| `GET` | `/api/themes` | 列出 `themes/*.json` 全部主题预设 |
| `PUT` | `/api/themes/:id` | 新增或覆盖 `themes/<id>.json` |

### 6. 自定义背景壁纸存储

静态文件通过 `GET /backgrounds/<filename>` 托管。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/backgrounds` | 列出 `data/backgrounds/` 下的本地壁纸（按最新排序） |
| `POST` | `/api/backgrounds/upload` | JSON `{ filename, mimeType, dataBase64 }`；白名单后缀 `.jpg/.jpeg/.png/.webp/.gif`，上限 10 MB |
| `DELETE` | `/api/backgrounds/:filename` | 经 `path.basename` 与严格正则校验后删除指定壁纸 |

### 7. 图片代理与可选音源回退

- **`GET /api/image-proxy?url=<encoded>`** — 仅允许 `*.126.net` / `*.127.nl` 白名单域名，附加 `Access-Control-Allow-Origin: *`，防止封面取色 Canvas CORS 污染。
- **`POST /api/unblock`** — 默认**关闭**（`ENABLE_UNBLOCK=0`）。仅当用户显式设置 `ENABLE_UNBLOCK=1` 时启用可选回退（默认音源列表不含失效来源 `kuwo`）。

---

## 四、插件开发与 `window.WebNCM` SDK 说明

### 1. `manifest.json` 规范

```json
{
  "id": "my-plugin",
  "name": "插件显示名称",
  "version": "1.0.0",
  "description": "简洁说明",
  "author": "YourName",
  "defaultEnabled": false,
  "entry": "index.mjs",
  "style": "style.css"
}
```

### 2. `window.WebNCM` 核心方法

- `api`: `getPlugins()`, `getState()`, `saveState(patch)`, `getPluginConfig(id)`, `savePluginConfig(id, cfg)`, `getThemes()`, `saveTheme(id, payload)`, `proxyImageUrl(url)`, `furigana(songId, lines)`, `getFuriganaOverrides()`, `saveFuriganaOverrides(obj)`, `listBackgrounds()`, `uploadBackground(file)`, `deleteBackground(filename)`, `getPluginMarket(refresh?)`, `installPlugin(id)`, `uninstallPlugin(id)`
- `events`: `on(event, handler)`, `off(event, handler)`, `emit(event, payload)`  
  内置事件名：`trackChange`、`playStateChange`、`themeChange`、`stateChange`、`pluginsChanged`、`lyricTransformsChanged`、`studioSectionsChanged`
- `registerLyricTransform(id, fn)` / `unregisterLyricTransform(id)`
- `registerStudioSection({ id, tab, title, order?, mount })` / `unregisterStudioSection(id)` / `getStudioSections(tab?)`  
  `tab` 支持 `'bg' | 'glass' | 'shape' | 'plugins'`
- `applyCustomCss(css)`

### 3. `window` CustomEvents

| 事件名 | `detail` 载荷 | 说明 |
| --- | --- | --- |
| `webncm:toggle-studio` | 无 | 打开或关闭外观控制中心抽屉 |
| `webncm:glass-patch` | `{ glassBlur?, glassAlphaMaster?, glassNoiseOpacity? }` | 从嵌套插件实时联动微调前景磨砂参数 |
| `webncm:furigana-toggle` | `{ enabled?: boolean }` | 切换日语振假名开关 |
| `webncm:furigana-style` | `{ rubyScale?, rubyOpacity?, rubyColorMode? }` | 更新振假名字号、透明度与配色模式（`'accent' \| 'soft-white'`） |
| `webncm:furigana-overrides-updated` | 可选元数据 | 清空前端注音缓存并触发当前歌词重新注音 |

### 4. CSS 语义 Design Tokens & 区域标记

- **区域标记**：`data-ncm-region="sidebar" | "header" | "content" | "playbar" | "lyric-full"`
- **暗亮模式属性**：`html[data-color-mode="dark"]` / `html[data-color-mode="light"]`
- **常用 Token**：
  - 表面与遮罩：`--surface-rgb`, `--surface-lowest-rgb`, `--surface-high-rgb`, `--scrim-rgb`
  - 文字与强调色：`--text-primary`, `--text-muted`, `--accent`, `--accent-rgb`, `--on-accent`
  - 磨砂与透明度：`--glass-alpha-master`, `--glass-alpha-sidebar`, `--glass-alpha-header`, `--glass-alpha-content`, `--glass-alpha-card`, `--glass-alpha-playbar`, `--glass-alpha-modal`, `--glass-blur`, `--glass-blur-soft`, `--glass-blur-strong`, `--glass-saturate`, `--glass-noise`, `--glass-border-alpha`
  - 边框/悬停/高光/阴影：`--border-rgb`, `--hover-rgb`, `--highlight-rgb`, `--highlight-alpha`, `--shadow-color`
  - 圆角与振假名：`--radius-scale`, `--radius-xs/sm/md/lg/xl/pill`, `--ncm-ruby-scale`, `--ncm-ruby-opacity`, `--ncm-ruby-color`

---

## 五、快捷键、投稿审核流程与常见问题排查

### 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Ctrl + Shift + M` | 打开 / 关闭外观控制中心（Studio） |
| `Escape` | 关闭沉浸歌词舞台或外观控制中心抽屉 |

### 社区插件投稿审核 3 步流程

1. 作者 Fork `wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux` 并提交新增 `registry/plugins/<id>.json` 的 PR（`ref` 必须锁定语义版本 Tag 或 40 位 Commit SHA）。
2. GitHub Actions `validate-plugin-pr.yml` 自动校验 Schema、不可变版本、远端 `node --check` 与静态安全规则；维护者人工 Review 后合并。
3. 合并到 `main` 后，`build-registry.yml` 自动重建 `registry/index.json`，所有用户客户端的「社区商店」刷新即可一键安装。

### 常见问题排查

1. **打开页面仍显示旧版缓存界面**  
   硬刷新 `Ctrl + Shift + R`，或在 Chrome DevTools → Application → Service Workers 中注销旧 worker（新版网关已提供自注销 `/sw.js` 并对 HTML 设置 `no-store`）。
2. **「我喜欢的音乐」曲目为空或提示未登录**  
   点击右上角头像按钮扫码登录或粘贴 `MUSIC_U` Cookie；可通过 `curl http://127.0.0.1:4321/api/auth/session` 确认 `hasCookie: true`。
3. **日语歌词未显示振假名**  
   - 检查 `/health` 中 `furiganaApi.ok` 是否为 `true`。
   - 检查底部播放条或歌词舞台右上角的 `振` 按钮是否处于高亮开启状态。
   - 若修改了自定义读音词典，保存后会自动触发 `webncm:furigana-overrides-updated` 刷新当前歌词。
4. **自定义壁纸上传失败**  
   仅支持 `.jpg` / `.jpeg` / `.png` / `.webp` / `.gif` 格式且大小不超过 10 MB；请确认 `data/backgrounds/` 目录可写。
5. **插件安装被拒绝（400 / 404）**  
   网关仅允许安装 `registry/index.json` 白名单中已审核且锁定了 Tag 或 Commit SHA 的外部插件；内置插件受保护不可卸载或覆盖。
