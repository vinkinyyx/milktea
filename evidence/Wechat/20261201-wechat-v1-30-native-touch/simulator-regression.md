# v1-30 返回交互最终候选回归

- buildId：`20261201-wechat-v1-30-native-touch`
- AppID：`wx71e5cb7fdb6c766e`（候选 `project.config.json` 回读一致）
- ZIP：3,066,665 字节；SHA-256：`ef0c2cd8df27479efb33f355308782e1ede7a738370f53bc129ca4f9a3063ab2`
- Creator 3.8.8，`wechatgame`。typecheck、开放数据域回归、好友榜主域回归及 SHA256 host gate 均通过；构建时原共享工程无源文件变更。
- 微信开发者工具 2.02.2609250，模拟器 iPhone 17 / 微信 8.0.5 / 基础库 3.18.0。首页截图见 [simulator-home.png](./simulator-home.png)。冷启动首轮编译较慢，重开项目后菜单正常。
- 最终候选以独立 `touchstart` + `touchend` 自动化操作完成 3 轮「好友排行进入 → 返回关闭」。每轮在操作后立即通过 `cc.director.getScene()` 回读 BootRoot 的 FriendRankPanel 节点：进入时存在，点击返回后不存在；3/3 轮成功。第 4 次独立进入和返回也通过。
- DevTools 截图捕获有时滞后于运行时场景树，因此交互验收依据场景节点回读；榜单视图文字/子域截图未形成最终 build 的可靠证据。本次只验证进入和返回；授权状态仍显示检查暂未完成，空榜、有榜、提交/撤下、双好友成绩和分享接收仍需真实权限/账号验收。
- 不清理存档缓存，不上传、提审或发布。
