# v1-28 好友榜返回触摸回归

- buildId：`20261201-wechat-v1-28-native-touch`
- AppID：`wx71e5cb7fdb6c766e`（候选 `project.config.json` 回读一致）
- ZIP：3,066,669 字节；SHA-256：`590ec1d5752a7fcad36494948bbe34086052a9e3006754729f3752de584bcc09`
- 微信开发者工具：2.02.2609250；模拟器 iPhone 17 / 微信 8.0.5 / 基础库 3.18.0。
- 实现：好友榜打开时由微信宿主 `wx.onTouchStart/onTouchEnd/onTouchCancel` 接收原始触点，按 `windowWidth` 与 Cocos visibleSize 映射到 750×1334 UI 坐标；关闭/销毁时注销监听。主域 GameRoot 在微信原生监听激活期间不重复转发输入。返回节点自身仍绑定同一幂等关闭动作。
- 回归：好友榜主域 9 项通过，包括微信触点坐标映射和关闭时解绑；typecheck、开放数据域及 SHA256 宿主门禁通过；Creator 3.8.8 `wechatgame` 构建成功，原工程无构建时改动。
- DevTools 冷启动会停留在 Cocos 启动画面；关闭并重开项目窗口后菜单可正常显示，截图见 [simulator-home.png](./simulator-home.png)。对菜单可见坐标执行 MCP `tap` 和分离的 `touchstart/touchend` 均回报 status 0，但截图未显示页面变化，因此该自动化输入未证明触摸回调真正送达小游戏。还未能通过自动化到达榜单并实测返回。
- 尚需使用 DevTools 手动触摸或真机微信确认原生触摸回调与返回闭环。未清理存档；未上传、提审或发布。
