# DeviceForge 插件 SDK

当前交付为 `@deviceforge/plugin-sdk@0.6.0` 的本地 TGZ 包，公开上下文保持 SDK v2。本包尚未发布到 npm registry；不要把包名当作可在线下载的发行地址。

取得实际交付的 `deviceforge-plugin-sdk-0.6.0.tgz` 后，在自己的独立插件工程执行：

```powershell
npm install --save-dev ./deviceforge-plugin-sdk-0.6.0.tgz
```

### 定位会话 v1

已有插件不用升级。`navigation.reveal`、`createLink`、`revealLink` 保持旧签名；默认描边直到移入目标、Esc、被替换或卸载。仅需一次短提示时可在新会话用 `highlight({duration:1500})`。先检测 `nav.sessionVersion === 1 && typeof nav.locate === 'function'`；没有则只调用一次旧 `reveal`，不可轮询模拟动画。

`locate` 返回会话，不自动执行目标操作。`highlight` 替换配置，`update` 浅合并并重播，`replay` 重播，`stop` 只停止高亮，`dispose` 连同事件和浮层释放。`signal` 在替换、取消、卸载或持续丢失时中止。`geometry()`、`on()` 和 `overlay()` 需要 `session.authorized`；可由本人访问、由公开锚点所有者用 `grantTarget(locationId, consumerPluginId)` 授权，或在用户明确操作时通过 `permissions.request({capability:"navigation.geometry",scope:{pluginId,locationId}})` 对公开目标申请。前者由授权者调用返回的释放函数撤销，后者可在插件定位权限面板或通过 `permissions.revoke` 撤销。`overlays.anchorVersion === 1` 时也可经同作用域 `overlays.anchor(session, options)` 创建非模态层。仅在分配的根内渲染，返回清理函数。详见包内 `lib/location.d.ts` 和独立仓库 `examples/location-guide`。

使用 `context.extensions?.surfaces` 前检查实际宿主的 `features`。`surface.layouts@1` 支持 `toolbar`、`menu`、`inline`、`tabs`、`overlay`。扩展区域由所属插件定义，其他插件通过 `contribute` 注册动作或视图。

包已包含 ESM 和 `.d.ts`，不需要宿主源码、宿主构建工具或宿主生成器。离线环境先准备 `peerDependencies` 中明确列出的类型配套依赖；不要使用 `--legacy-peer-deps` 隐藏缺失依赖后把类型检查失败归因于 SDK。

```typescript
import type { HostContext, WebPlugin, PointRef } from '@deviceforge/plugin-sdk';
import { isJsonValue } from '@deviceforge/plugin-sdk/json';

const point: PointRef = { id: 'sample.tools', version: '1' };

export default {
  id: 'sample', version: '1.0.0', apiVersion: 2, panels: [],
  async activate(context: HostContext) {
    const points = context.extensions?.points;
    if (!points) throw new Error('当前宿主未提供开放扩展点');
    points.define({ ...point, title: '插件工具' });
    points.contribute({ id: 'sample.action', point, data: { title: '运行检查' } });
  },
} satisfies WebPlugin;
```

主入口导出公开上下文、扩展点、工作区、通信与数据源契约；`json` 子入口提供运行时 JSON 守卫。`HostError`、槽位标识辅助函数及 `hostUi()` 为轻量 ESM 辅助，不内联 React、Cordis 或宿主实现。`hostUi()` 只读取运行宿主已经提供的界面套件，在普通网页或 Node 环境调用会明确报错。

主入口同时提供 `ApiError`、`JobFailure`、`JobWaitFailure` 和 `readHostError()`。宿主与业务包复用同一错误定义；`ApiError` 保留 `(kind, code, message, status, logId, retryAfter)` 顺序，与 `HostError` 的日志参数位置不同。跨窗口或独立 SDK 副本不能只靠 `instanceof`：用 `readHostError(unknown)` 提取经过检查的公开字段，未知或不可读取的异常返回 `null`，不猜日志。任务错误保留原票据、提交日志及等待原因，不查询任务、不自动重放。

完整 UI 声明引用 React、Radix 和 clsx 的公开类型，包元数据列出相应配套依赖。这些声明依赖不能被偷偷改成宽泛对象；它们也不表示浏览器插件应再打包一份 React。插件构建时将 `react`、`react-dom`、JSX 运行时及 `deviceforge-host` 保留为 external，由宿主提供同一实例。

`extensions.points`、`ui`、`transport` 与 `data` 是 SDK v2 的可选能力，须先检查存在。跨端调用仍有取消、断线和结果未知；本包只提供契约，不在插件中创建另一套运行时、任务执行器或内置 Agent。

可选 `onCleanup` 为已经归属的外部资源提供限时释放回调。`CleanupContext` 只含独立 `signal`、绝对 `deadline` 与可选 `transport.request`；普通请求仍随所属作用域撤销。清理回调返回或超时后入口失效，不可保存后继续调用，也不可借它派发新业务或重放未知写入。调用方按具体资源契约核对释放终态；手动释放和自动卸载共享一次回调，旧失败不封锁独立新操作。

`ui.mount` 另为可选的渲染方法，纯工作区模型可以不提供。外壳插件检查后调用 `await ui.mount(instanceId,target,signal)`，把返回的 `Dispose` 纳入自身清理；该句柄只释放本次挂载，旧句柄不影响新代视图。调用方或提供者撤销会收敛本次挂载，挂载不自动重放业务写入。

数据源可声明 `persistence: 'memory' | 'persistent'`，分别表示内存保存和由提供者负责持久保存；省略表示未声明，不能据此猜测保存方式，也不能把 `applyPolicy: 'immediate'` 当作已经持久保存。

需要再次打包本交付目录时，可以使用标准 `npm pack --ignore-scripts`；本目录没有依赖宿主路径的安装、构建或发布脚本。宿主维护者生成新 SDK 的流程与插件开发流程分开，公开 MCP 指南提供后续能力与生命周期说明。

## 跨插件功能定位

公开控件可用 publicAnchor: true 与 sources 声明贡献点或操作来源。宿主按实际贡献或已加载的操作元数据关联功能，增强插件无需改包。搜索方使用目录位置的 pluginId 和 locationId 定位，不执行操作。

## 配套的清单纯规则包

`@deviceforge/plugin-manifest` 是CLI单独维护和发行的纯规则包，不属于本SDK主包，也不由本仓库的`pack:browser`生成。它公开清单规范化、市场资料、组件身份包装、发布与依赖纯规则，只依赖`semver@7.8.5`。确需直接消费规则的工程，应通过CLI的实际发行渠道取得该包；不能以本地残留文件或包名推断下载位置。

普通插件工程维护一份`manifest.json`并调用配套CLI打包即可，无须另外安装这份规则包。SDK TGZ和清单规则包均不是可导入市场的业务插件包。

## 0.6.0 开放能力

HostContext 新增可选的 permissions、capabilities、storage、windows、workbench。每项独立探测 version === 1 和对应方法。旧调用方和被定位插件不需要升级。不要通过 CLI 或宿主版本推断支持。用户主动申请定位权限，拒绝时保留普通指示；持久化仅用于非敏感偏好。能力提供者声明 JSON 契约，多提供者需消歧；窗口定位不转交 DOM。详见 examples/location-guide。