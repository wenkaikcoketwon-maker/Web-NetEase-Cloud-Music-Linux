# WebNCM 社区插件开发与提交流程

WebNCM 插件市场采用 **Git 仓库托管 + 不可变版本引用（Tag / SHA）+ 自动化安全初审 + 人工 Review** 模式，确保每位用户在「外观控制中心 → 社区商店」一键安装的插件可追溯、可复现且安全可靠。

---

## 一、插件目录结构

最小可运行插件只需 2 个文件（建议包含样式与说明）：

```text
my-plugin/
├── manifest.json   # 插件元数据
├── index.mjs       # ES Module 入口，导出 activate(webncm)
├── style.css       # 可选样式表（推荐使用双色语义 Token）
└── README.md       # 可选说明文档
```

可参考仓库内脚手架 [`plugins/_template/`](../plugins/_template/)。

`manifest.json` 示例：

```json
{
  "id": "my-awesome-plugin",
  "name": "我的插件",
  "version": "1.0.0",
  "description": "一句话说明插件功能",
  "author": "YourGitHubName",
  "defaultEnabled": false,
  "entry": "index.mjs",
  "style": "style.css"
}
```

---

## 二、WebNCM v2 Host API 速查

`activate(webncm)` 接收宿主对象 `webncm`，**必须返回一个清理函数**用于在停用或热重载时回收副作用：

| API | 用途 |
| --- | --- |
| `webncm.api.getPluginConfig(id)` / `savePluginConfig(id, cfg)` | 读写插件专属 JSON 配置 |
| `webncm.api.getState()` / `saveState(patch)` | 读写全局状态 |
| `webncm.api.getThemes()` / `saveTheme(id, payload)` | 读取或保存主题预设 |
| `webncm.api.proxyImageUrl(url)` | 通过白名单图片代理避免 Canvas CORS 污染 |
| `webncm.api.furigana(songId, lines)` | 调用日语振假名分词服务 |
| `webncm.api.getFuriganaOverrides()` / `saveFuriganaOverrides(obj)` | 读写自定义日语读音词典 |
| `webncm.api.listBackgrounds()` / `uploadBackground(file)` / `deleteBackground(name)` | 管理本地背景壁纸 |
| `webncm.events.on/off/emit(name, payload)` | 订阅 `trackChange`、`playStateChange`、`themeChange`、`lyricTransformsChanged`、`studioSectionsChanged` |
| `webncm.registerLyricTransform(id, fn)` / `unregisterLyricTransform(id)` | 异步变换歌词展示（勿改写翻译行 `trText`） |
| `webncm.registerStudioSection({ id, tab, title, order, mount })` | 将设置卡片嵌套挂载到 Studio 的 `bg` / `glass` / `shape` / `plugins` 标签页 |
| `webncm.applyCustomCss(css)` | 注入全局自定义 CSS |

### 双色主题适配要求

请避免硬编码 `rgba(255,255,255,...)`、`rgba(0,0,0,...)` 或 `#11111b`，改用以下语义 Token：

- 文本与强调色：`--text-primary`、`--text-muted`、`--accent`、`--accent-rgb`、`--on-accent`
- 表面与遮罩：`--surface-rgb`、`--surface-lowest-rgb`、`--surface-high-rgb`、`--scrim-rgb`
- 边框、悬停、高光与阴影：`--border-rgb`、`--hover-rgb`、`--highlight-rgb`、`--highlight-alpha`、`--shadow-color`
- 暗亮模式选择器：`html[data-color-mode='dark']` / `html[data-color-mode='light']`

---

## 三、不可变版本与安全规范

1. **强制固定引用（Immutable Ref）**  
   `ref` 字段只接受语义版本 Tag（如 `v1.0.0`）或 40 位小写 Git Commit SHA，**严禁**填写 `main`、`master`、`HEAD` 等可变分支。
2. **禁止危险行为**  
   - 禁止读取 `document.cookie` 或访问 `/api/auth` 等认证接口。
   - 禁止使用 `eval()`、`new Function()` 或动态拼接执行远端脚本。
   - 禁止静默向未知第三方域名上传用户数据。
   - 插件卸载或停用时必须移除全部 DOM 节点、样式、事件监听与钩子。
3. **声明权限 (`permissions`)**  
   请在注册表条目中如实列出使用的宿主能力（如 `config:read`、`config:write`、`lyric:transform`、`studio:section`、`events:track` 等）。
4. **开源许可**  
   必须提供明确的开源许可证（如 `MIT`、`Apache-2.0`、`GPL-3.0`）。

---

## 四、本地调试

```bash
cp -r plugins/_template plugins/my-plugin
# 编辑 manifest.json / index.mjs / style.css
source scripts/env.sh
node --check plugins/my-plugin/index.mjs
python3 -m json.tool plugins/my-plugin/manifest.json > /dev/null
```

刷新浏览器页面即可在「外观控制中心 → 插件 / CSS → 已安装」中启用和调试。

---

## 五、两种提交方式

### 方式 A：Pull Request（推荐）

社区插件采用 **3 步审核同步流程**：

1. **投稿者提交 PR**：将插件推送至公开 GitHub 仓库并创建固定版本 Tag（如 `v1.0.0`）或 40 位 Commit SHA，Fork [`wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux`](https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux)，新增 `registry/plugins/<plugin-id>.json`（不要手动修改 `registry/index.json`）后发起 PR。
2. **自动初审 + 人工 Review**：GitHub Actions `validate-plugin-pr.yml` 自动执行 Schema 校验、不可变版本检查、`node --check` 语法检测与静态安全扫描，并在 PR 下回复审查摘要；维护者人工复核安全与体验后合并。
3. **自动同步商店**：合并到 `main` 后，`build-registry.yml` 自动重建 `registry/index.json`，所有用户的客户端内「外观控制中心 → 插件 / CSS → 社区商店」点击刷新即可拉取并一键安装。

> 参考模板：[`registry/schema.json`](../registry/schema.json) | [`plugins/_template/`](../plugins/_template/) | [提交 Issue 表单](https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux/issues/new?template=plugin-submission.yml)

### 方式 B：Issue 表单提交

如果不方便发起 PR，可在 GitHub Issues 中选择 **「提交社区插件」** 表单填写仓库地址、Tag/SHA、权限说明与简介，维护者审核后协助收录。
