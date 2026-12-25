# 搜索插件入口

在已安装工作区依赖、构建好 SDK 0.4.3 和 plugin-tools 的 SDK 仓库根目录运行：

```powershell
node examples/plugin-finder/build.ts
```

src/controls.json 提供静态 featureIndex。检查搜索框 finder.query 的声明与 DOM 标注是否匹配，搜索结果列表应从自动索引排除。

使用 TSX 的插件可在构建脚本中导入 `extractControls`（同目录 extract-controls.mjs，需要 TypeScript），将 `extractControls(公开视图源码字符串, viewId)` 的结果写成 JSON，像本例一样导入为 `featureIndex`。仅处理开发者确认所有使用者可见的视图，识别静态 data-df-control-id 与 data-df-title 或 aria-label，不执行源码。不要传入权限分支、私有数据或未审阅文件；发布前审核生成的 JSON。不会自动公开跨插件锚点。

用示例 manifest.json 和 dist/browser 构建本地插件。只依赖公开类型，浏览器 apiVersion 仍为 2。

聚焦页面按 Mod+K（Windows Ctrl+K，macOS Command+K），或调用本插件的 .open 命令。输入插件名、关键词或入口标题，选择可用入口，成功定位后浮层关闭。示例不执行目标业务操作。快捷键不可用仍可用命令；缺少浮层、目录或导航时命令返回 unavailable。

[按步骤检查 MCP 状态、冲突和定位失败码](../../guides/plugin-finder.md)。opened、already_open、closed 是示例命令的结果，不是 reveal 的成功码。

无需修改 ApkTool。搜索“设备名称解析”或“应用名称解析”，分别检查 deviceforge_devices/device.name（deviceforge_devices.profiles@1）和 deviceforge_device_views/application.name（plugin.apktool_package_names.resolve）。示例只消费宿主目录，支持按包、组件和来源检索；使用原功能位置定位，不调用解析操作。
