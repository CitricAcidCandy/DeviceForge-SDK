# 共享配置：模拟设备资料与应用映射

Node.js 22+，无需安装依赖。在本目录执行 `node --test tests/example.test.mjs`。纯离线测试启动协议 1 子进程，浏览器侧使用模拟上下文和最小 DOM。清单集成用例使用相邻 DeviceForge 工程的 CLI core；独立复制后可设置 DEVICEFORGE_AUTHORING_CORE 指向其 index.mjs，否则缺失时仅跳过该项。运行插件不依赖宿主源码。

通过开发清单加载两组件，服务器调用 `profiles`，输入 `{}`。宿主注入快照路径；不提供也可返回模拟资料。市场两份原文可分别使用 `{"profiles":[{"serial":"demo-01","label":"模拟平板"}]}`、`{"packages":{"org.example.demo":"模拟应用"}}`。

浏览器激活时注册表格并订阅两项。业务 UI 可绑定 connect 返回的 state、setVisible、reset 和 refresh；个人只改 tabVisible。表格用于团队草稿，不能用个人覆盖修改 profiles。发布仅演示显式调用：选择同源最新 fetchVersion 结果作为 base，确认草稿和更高版本后临时传入授权令牌；冲突时人工比较 base、draft、remote，不能盲重试。测试不会访问市场或真实发布。
