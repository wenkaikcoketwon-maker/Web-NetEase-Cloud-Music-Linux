## 社区插件提交信息

目标仓库：`wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux`

- **插件 ID**：`<!-- e.g. my-plugin -->`
- **插件名称**：
- **插件源码仓库与不可变版本引用**：`owner/repo` @ `v1.0.0`（或 40 位 Commit SHA）
- **分类**：`theme` / `ui` / `lyric` / `source` / `utility`
- **开源许可证**：
- **一句话简介**：

## 审核同步流程

1. 作者 Fork 并提交新增/更新 `registry/plugins/<plugin-id>.json` 的 PR（锁定 Tag/SHA）
2. `validate-plugin-pr.yml` 自动完成 Schema、语法与安全扫描，维护者人工 Review 合并
3. `build-registry.yml` 自动重建 `registry/index.json` 并同步至所有用户客户端的「社区商店」

## 变更说明

- [ ] 新增 / 更新了 `registry/plugins/<plugin-id>.json`
- [ ] 未手动改动 `registry/index.json`（合并后由 GitHub Actions 自动生成）

## 必选安全与质量检查清单

- [ ] `ref` 为不可变版本 Tag（`vX.Y.Z`）或 40 位小写 Commit SHA（非 `main`/`master`/`HEAD`）
- [ ] 已如实声明 `permissions` 列表
- [ ] 未访问 `/api/auth`、`document.cookie`，未使用 `eval()` / `new Function()`
- [ ] 未向未知第三方域名上传用户隐私或凭据
- [ ] `activate(webncm)` 返回完整清理函数，停用时回收全部监听、DOM 与钩子
- [ ] 已兼容暗色与亮色亚克力语义 Token（`data-color-mode`）
- [ ] 本地已通过 `node --check <entry>` 与 `python3 -m json.tool`

## 预览截图（可选）

<!-- 建议附暗色与亮色模式截图 -->
