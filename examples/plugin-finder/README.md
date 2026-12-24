# 搜索插件入口

在示例目录使用 Node.js >=22.18 运行：

```powershell
npm install
npm run build
```

用示例 manifest.json 和 dist/browser 构建本地插件。只依赖公开类型，浏览器 apiVersion 仍为 2。

聚焦页面按 Mod+K（Windows Ctrl+K，macOS Command+K），或调用本插件的 .open 命令。输入插件名、关键词或入口标题，选择可用入口，成功定位后浮层关闭。示例不执行目标业务操作。快捷键不可用仍可用命令；缺少浮层、目录或导航时命令返回 unavailable。

[按步骤检查 MCP 状态、冲突和定位失败码](../../guides/plugin-finder.md)。opened、already_open、closed 是示例命令的结果，不是 reveal 的成功码。
