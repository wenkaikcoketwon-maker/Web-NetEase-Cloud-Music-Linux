# WebNCM 插件开发模板 (`_template`)

这是一个可直接复制使用的 WebNCM v2 插件脚手架（网关会自动忽略以 `_` 开头的目录）。

## 快速开始

1. 复制目录并改名（仅使用小写字母、数字与连字符）：
   ```bash
   cp -r plugins/_template plugins/my-plugin
   ```
2. 修改 `manifest.json` 中的 `id`、`name`、`author`、`version`。
3. 修改 `index.mjs` 中的 `PLUGIN_ID` 与 `activate(webncm)` 逻辑。
4. 保持样式只使用语义 CSS Token（例如 `--text-primary`、`--text-muted`、`--accent`、`--border-rgb`、`--hover-rgb`、`--shadow-color`、`--on-accent`），确保同时兼容暗色与亮色亚克力主题。
5. 刷新 WebNCM 页面，在「外观控制中心 → 插件 / CSS → 已安装」中启用插件测试。

## 关键规范

- `activate(webncm)` **必须**返回清理函数 `dispose()`，在其中注销事件监听、歌词转换钩子和 Studio 嵌套面板。
- 禁止读取/外传登录 Cookie，禁止访问 `/api/auth`，禁止使用 `eval` / `new Function`。
- 对外发布时请提交至独立 GitHub 仓库并打固定版本 Tag（如 `v1.0.0`）或使用 40 位 Commit SHA，参考 `docs/PLUGIN_SUBMISSION.md`。
