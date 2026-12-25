# DeviceForge SDK

面向独立插件开发者的公共契约、Rust运行库、浏览器构建工具、中文指南和可运行示例。开发插件无需取得DeviceForge宿主源码。

本仓库由DeviceForge工程的公开开发材料拆出；宿主继续使用同一份SDK，不维护第二份公共实现。CLI和宿主程序由DeviceForge工程发行，SDK发行材料会标明配套版本及取得方式。

## 目录

| 目录 | 内容 |
| --- | --- |
| rust/ | apk-plugin-sdk、deviceforge-plugin-runtime、指南正文库及其公共依赖 |
| browser/sdk/ | 浏览器SDK v2及其ESM/TypeScript发行构建 |
| browser/tools/ | 独立浏览器构建与服务契约生成工具 |
| browser/contracts/ | 公开HTTP接口生成类型快照 |
| docs/frontend/ | 浏览器插件开发指南 |
| docs/backend/ | 服务器插件开发指南 |
| examples/ | 独立浏览器及前后端配套示例 |
| rust/examples/ | Rust协议4示例 |

## 版本与获取

| 材料 | 版本 | 协议或要求 |
| --- | --- | --- |
| apk-plugin-sdk | 0.1.0 | 包含Rust任务协议4公共类型 |
| deviceforge-plugin-runtime | 0.1.0 | 合作取消、绝对期限及清理回执 |
| @deviceforge/plugin-sdk | 0.4.4 | 浏览器 apiVersion 2；应用级快捷键、浮层、插件目录与定位。已有插件无需升级 |
| @deviceforge/plugin-tools | 0.1.2 | Node.js 22.18以上 |
| @deviceforge/contracts | 0.1.1 | 公开HTTP类型快照 |
| @deviceforge/cli | 0.1.27 | 配套平台包，包含plugin pack及格式2离线包支持 |

浏览器SDK、Rust协议、CLI和离线包格式分别版本化，不能用其中一个版本号推断其他协议。

指南 v14 支持持久化功能索引、开放 Shadow DOM、构建时提取、安全展开、功能链接与 MCP 覆盖诊断。配套 [Business Kit 0.2.1](https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/tag/business-kit-v0.2.1)。

浏览器插件可使用 [UI SDK 0.4.4](https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/tag/ui-sdk-v0.4.4)，可下载[含示例及指南 v14 的开发包](https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/download/ui-sdk-v0.4.4/DeviceForge-UI-SDK-0.4.4-v14.zip)。宿主请使用 [DeviceForge 0.1.27](https://github.com/CitricAcidCandy/DeviceForge/releases/tag/v0.1.27)。

源码仓库：[CitricAcidCandy/DeviceForge-SDK](https://github.com/CitricAcidCandy/DeviceForge-SDK)。[v0.1.0 发行](https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/tag/v0.1.0)已有七份可下载附件，完整直链、大小、SHA-256及平台说明见[开发材料获取](docs/distribution.md)。尚未发布 npm／crates.io。

正常插件工程直接安装固定发行 URL，无需先构建本 SDK 或将它放在宿主旁边：

```powershell
npm install --save-dev https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/download/ui-sdk-v0.4.4/deviceforge-plugin-sdk-0.4.4.tgz https://github.com/CitricAcidCandy/DeviceForge-SDK/releases/download/ui-sdk-v0.4.4/deviceforge-plugin-tools-0.1.2.tgz
```

Rust 工程用公开 Git 地址及固定完整修订声明依赖，示例见[服务器 SDK 指南](docs/backend/sdk.md)。两种方式均需正常获取各自清单声明的第三方依赖，公开归档不含完整离线缓存。

## 从源码准备开发包

需要Node.js 22.18以上和支持edition 2024的Rust工具链。在任意独立目录执行：

```powershell
git clone https://github.com/CitricAcidCandy/DeviceForge-SDK.git
cd DeviceForge-SDK
npm ci
npm run pack:browser -- --core-only
cargo test --locked -p apk-plugin-sdk -p deviceforge-plugin-runtime -p deviceforge-plugin-dependencies
cargo run --locked -p deviceforge-protocol4-echo --example protocol4-smoke
```

三个浏览器包生成到各自的`browser/<包>/dist/`。插件工程用`npm install <实际TGZ绝对路径>`安装需要的包；Rust工程通过本仓库`rust/`中的公共crate或完整源码归档声明路径依赖，不引用宿主工程。第三方依赖仍通过正常npm／Cargo渠道获取，不承诺源码归档自带完整离线缓存。

### 随 SDK 构建公共组件库

发行维护者在 SDK 仓库执行 `npm run pack:browser` 构建四个浏览器包，或执行 `npm run prepare:release` 重新构建并生成交付清单。组件源码与版本仍由宿主仓库维护。需要先在可信的宿主检出中为 frontend 安装依赖；默认使用同级 `../DeviceForge`，可通过 `DEVICEFORGE_HOST_ROOT` 指定其他宿主根目录。仅构建核心三包时使用上面的 `--core-only`，不能代替完整发行。

发行目录为 `release-output/business-kit-v<组件版本>/`。以本次成功生成的 manifest.json 和 SHA256SUMS.txt 为准，不混用历史 TGZ。组件库变动需在宿主中提升其 package.json 版本；SDK 与 contracts 使用各自版本。命令只准备文件，不会上传。第三方插件作者无需宿主源码，见[组件库安装与调用](docs/frontend/packaging.md#studio-异形控件与宿主样式)。

中文指南入口为[开发文档](docs/README.md)，示例见[examples](examples/)。浏览器SDK与构建工具可单独使用；打包格式2插件时，另安装与本机平台配套的DeviceForge CLI。

## 使用 DeviceForge MCP

支持默认 Index 的新版 CLI 连接 `http://127.0.0.1:7032/mcp`。启用鉴权时通过请求头传递令牌。调用 `tools/list` 只会看到两个工具：`deviceforge.search` 用于查找，`deviceforge.execute` 按 ID 执行。已有插件无需为索引、字段筛选或分页改造。

以下每行都是 MCP `tools/call` 的 `params`，不是必须依次执行的步骤。已知 ID 可跳过搜索。查看当前界面只需第一行，须有已连接的本机工作台。

```jsonl
{"name":"deviceforge.execute","arguments":{"id":"deviceforge.ui_snapshot","arguments":{}}}
{"name":"deviceforge.search","arguments":{"query":"设备列表"}}
{"name":"deviceforge.search","arguments":{"id":"deviceforge.get_plugin_development_guide","view":"usage"}}
{"name":"deviceforge.execute","arguments":{"id":"deviceforge.list_operations","arguments":{},"result":{"limit":5}}}
{"name":"deviceforge.execute","arguments":{"id":"deviceforge.get_job","arguments":{"id":"替换为任务 ID"}}}
```

- Agent 直接调工具时，只传上面对应的外层 `arguments` 对象。内层 `arguments` 才是业务参数。搜索结果的目录 `revision` 可与 `id` 同级传回执行，目录变化时重新搜索。大 Schema 按需传 `action` 获取分支或将 `view` 设为 `"schema"` 获取完整定义。
- 界面快照默认包含工作台和当前可识别的活跃插件。后续调用用 `{"id":"deviceforge.ui_snapshot","arguments":{"since_revision":"上次快照的 revision"}}`。状态 `unchanged` 表示无变化，`delta` 返回 JSON Patch 格式的 `patch`，`ok` 返回新快照。快照修订号与工具目录修订号分开使用。
- 文本区可能只含节选和下一步用法。仅能读文本且确需完整结果时，在执行参数里与 `id` 同级传 `"result":{"detail":"full"}`，不要为获取全文重放写操作。
- 优先读 `structuredContent`。出现 `data_kind:"snapshot"` 时，按需将返回的 `next` 作为下一次 `deviceforge.execute` 的参数。也可执行 `deviceforge.read_result`，在内层传 `result_id` 与 `path`、`offset`、`limit` 等。续读不重放原操作。返回任务 ID 后查终态，超时不要重复提交。
- `/mcp?mode=index` 显式选择索引，`?mode=compact` 保留五工具入口，原工具名直调脚本使用 `?mode=full`。旧宿主的裸 `/mcp` 可能仍是完整模式，以工具清单为准。若返回 `ingress_unavailable`，按错误中的原因核对管理员绑定，不重复安装业务插件。

## 宿主消费方式

宿主的浏览器包通过固定 HTTPS TGZ 与锁文件消费，Rust 公共库及 `deviceforge-plugin-guide` 通过公开 Git 地址和完整修订消费。宿主正常构建不要求相邻 SDK 目录、源码路径别名或本仓库预先生成 `lib/dist`。只有修改 SDK 自身时才需要单独检出本仓库。

`deviceforge-plugin-guide` 在自身编译时嵌入公开正文作为离线基线，宿主不从开发机目录定位文档。同一正文源也可生成完整在线快照，支持更新的新宿主通过显式更新工具采用兼容资料，普通指南查询不联网；旧宿主未提供该工具时继续返回内置知识。当前基线知识版本为8，实际采用版本、摘要和来源以MCP响应外层元数据为准，更新源码或生成本地快照不等于运行服务已经更新。生成、兼容及公开下载核验边界见[指南在线更新](docs/guide-updates.md)。既有公开标签及附件保持不可变，新构建按[发布规则](docs/release-policy.md)单独交付。

## 边界

- 插件通过公开契约接入，不导入宿主业务实现或访问宿主工程路径。
- 原生命周期、代次隔离、合作取消及资源清理语义保持。可信代码忽略取消不代表外部副作用已停止。
- 仅维护一份manifest.json；打包生成组件、市场与发布清单，不要求重复填写身份。
- 指南可读取与开发发行物可下载分别验证；任务结束但业务结果失败不算供应成功。
