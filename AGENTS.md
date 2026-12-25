# DeviceForge SDK 开发约束

- 本仓库维护公开插件SDK、运行库、构建工具、开发指南和独立示例；不得引用DeviceForge宿主业务源码。
- 注释、项目文档和错误说明使用中文、UTF-8；协议字段及现有公开标识保持兼容。
- Rust公共依赖集中在本仓库的Cargo工作区；浏览器公共依赖通过各包package.json和根锁文件声明。
- 同一公开契约仅维护一份。宿主适配、CLI实现与运行服务仍由DeviceForge工程维护。
- 默认只运行直接相关单元及定向类型、打包验证；不例行启动宿主、访问设备或执行全量回归。
- 不覆盖其他协作者改动。提交只包含本次SDK迁移相关内容；不得写入凭据、用户配置、日志或宿主数据。
- 大型写入分批进行，资源保存到本仓库所在G盘；不启动重复MCP或遗留后台进程。

## 使用 DeviceForge MCP

- 新版 CLI 默认连接 `http://127.0.0.1:7032/mcp`（Index）。`tools/list` 应只有 `deviceforge.search` 和 `deviceforge.execute`。沿用现有连接，勿同时挂载多个模式。旧客户端直接调用原工具名用 `?mode=full`。
- 已知 ID 直接执行。看当前界面只需调用 `deviceforge.execute`，参数 `{"id":"deviceforge.ui_snapshot","arguments":{}}`。遇到多个目标才按回执选择窗口，勿逐个遍历插件。
- 连续看同一页面，把上次快照的 `revision` 放进内层 `arguments.since_revision`。收到 `unchanged` 沿用原快照，`delta` 应用 `patch`，`ok` 替换整份快照。
- 未知 ID 用 `deviceforge.search`，参数 `{"query":"关键词"}`。查插件开发指南用 `{"id":"deviceforge.get_plugin_development_guide","view":"usage"}`。需要完整参数时把 `view` 改为 `"schema"`。
- 业务输入只放在 `arguments` 内。可按需在外层传 `revision` 和 `result`。优先读 `structuredContent`，有快照时把宿主返回的 `next` 直接作为 execute 参数。写入前确认影响范围，任务提交后用 `deviceforge.get_job` 查终态，不重放写操作。
- 连接失败按返回的原因处理；不要为一次界面查询自动扫描端口、进程或源码。示例和兼容入口见 [README](README.md#使用-deviceforge-mcp)。
