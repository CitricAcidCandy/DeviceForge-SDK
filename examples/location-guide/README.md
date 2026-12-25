# 定位引导（SDK 0.6.0，浏览器 API v2）

在 SDK 仓库根安装工作区依赖，运行 `npm run build` 后进入本目录 `npm run build`。独立使用时按 package.json 取得对应本地包，安装后构建。按普通浏览器插件加载 manifest.json 和 dist，打开「定位引导」面板，按 Alt+Shift+L，用 Tab 依次聚焦两块区域，Esc 取消。不会自动点击、填写或提交。若快捷键冲突可改示例键位。支持 workbench v1 时也可在工作台右键选择「开始定位引导」，支持 storage v1 时状态栏显示本地启动计数。visualVersion 为 1 时启用聚光灯。旧宿主没有会话时只定位第一处，不模拟完成。

`src/index.ts` 的 `locateOnce` 是最小分支，`guide` 演示监听、条件等待、多步骤、浮层、释放。自有面板绑定仅为示范，其他插件的自动发现目标直接用目录返回的 pluginId/locationId；非授权目标可高亮，不可监听。挂载 React 时只对 mount 收到的 root 创建 React 根，返回卸载函数。取消整个流程调用 session.dispose()；暂停时 stop() 并关闭提示层，恢复时 replay() 并重建提示层，等待条件由调用方管理。
