# Web NetEase Cloud Music-Linux

[![License: MIT](https://img.shields.io/badge/License-MIT-b4befe.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-89b4fa.svg)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.12%2B-cba6f7.svg)](https://www.python.org/)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-a6e3a1.svg)](https://vuejs.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-74c7ec.svg)](./docker-compose.yml)

**Web NetEase Cloud Music-Linux** 是一款专为 Linux 桌面设计的**暗色磨砂亚克力风格**网易云音乐 Web 客户端，集成本地日语歌词振假名（`<ruby>` Furigana）分词标注、可自定义 6 区域透明度的外观控制中心、无损切换主题风格的自定义背景插件，以及基于 GitHub PR 审核同步的社区插件商店。

> [!IMPORTANT]
> 本项目**仅用于个人学习、技术研究与 Linux 桌面美学实践**，不包含任何商业用途；请勿将其用于违反平台服务条款或侵犯版权的场景。

---

## 界面预览（暗色磨砂风格）

<p align="center">
  <img src="./docs/screenshots/preview-main.jpg" alt="Web NetEase Cloud Music-Linux 主界面" width="96%" />
</p>

| 沉浸式日语振假名歌词舞台 | 外观控制中心 · 双色调主题预设 |
| :---: | :---: |
| ![沉浸歌词与日语振假名](./docs/screenshots/preview-lyric-dark.png) | ![外观控制中心](./docs/screenshots/preview-studio-dark.png) |
| **嵌套自定义背景（保持主题风格）** | **社区插件商店（PR 审核同步）** |
| ![自定义背景插件](./docs/screenshots/preview-backdrop-dark.png) | ![社区插件商店](./docs/screenshots/preview-market-dark.png) |

---

## 核心特性

- **72px 超窄圆角悬浮图标栏**  
  左侧采用克制的悬浮磨砂竖条导航（发现 / 搜索 / 榜单 / 我的歌单 / 我喜欢的音乐），搭配顶部极简胶囊搜索栏与底部圆角悬浮播放控制条，主内容底板默认 100% 透明，让深邃极光与渐变背景自然透出。
- **12 套双色调亚克力预设 + 6 区域独立透明磨砂**  
  内置 6 套暗色预设（`Catppuccin Mocha Lavender`、`Aurora Midnight Glass`、`Rosé Pine Glass`、`Tokyo Night Storm`、`Nord Frost Dark`、`Pure OLED Frosted`）与 6 套莫兰迪亮色预设；支持 4 层微噪点真实磨砂玻璃、3 档性能模式、全局倍率 + 6 个区域独立透明度滑动调节、全局圆角比例与弹性动效开关。
- **独立嵌套插件：`自定义背景`**  
  在「外观控制中心 → 背景渐变」内无缝嵌入，支持本地壁纸上传（持久化于 `data/backgrounds/`）、远程图片 URL、16:10 三列画廊、切歌轮换、透明度/模糊/主题氛围融合/亮度/饱和度/护眼遮罩调节，同时保留当前主题配色与文字对比度。
- **本地日语振假名（`<ruby>` Furigana）引擎**  
  后端基于 FastAPI + `fugashi`（MeCab + UniDic-lite）+ `jaconv` + SQLite 缓存，自动剥离前后缀送假名，仅对原文汉字注音（不污染中文翻译与纯中文制作人员信息），支持实时字号/透明度/配色联动、`-0.5s/+0.5s` 歌词偏移、柔焦模糊与自定义读音词典热更新（`PUT /api/furigana/overrides`）。
- **社区插件商店与 PR 审核流水线**  
  基于 `registry/schema.json`（Draft 2020-12）强制锁定不可变版本 Tag 或 40 位 Commit SHA，禁止可变分支；配合 GitHub Actions 自动安全扫描与维护者人工 Review，合并后自动重建 `registry/index.json` 并同步到所有客户端。
- **扫码登录 + 本地单用户 Cookie 持久化**  
  支持网易云手机扫码登录与 Cookie 手动导入（以 `0o600` 权限保存于本地 `data/ncm-cookie.json`），自动同步「我喜欢的音乐」官方歌单顺序与数量（`specialType === 5`）。

---

## 快速开始

### 方式一：Docker Compose（推荐，零环境污染）

```bash
git clone https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux.git
cd Web-NetEase-Cloud-Music-Linux
cp .env.example .env
docker compose up -d --build
```

启动后访问：`http://127.0.0.1:4321`

### 方式二：原生 Linux 一键安装

```bash
git clone https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux.git
cd Web-NetEase-Cloud-Music-Linux
chmod +x scripts/*.sh
./scripts/setup.sh
./scripts/start.sh
```

如需注册为 `systemd --user` 后台服务，可在安装时附带 `--systemd` 参数：

```bash
./scripts/setup.sh --systemd
```

开发热重载模式：

```bash
./scripts/dev.sh
```

---

## 详细文档

- **[详细调用说明书与 Linux 移植下载清单](./docs/USAGE_AND_PORTING.md)**  
  包含系统依赖与镜像下载清单、Docker / 原生 systemd 部署步骤、桌面图标配置、全部网关 HTTP API 参考、`window.WebNCM` 插件 SDK 与自定义事件、CSS Design Token 速查、快捷键与常见问题排查。
- **[社区插件开发、投稿与审核指南](./docs/PLUGIN_SUBMISSION.md)**  
  包含插件脚手架 [`plugins/_template/`](./plugins/_template/) 说明、不可变版本规范、安全检查项以及 Pull Request / Issue 提交与自动审核同步流程。
- **[更新日志](./CHANGELOG.md)** | **[第三方开源许可声明](./THIRD_PARTY_NOTICES.md)** | **[MIT 许可证](./LICENSE)**

---

## 致谢与开源参考

本项目基于以下优秀开源项目构建或汲取了设计灵感，在此向所有作者与维护者致以诚挚谢意（完整依赖与许可证清单请见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)）：

- **API 与播放基础**：[Binaryify/NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi) (MIT)、[algerkong/NeteaseCloudMusicApi](https://github.com/algerkong/NeteaseCloudMusicApi) (MIT)、[algerkong/AlgerMusicPlayer](https://github.com/algerkong/AlgerMusicPlayer)（早期参考，未包含其源码）、[UnblockNeteaseMusic/server](https://github.com/UnblockNeteaseMusic/server) (LGPL-3.0-only，可选且默认关闭)
- **界面美学与插件生态灵感**：[BetterNCM](https://github.com/std-microblock/BetterNCM)、[nicochanyo/betterncm-md3e-glass-theme](https://github.com/nicochanyo/betterncm-md3e-glass-theme)、[solstice23/refined-now-playing-netease](https://github.com/solstice23/refined-now-playing-netease)、[solstice23/material-you-theme-netease](https://github.com/solstice23/material-you-theme-netease)、[spicetify/cli](https://github.com/spicetify/cli)
- **配色体系**：[Catppuccin](https://github.com/catppuccin/catppuccin) (MIT)、[Rosé Pine](https://github.com/rose-pine/rose-pine-theme) (MIT)
- **日语分词与振假名**：[polm/fugashi](https://github.com/polm/fugashi) (MIT)、[Hxjjxg/Furigana-api-fixed](https://github.com/Hxjjxg/Furigana-api-fixed)、[MuttonString/Furigana](https://github.com/MuttonString/Furigana)
- **核心技术栈**：[Vue 3](https://vuejs.org/)、[Pinia](https://pinia.vuejs.org/)、[Vite](https://vitejs.dev/)、[Lucide Icons](https://lucide.dev/)、[Express](https://expressjs.com/)、[FastAPI](https://fastapi.tiangolo.com/)

---

## 免责声明与法律声明

1. **非商业学习用途**：`Web NetEase Cloud Music-Linux` 仅用于个人学习、前后端工程架构研究与 Linux 桌面界面美化，**严禁用于任何商业用途**。
2. **版权归属**：本项目与网易公司（NetEase）无任何隶属或官方合作关系。所有音频、歌词、封面及相关知识产权均归网易云音乐及对应版权方所有。
3. **合规使用**：请使用本人合法账号登录并在遵守当地法律法规与平台服务条款的前提下使用本项目。本项目默认**不启用**任何第三方音源替换模块（`ENABLE_UNBLOCK=0`）。
4. **许可证**：本项目自有代码基于 [MIT License](./LICENSE) 开源发布；第三方依赖各自遵循其原始开源协议（详见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)）。
