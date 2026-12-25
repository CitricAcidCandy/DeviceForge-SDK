# 搜索插件入口

在已安装工作区依赖、构建好 SDK 0.4.2 和 plugin-tools 的 SDK 仓库根目录运行：

```powershell
node examples/plugin-finder/build.ts
```

用示例 manifest.json 和 dist/browser 构建本地插件。只依赖公开类型，浏览器 apiVersion 仍为 2。

聚焦页面按 Mod+K（Windows Ctrl+K，macOS Command+K），或调用本插件的 .open 命令。输入插件名、关键词或入口标题，选择可用入口，成功定位后浮层关闭。示例不执行目标业务操作。快捷键不可用仍可用命令；缺少浮层、目录或导航时命令返回 unavailable。

[按步骤检查 MCP 状态、冲突和定位失败码](../../guides/plugin-finder.md)。opened、already_open、closed 是示例命令的结果，不是 reveal 的成功码。

无需修改 ApkTool。搜索“设备名称解析”或“应用名称解析”，分别检查 deviceforge_devices/device.name（deviceforge_devices.profiles@1）和 deviceforge_device_views/application.name（plugin.apktool_package_names.resolve）。示例只消费宿主目录，支持按包、组件和来源检索；使用原功能位置定位，不调用解析操作。
