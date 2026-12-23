# SDK 发布规则

发布前确认授权范围、目标仓库和分支。以下步骤适用于 [DeviceForge-SDK](https://github.com/CitricAcidCandy/DeviceForge-SDK)。宿主发布、市场上架、npm 和 crates.io 发布分别授权。

## 选择版本与推荐入口

| 发布内容 | 标签 | 交付内容 |
| --- | --- | --- |
| 完整 SDK | `vX.Y.Z` | 公共源码、浏览器包、配套工具和声明支持的平台 CLI |
| 浏览器 UI SDK | `ui-sdk-vX.Y.Z` | 可独立安装的 TGZ、含指南和示例的开发包 ZIP |
| HTTP 契约 | `contracts-vX.Y.Z` | 契约 TGZ，沿用 contracts- 前缀的清单和校验文件 |
| 仅修订指南 | 以 main 提交定位 | 正文、生成的完整快照和相关测试，无需重发二进制 |

包版本、浏览器 API、Rust 协议、CLI 和指南兼容基线分别记录。包内容改变就升包版本。仅修订说明时可保留指南版本，以 content_sha256 区分。契约变化需要与宿主核对兼容基线。

GitHub Latest 是仓库级入口。发布时明确是否替换它，只有面向开发者的推荐稳定发行才设为 Latest。补丁附件、契约单包和预发布默认保留当前推荐。若推荐 UI SDK，在发行页和 README 同时链接完整 SDK 与配套工具。自动安装使用固定标签 URL，不依赖 latest 跳转。

## 发布顺序

1. 核对远端 main、目标标签和本地差异，排除凭据、用户配置、日志和宿主私有文件。只提交已审阅的改动。先确定源码提交，再从该修订打包或核对已有产物。已有标签指向不同内容时停止，另选新版本。
2. 按变更验证类型、示例和相关测试。解开 ZIP，核对内含 TGZ 与单独发行的 TGZ 字节一致。Rust 打包设置 `CARGO_INCREMENTAL=0`。记录实际验证的平台及未验项。
3. 生成 `manifest.json`，记录来源仓库、完整源码提交、标签、兼容性、依赖及每个交付包的文件名、版本、平台、URL、字节数和 SHA-256。生成 `SHA256SUMS.txt`，每行小写摘要、两个空格、文件名，包含所有交付包及清单，跳过校验文件自身。清单不包含自己的摘要。
4. 推送源码到 main，标签固定在打包提交。后续文档提交可以领先标签。用 `git merge-base --is-ancestor <标签> origin/main` 确认源码已进入远端主线。创建草稿并上传所有附件，逐项核对后公开。发行说明写明适用范围、安装方法、依赖及旧版入口。
5. 同步 README、[发行记录](distribution.md)和前后端指南中的推荐版本、安装地址、大小与摘要。按[指南更新说明](guide-updates.md)运行以下命令，提交正文和生成物并推送 main。不要手改 JSON。

```powershell
node scripts/guide-snapshot.mjs
node --test scripts/tests/guide-snapshot.test.mjs
git diff --check
git fetch origin main --tags
git ls-remote origin refs/heads/main 'refs/tags/*'
```

## 验收与回退

- 匿名下载每个附件，与本地文件逐一比对大小和 SHA-256，再核对清单及校验文件。用无登录请求检查 [Latest](https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/latest) 最终指向和 README 的固定下载链接。
- 匿名读取[线上指南](https://raw.githubusercontent.com/CitricAcidCandy/DeviceForge-SDK/main/guides/plugin-guide.json)，比对完整字节、guide_version、compatibility_version 和 content_sha256。缓存仍旧时等待并重查原地址。固定提交地址只能用于诊断。
- 交付记录列明主线提交、标签、发行页、推荐版本、附件核验和指南结果。运行中的宿主需单独更新并核对实际采用版本。未经实测，不宣称宿主已切换。
- 任何检查失败时标明未完成项。仅缺附件可补传并重新验收。错误推荐恢复到上一个可用版本，文档和指南用新提交纠正。错误二进制发布修复版本并在旧发行页提示，禁止移动公开标签、覆盖同名附件或强推主线。
