# 《奶茶挤挤》微信小游戏首版技术设计

2026-11-29 · 开发交接稿。路径以当前仓库为准。本文定义待实施方案。

微信小游戏 AppID 为 `wx71e5cb7fdb6c766e`（项目负责人提供）。微信独立构建使用该值，并回读产物的 `project.config.json` 校验一致。

## 1. 产品范围和架构边界

首版使用 Cocos Creator 3.8.8，竖屏，个人主体。复用经典杯、本地存档和本机成绩。微信端增加同玩好友榜，以及右上角菜单和结算页的主动转发。首版关闭广告相关策略，省略独立登录、云存档、全服榜、虚拟支付、自建后端和第三方统计。好友榜使用微信现有身份，转发使用微信会话机制。

| 层 | 现有代码与改造边界 |
| --- | --- |
| 规则与模拟 | 保持 `common/config/design-baseline.json`、`common/contracts/types.ts`、工程内相应镜像，以及物理、固定步长、落料、合成、计分、奖励判定、触控映射的实现原样。后续新增玩法继续从共享工程扩展，微信构建自然取得同一版本的玩法。 |
| 存档与暂停 | 保持 `LocalSaveRepository`、`SaveCodec`、`SaveMigration`、`SaveValidator`、`HostLifecycleCoordinator` 及公共存档协议原样。微信用既有宿主绑定和 Cocos 生命周期，不开旁路。 |
| 共享展示 | 只在现有 [PlatformAdapter](../../../common/game/assets/scripts/platform/shared/PlatformAdapter.ts) 和 [GameRoot](../../../common/game/assets/scripts/presentation/GameRoot.ts) 增加平台中立的可选展示能力及调用。现有 [ClassicLeaderboardService](../../../common/game/assets/scripts/platform/shared/ClassicLeaderboard.ts) 的 `list/native` 接口继续服务原有调用者。 |
| 微信实现 | 微信 API、隐私授权交互、好友榜页面、转发行为、开放数据域、微信构建策略、构建和发布材料都由 `platforms/wechat/` 持有。所有 Cocos 脚本与导入资源的 `.meta` 随对应源文件管理。 |
| 构建 | [stage_platform_runtime.py](../../../common/tools/stage_platform_runtime.py) 已支持 `wechat`。共享工程里的 `ActivePlatforms.ts` 是空入口，构建仅在隔离副本中生成静态导入并装入微信适配。微信发布包直接来自 Creator 的 `wechatgame` 目标。 |

```mermaid
flowchart LR
  A["共享规则 / 物理 / 计分"] --> B["共享存档和 GameRoot"]
  B --> C["PlatformHost / 可选展示能力"]
  C --> D["platforms/wechat/runtime"]
  D --> E["微信存储、授权和转发"]
  D -->|"页面指令"| F["微信开放数据域"]
  F -->|"sharedCanvas 画面"| D
```

## 2. 文件归属与接线

以下为拟新增或补全位置。首次实施以文件职责验收，类名可沿用仓库约定。

| 位置（相对 `platforms/wechat/`） | 职责 |
| --- | --- |
| `runtime/index.ts` | 保持 `createPlatform` 工厂，提供微信宿主识别、存储绑定、可选展示能力。 |
| `runtime/WechatHost.ts` | 微信宿主的局部类型和能力检测，封装存储、窗口信息、API 绑定。 |
| `runtime/WechatPrivacy.ts` | 隐私提示、好友权限和拒绝处理；封装微信 API 回调及一次性结算。 |
| `runtime/WechatFriendLeaderboard.ts`、`runtime/WechatFriendRankView.ts` | 分数写入、榜单打开／刷新／撤下、面板、开放数据域画布容器。 |
| `runtime/WechatShare.ts` | 菜单与结算转发、卡片素材、监听器安装和释放。 |
| `open-data/index.js` 及同目录文件 | 独立子域 JS，读取同玩好友托管数据并绘制榜单。目录由构建脚本写入产物。 |
| `config/` | 微信公开运行配置；不放广告或复活策略文件。个人试跑参数放已忽略的 `local/` 或由脚本参数注入。 |
| `tools/build_wechat_minigame.py`、`tools/` | 微信独立打包、平台侧产物验证及必要的宿主模拟夹具。 |
| `materials/` | 微信首发图标、转发卡、实机截图、版本文案、隐私指引和提审材料源文件。证件、签章原件由主体自行保管并提交。 |
| `docs/` | 技术设计、主体上架清单和面向开发者的入口。 |

### 2.1 共享展示层只增加可选接入点

建议在 `PlatformAdapter` 增加可选的展示能力，由选中的适配器按 UI 生命周期创建。公共层只传展示容器、可上榜分数、返回回调和当前界面等必要参数。语义合同如下，类型和参数由实现阶段按 Cocos 类型落实。

| 通用能力 | 调用点及返回语义 |
| --- | --- |
| 自定义平台榜单 | `renderMenu`、`renderResults` 的现有排行按钮位置。能力存在时显示其提供的文案并打开其页面；否则继续原有 `openRanking` 路径。上下文提供只读 `rankLocalBest()` 和界面容器的持有范围。页面关闭、失效或场景销毁时释放。 |
| 可选分享动作 | `renderResults` 在本局结算成功持久化后提供一个有独立位置的转发按钮。菜单分享监听在平台展示初始化时安装一次。App/场景重复初始化保持幂等；释放时只移除本实例的监听。 |
| 展示容器 | 微信面板用单独的展示容器，避开 `GameRoot.render()` 会清空的 `uiRoot` 子树。面板阻挡底层点击，关闭后回到原菜单或结算。失败告知和重试均在微信面板内。 |

把可选合同做成现有适配器的增量，避免新增跨平台框架。共享文件中没有微信宿主探测、微信文案、好友条目类型、授权 scope 或平台 SDK import。微信好友榜通过自己的面板渲染，主域不会构造既有 `ClassicRankEntry[]` 来承载好友数据。

### 2.2 宿主、存档和生命周期

1. 微信构建只装入本端适配器。在 `matchesHost` 中检测实际宿主可用性，在 `storage()` 中用 `bindSyncStorage` 绑定 `wx.getStorageSync`、`wx.setStorageSync`、`wx.removeStorageSync`。榜单和分享分别检测，低版本缺可选能力时仍可完整游玩。
2. 同一微信 AppID 的发行更新复用原有 `milktea.p1b.local.v1` 键、双槽、校验和迁移。首次装包从空存档启动。微信、Web、TapTap 和抖音各由宿主存储隔离。读写异常沿用共享提示和恢复路径；持久化失败时无资格上榜。
3. 优先验证 Creator 生成包已把前后台切换传给 `Game.EVENT_HIDE/SHOW`，沿用现有暂停、保存和显式恢复逻辑。榜单、分享只处理自己的页面状态。若实测缺事件，先修微信构建接线并防止重复派发。显示遮挡在微信展示层解决，使用 `wx.getWindowInfo` 校验安全区，保留现有设计坐标和碰撞布局。 [微信存储](https://developers.weixin.qq.com/minigame/dev/api/storage/wx.setStorageSync.html) · [窗口 API](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getWindowInfo.html) · [Cocos 微信构建](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)

## 3. 好友榜实现

### 3.1 入口与成绩资格

- 菜单和结算页叫「好友排行」。用户可以查看好友成绩，即使自己暂无可上榜纪录。有纪录时在「我的成绩」行内选择上榜并二次确认后写入；视觉上不增加独立上榜按钮。
- 分数唯一入口是 `GameRoot.rankLocalBest()` 读取的 `profile.classicRankBest`。它已由 `commitResult()` 约束到当前规则版、持久化、非调试、经典标准局、`CUP_FULL/SPILLED` 正常终局。沿用其正安全整数检查。HUD 纪录 `bestScoresByRules` 可能计入未完局，不用于好友榜。
- 按当前规则版使用固定客户端键，例如 `milktea.classic.standard.<rulesVersion>`。值用十进制整数字符串，读取时验证范围及格式；旧规则键和辅助局成绩不参与当前榜。此键是游戏内好友榜约定，首版不申请微信搜索、社交组件或服务通知榜单。
- 开放数据域用 `wx.getUserCloudStorage` 读取本人已上榜分，读取成功后再调用 `wx.setUserCloudStorage` 写入较高成绩。确认上榜时主域只发本人候选分。读取失败时展示状态并保留既有榜上成绩。比较、写入和撤下在同一子域会话串行执行，托管接口的读写组合没有跨设备原子比较保证，双设备并发结果以重读为准。
- 上榜和撤下都防连点，并通过「我的成绩」行内操作。同一面板只受当前请求结果影响。撤下操作经行内确认后用 `wx.removeUserCloudStorage` 移除当前榜在微信托管的分数，保留本机纪录。用户撤回授权后的撤下和数据权利请求应在隐私指引中说明，保留联系途径。后续切换榜单规则时，应提供对历史已上传键的撤下路径。 [微信排行榜](https://developers.weixin.qq.com/minigame/dev/guide/open-ability/ranklist) · [读取本人托管数据](https://developers.weixin.qq.com/minigame/dev/api/open-api/data/wx.getUserCloudStorage.html) · [移除托管数据](https://developers.weixin.qq.com/minigame/dev/api/open-api/data/wx.removeUserCloudStorage.html)

### 3.2 隐私和开放数据域

1. 在微信公众平台声明「微信朋友关系」及成绩的使用目的、展示范围、撤下方式和联系途径。游戏侧首选平台隐私弹窗能力；如使用自定义弹窗，在微信适配层注册 `wx.onNeedPrivacyAuthorization`、提供指引查看入口并按官方约定完成同意或拒绝回执。注册与授权提示按当前基础库和后台能力验收。
2. 玩家主动打开好友榜后再请求所需权限。`wx.getFriendCloudStorage` 需要 `scope.WxFriendInteraction`。隐私声明同意和好友互动授权分别检查。被拒绝时展示本机成绩及返回入口；重试由用户点击触发。排行榜能力不可用、请求失败、等待超时、好友无成绩使用不同状态。
3. `game.json` 的 `openDataContext` 指向发行包内子域目录，入口是该目录的 `index.js`。主域使用 `wx.getOpenDataContext().postMessage()`，子域监听 `wx.onMessage`。业务消息携带命名空间 `milktea.friend-rank`、协议版本 `1`、面板编号和动作 `open`、`refresh`、`submit`、`remove` 或 `close`。`open` 传规则版，`submit` 传本人候选分，其余动作沿用已开启面板的规则版。子域核对协议版本、面板编号和动作字段，再执行对应操作。Cocos 画布尺寸消息按引擎协议识别。
4. 子域调用 `wx.getFriendCloudStorage` 和 `wx.getUserCloudStorage`，只在子域校验数据、按分数降序排列并绘制「我的成绩」行及好友成绩到 `sharedCanvas`。主域只传本人正式成绩数值，不接收或保存好友条目。用 Cocos `SubContextView` 在微信客户端的实际安全区域内呈现。缺昵称用通用显示名，同分并列；首版可按容器容量分页，避免榜单裁切。好友标识、昵称、关系链及原始行不回传主域，不写本地存档或日志。
5. 权限拒绝、空榜和错误以主域固定状态文字及子域画布状态显示；主域始终只有「返回」按钮。再次打开页面由玩家主动触发新一轮权限检查和读取。当面板退出时停画布更新、释放视图和输入拦截。子域递增请求代数，旧回调跳过渲染，防止关页后恢复旧榜单。 [微信隐私](https://developers.weixin.qq.com/minigame/introduction/guide/privacy.html) · [好友授权 API](https://developers.weixin.qq.com/minigame/dev/api/open-api/data/wx.getFriendCloudStorage.html) · [微信开放数据域](https://developers.weixin.qq.com/minigame/dev/guide/open-ability/opendata/basic) · [Cocos 开放数据域](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/build-open-data-context.html)

## 4. 分享、构建和交付

1. **分享**。右上角菜单由 `wx.showShareMenu` 和 `wx.onShareAppMessage` 配置，结算页按钮用 `wx.shareAppMessage`。先复用现有游戏美术拟定 5:4 通用转发图和中文文案，功能可用平台默认卡验证；若采用后台审核图，由管理员在「游戏能力地图 → 运营素材管理 → 分享图片」提交后提供核准的图 ID 和 URL。首版卡片直接打开游戏，路由无玩家标识、分数或好友信息。取消分享后能继续操作，分享无奖励。 [微信转发](https://developers.weixin.qq.com/minigame/dev/guide/open-ability/share/share)
2. **微信独立构建**。仿照现有 [抖音构建脚本](../../douyin/tools/build_douyin_minigame.py) 的隔离步骤和证据结构，复用通用 staging、资源准备和可适用的发布清理工具。以新的 `buildId` 创建目录，复制 `common/game`，装入微信 runtime；副本不包含广告策略配置，游戏中不提供广告奖励或复活入口。使用 Creator 3.8.8 `wechatgame` 构建并保持项目现有 2D 物理后端；应用竖屏、微信小游戏 AppID、发行版配置。开放数据域按团队选定的模板或产物装配步骤放入输出目录，用 JSON 结构化更新 `game.json`，校验入口和资源引用。
3. **产物**。输出目录建议 `build-artifacts/wechat/<buildId>/`，包含可以直接导入微信开发者工具的目录、可留存的 ZIP、主包／分包大小、清单、SHA-256 和构建证明。微信源目录按第 2 节维护。先用本地分包和资源裁剪解决体积，主包、分包和总包以当前微信开发者工具上传校验为准。如果必须使用远程资源，先确认域名、备案和合法下载域名，再增加 CDN；脚本继续随包发布。 [Cocos 微信构建选项](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html) · [微信网络与域名](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/network)
4. **包校验**。检查 `game.js`、`game.json`、`project.config.json`、`compileType`、实际 AppID、`openDataContext/index.js`、微信配置和分享素材引用。拒绝正式包使用测试占位 AppID。检查仅装入微信适配，包内没有其他平台运行时、广告模拟器、调试夹具、密钥或身份材料。保存包构建标识，真机验收与提审使用同一候选。
5. **工程验证**。运行共享工程类型检查、[现有回归入口](../../../common/tools/README.md) 及隔离副本检查。对微信实际发布副本执行类型检查和宿主 UTF-8 检查。用模拟宿主覆盖存储异常、授权拒绝、榜单空态、重复及过期回调、分享缺能力，用开发者工具确认包可导入。现有通用回归结果和模拟 API 不替代微信真机回读。

## 5. 最小验收矩阵

| 验收 | 操作与通过条件 | 依赖 |
| --- | --- | --- |
| A1 共享边界 | 检查 diff 和暂存清单；公共玩法、参数、存档协议与旧版一致；Web、TapTap、抖音的展示默认路径仍走既有入口。 | 无账号依赖 |
| A2 存档与交互 | iOS／Android 首装开局、结算、重玩；切后台再回前台按既有方式续局，杀进程重进读回真实进度；弱网仍可开局。检查主流长屏、刘海、触控和音频。 | 微信 AppID、体验权限、两类设备 |
| A3 榜单与授权 | 双微信好友账号均完成合规标准局。分别提交不同分数，在两端读回分数和排序；验证无纪录可查看、拒绝、无数据、离线、相同分数及关闭时回调。验证撤下后好友刷新，确认本机档案仍可续局。 | 两个互为好友的体验账号、隐私指引和权限 |
| A4 分享 | 测右上角、结算入口和取消。接收方在微信对话打开卡片，进入同一个小游戏，文案、图片、启动路径正确。 | 测试账号；正式图片如走后台审核需图 ID 和 URL |
| A5 发布包 | 同一候选的 buildId、SHA-256、后台版本和真机回读可对应；真实包不显示广告入口或登录门槛，截图和隐私披露与包一致。 | 注册、资质、备案及体验权限 |

实施顺序是宿主和存档 → 独立包 → 平台展示挂点 → 好友榜与分享 → 真机回读与提审材料。正式 AppID、备案、资质和发布步骤见 [个人主体上架清单](release-checklist.md)。

