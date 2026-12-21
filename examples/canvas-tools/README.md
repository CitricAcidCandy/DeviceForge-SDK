# 设备画布工具最小示例

示例只使用 `@deviceforge/plugin-sdk` 的公开类型入口，登记一个无副作用的 `command` 和一个带搜索框的 `view`。画布点在贡献数据中按公开标识序列化，因此不把 SDK 运行时代码打入插件。它不访问真机，不发送手机输入，不读取原始画面，也不依赖宿主业务源码。

## 本地构建

在仓库根目录先生成 SDK 本地包，再构建示例：

```powershell
npm run build:sdk
node examples/canvas-tools/build.ts
```

构建结果在 `examples/canvas-tools/dist/browser`。SDK 本地 tgz 在 `browser/sdk/dist/deviceforge-plugin-sdk-0.1.0.tgz`。示例包没有发布配置，`supports_mcp` 保持 `none`。

Lua 快捷指令可以复用同一个 `canvas-tools@1` 贡献。把 `kind` 设为 `command` 并引用自有命令 ID，命令收到点击时的 `DeviceCanvasSnapshot` 和输入。命令进入长任务前应通过 `canvasId` 找到当前 `DeviceCanvasAccess`，重新调用 `current()` 并检查 `signal`、`reference`、`permissions` 和所需能力。工具窗需要搜索或表单时，先用 `ui.register` 登记视图，再以 `kind: 'view'` 引用 `viewId`，把 `instance.signal` 用于视图资源清理。

旧宿主不支持精确点或 `DeviceCanvasAccess` 时，Lua 插件保留旧的顶栏入口。支持新点且至少有一个可见贡献时再撤回旧入口，避免同一功能出现两次。取点、几何、取帧、日志持续工具和选择模式本期没有 SDK 类型或运行入口。
