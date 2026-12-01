# 工程变更与验证日志

## 2026-12-01 微信分享封面与本地归档

本轮基于 v1-30 运行时重做微信分享封面，构建 `20261201-wechat-v1-31-share-cover`。共享工程构建源清单与 v1-30 一致，微信运行来源清单仅分享 JPEG 不同。共享回归的 Cocos 类型替身补齐当前宿主适配所用的 `view` 和坐标转换签名，重跑 211/211。发布状态依据[微信候选验收记录](../../platforms/wechat/docs/validation-record.md)。

12 个中间候选输出、对应 12 个 staging 目录、一个重复参考图已移出工作区，共 970,197,231 字节。旧分享图保留在同一可恢复归档。历史验收证据与现行文档引用的候选继续在项目内。 [归档入口](../archive-location.md)

## 2026-11-30 微信 v1-16 复查整改（v1-20）

基线 `b2fa714` / `20261129-wechat-v1-16`。好友榜动作区改为遍历快照、立即 inactive/detach、再排队 Cocos 节点销毁；动作闭包带代次；面板退出取消计时器并使异步会话失效。明确拒绝、超时与设置返回分流，授权超时可重试且只在当前会话发一次 `open`。开放数据域停止提取、加载和缓存 `avatarUrl`，保留昵称首字显示，符合当前隐私草稿。分享图以实际游戏经典杯分层与小料素材合成为 1000×800 首版卡片。

| 校验 | 结果 |
| --- | --- |
| 主域生命周期/授权夹具 | 6/6 通过：延迟销毁反复重试、授权首超时→第二次成功且单次 open、好友拒绝→设置授权成功、隐私拒绝→明确重试后成功、旧面板迟到回调、连续十次快速进入关闭 |
| 开放数据域回归 | 16/16 通过，新增 avatar URL 不调用图片读取断言；低分保护、回读、撤下维持通过 |
| 共享回归 | 211/211 通过；首次因测试 Cocos 类型桩缺 `removeFromParent` 声明失败，补齐测试桩后重跑通过 |
| 构建 | Creator 3.8.8 `wechatgame`；buildId `20261130-wechat-v1-20`；AppID `wx71e5cb7fdb6c766e`；ZIP 3,065,585 字节，SHA-256 `6481a1a6f05a227b65c45576399f532ce959d7a056aeb4422957a0c0436c614f`；主包 4,006,943 / 4,194,304 字节（余 187,361），classic 分包 1,006,738 字节 |
| 宿主/设备 | 待验。微信 DevTools 安装路径存在，但可用本地打开工具对候选目录报 `Path escapes project root`，先前 CLI 自动化报本地监听端口 EACCES；当前无法取得 GUI 截图/点按。双账号、分享接收端及 iOS/Android 未连接，不声称实机或拖动性能通过 |

没有设备采样证据，不改固定步、Kinematic 杯壁、手感参数、存档及插值。逐步检查和后续采样字段见[验收记录](../../platforms/wechat/docs/validation-record.md)及[拖动采样记录](../../evidence/Wechat/20261130-wechat-v1-20/drag-sampling-record.md)。没有上传、提审或发布。

## 2026-11-29 微信好友榜按参考图重做视觉

开放数据域重画整张榜单：标题下奶油面板、我的成绩卡（左黄色竖条＋大号分数）、上榜/撤下/取消三枚胶囊按钮、名次·好友·分数表头、带头像圆底的好友行、页脚状态说明、底部返回与翻页。面板高度跟随内容收紧，空榜与错误态不再留整屏空表。好友头像来自开放数据域内的 `avatarUrl`（微信 CDN），加载失败回退为昵称首字圆底。主域改为只画品牌背景、标题和底部「返回」，面板交给子域绘制，两域共用安全区数值。

同时修复开发者工具中的一处真实缺陷：`wx.authorize('scope.WxFriendInteraction')` 在不支持该 scope 的环境会直接失败，旧逻辑把能力缺失当成用户拒绝，榜单根本不打开。现在只有明确 deny/cancel 才按拒绝处理，其余交给子域读取结果兜底。

| 校验 | 结果 |
| --- | --- |
| 开放数据域夹具 | 16/16 通过，含低分保护、写入/回读、会话隔离、超时、撤下、空榜、翻页与触摸命中 |
| 隔离副本类型检查 | 通过（`typecheckExitCode=0`） |
| 宿主 UTF-8 门禁 | 通过，110 样本 / 660 次比较 / 6 种宿主模式 |
| 候选 | `20261129-wechat-v1-16`，ZIP 3,222,633 字节，SHA-256 `b006c3648bf6150fc68a031087daf6ca24a2471b3c38d1eb78a43c27a1fc7097`；主包 4,152,242 / 4,194,304 字节，分包 1,006,738 字节；213 个文件 |
| 视觉证据 | [榜单](../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/01-ranked.png) · [操作行](../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/02-menu.png) · [空榜](../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/03-empty.png) · [错误](../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/04-error.png) |

开发者工具模拟器、双好友账号和真机仍未验；模拟器的分享面板与空好友数据属于环境差异，具体见[候选验收记录](../../platforms/wechat/docs/validation-record.md)。

## 2026-11-29 微信好友榜界面精简改版

共享 `PlatformPresentation` 新增平台中立的榜单主题绘制原语；`GameRoot` 提供现有品牌背景、结果/确认面板、奶油色次按钮、返回图标和棕色文字，并在菜单启动资源中预载所需面板。微信好友榜常态只保留「返回」实体按钮；标题/背景/面板走共享主题，开放数据域绘制本人正式成绩行、好友列表、状态及行内上榜/撤下确认。保留好友榜协议、`classicRankBest` 口径和存档格式。

| 校验 | 结果 |
| --- | --- |
| 类型 / 开放数据域 | 共享 TypeScript、隔离副本 TypeScript 通过；开放数据域交互夹具 9 项通过，覆盖读取、无效值过滤、成绩行、上榜、高分不回退和撤下 |
| DevTools 模拟器 | 已确认 Windows GUI 路径 `D:\微信web开发者工具`；CLI `open` 遇到 `127.0.0.1:3799` 监听 EACCES，未导入候选。截图、菜单/结算入口、返回、授权拒绝和长屏安全区点按仍待人工 GUI 实测 |
| 候选 | `20261129-wechat-v1-12`，Creator 3.8.8 `wechatgame`，AppID `wx71e5cb7fdb6c766e`；ZIP 3,215,985 字节，SHA-256 `0b4d24a7776294323519aeeaf60e8eeaedc50e67600bf89c10f3b2dc6b30a7d6`；主包 4,126,211 / 4,194,304 字节。`v1-11` 首次类型门禁发现并修复一个实例字段引用错误，失败证据保留。详情见[候选验收记录](../../platforms/wechat/docs/validation-record.md)和[构建证据](../../evidence/Wechat/20261129-wechat-v1-12/result.json)。 |

## 2026-11-29 去除游戏内广告流程与好友榜界面交接

共享运行时不再初始化广告奖励/复活服务、不读取旧奖励状态、不展示广告或复活文案。每局两次夹出耗尽后仅显示次数用完，洒出直接正常结算；存档中的历史奖励字段保留但不再被本流程触碰，以兼容旧双槽数据。微信广告策略配置文件已从 `platforms/wechat/config/` 删除，打包隔离副本也会剔除旧策略 JSON。好友榜精简设计见 [改版说明](../../platforms/wechat/docs/friend-rank-ui-redesign.md)，素材检查结论为无需新增背景图。

| 校验 | 结果 |
| --- | --- |
| Creator / AppID / compileType | Cocos Creator 3.8.8 `wechatgame`；`wx71e5cb7fdb6c766e`；`game`，产物 `project.config.json` 已回读一致 |
| buildId / ZIP | `20261129-wechat-v1-09`；3,214,346 字节；SHA-256 `fadc3450af803864e05c8689373cdbfcbd257c4f80d4efb62823ed9b65fb9a2d` |
| 主包 / 总目录 | 4,119,401 / 4,194,304 字节；目录解压总计 5,126,139 字节 |
| 静态与宿主夹具 | 共享和隔离副本 TypeScript、开放数据域、UTF-8、构建、ZIP 与适配隔离通过；包内未发现广告策略 JSON。未自动运行微信 GUI。 |
| 开发者工具 | 用户截图证实 GUI 正在运行；自动化工具配置指向不存在的 macOS CLI 路径，未能自动导入。候选目录见 [验收记录](../../platforms/wechat/docs/validation-record.md)。体验权限和双账号真机验收仍待完成。 |

## 2026-11-29 微信首版本地候选

共享层仅增加平台中立展示/分享与可选资源包预加载入口；玩法、物理、正式成绩口径、存档协议未改。微信本端接入微信同步本地存储、同玩好友开放数据域榜单（上榜/刷新/撤下）、转发及独立 `wechatgame` 构建。经典图片留在主包，`classic` 音频分包加载失败时静音降级；首版不提供广告奖励、广告复活、内购和独立登录。转发图由现有方图素材排入 5:4 画布拟定。

| 校验 | 结果 |
| --- | --- |
| Creator / AppID / compileType | 3.8.8 `wechatgame`；`wx71e5cb7fdb6c766e`；`game`，包配置已回读 |
| buildId / 包体 | `20261129-wechat-v1-08`；ZIP 3,219,777 字节，SHA-256 `745b644a473fee481201099124bf6170664bcba700b2b07e479ee7a1ae7a801b`；主包 4,136,521 / 4,194,304 字节；总目录 5,143,259 字节 |
| 静态与回归 | 共享及隔离 TypeScript、宿主 UTF-8、微信配置和 ZIP 检查通过；既有回归 211/211、微信开放数据域夹具 7/7 |
| 待验 | 本机未发现微信开发者工具 CLI，工具打开动作未通过路径校验；体验权限未回读。双账号实机存档、榜单授权/写入/回读/撤下、转发卡打开及弱网/续局待验。详见[验收记录](../../platforms/wechat/docs/validation-record.md)与[构建证据](../../evidence/Wechat/20261129-wechat-v1-08/result.json)。 |

## 2026-11-18 文档归并

公共文档按项目、玩法设计、素材、工程和验收归类，旧版阶段手册、历史正文与原始任务单已归档。验证器和素材台账生成入口使用新路径，网页版仅按需导出到 build-artifacts。 [现行索引](../README.md) · [归档与核验](../archive-location.md#2026-11-18-文档合并) · [静态报告](../../common/research/document-validation.json)

## 2026-11-18 目录迁移

| 内容 | 当前目录 |
| --- | --- |
| 玩法框架、场景、运行资源、双槽存档 | [common/game/](../../common/game/README.md) |
| 共享文档 | [docs/](../README.md) |
| 共享原稿 | [common/assets/](../../common/assets/README.md)、common/assets2/、common/audio/ |
| TapTap 宿主适配、配置、转换扩展、构建与操作文档 | [platforms/taptap/](../../platforms/taptap/docs/README.md) |
| 抖音宿主适配、配置、构建、移植与 P2 封测文档 | [platforms/douyin/](../../platforms/douyin/docs/README.md) |
| 微信平台入口、接入合同和未完成项目 | [platforms/wechat/](../../platforms/wechat/docs/README.md) |

各平台适配的 Cocos .meta 跟随源码迁移，现有 UUID 保留。共享工程的 ActivePlatforms 默认空列表，由小游戏构建脚本在隔离副本生成目标注册。广告、榜单和存档调用由平台合同转发。TapTap 的榜单 ID 保持原值，配置移至平台目录。玩法参数、存档键与格式、原始素材保持原样。

TapTap 的 Creator 转换扩展 1.2.2 和历史构建配置从共享目录移入 TapTap 目录。只在 TapTap 隔离构建中挂载该扩展。网页版使用共享工程构建，平台功能不可用时沿用本机纪录及对应提示。

## 验证

| 校验 | 结果 |
| --- | --- |
| 共用 TypeScript、设计与类型镜像、交接脚本 | 通过 |
| 共用素材与现有玩法回归 | 素材 71 图检查通过。玩法、激励视频、排行榜适配、存档回归 211 项通过 |
| TapTap | `20261118-platform-isolation-tap-02`，Creator 构建、Tap 转换、ZIP 完整性与派生素材核对通过。 [构建证据](../../evidence/TapTap/20261118-platform-isolation-tap-02/result.json) |
| 抖音 | `20261118-platform-isolation-douyin-01`，Creator 构建和 ZIP 完整性通过，包内 AppID 与配置吻合。 [构建证据](../../evidence/Douyin/20261118-platform-isolation-douyin-01/result.json) |
| 微信接口 | 仅装入微信适配并通过类型检查。模拟存在微信全局对象时，预留适配仍返回能力不可用 |
| Web 调试预览 | Edge 393×852 实际点击排行、返回首页、开始新局并跳过教程。榜单降级文案正常，对局进入 PLAYING，小料落下，浏览器持久存档修订号为 4。控制台有 favicon 404 和 Cocos 视口相关告警。 [预览构建](../../evidence/CupAuto/20261118-platform-isolation-web-01/web/build-result.json) |
| 平台隔离 | 回读暂存工程与实际 ZIP，确认两端分别只有各自适配；Tap 榜单 ID 仅进入 Tap 包，Tap 扩展仅进入 Tap 暂存工程。 [核验结果](../../evidence/maintenance/20261118-platform-isolation/result.json) |

TapTap 首次构建在类型门禁发现降级广告错误缺少 retryable，补齐后用新的 buildId 重建通过。 [首次日志](../../evidence/TapTap/20261118-platform-isolation-tap-01/typecheck.log)

现有包体验证均在本地完成。TapTap 与抖音真机启动、续局、真实广告、真实榜单与平台审核仍待完成。微信处于接口预留阶段。

## 麻薯合成与结算

2026-11-07 至 11-08，FIX-01 将麻薯子体改为按真实杯壁几何投影。真实 Box2D 两颗芋泥合成麻薯后 +600、麻薯生成数 +1，芋泥累计数保留，tick 继续。FIX-02 检查结算摘要的 topGenerated，旧版存档可读，双槽回读记录相同 runId、最终分数及三个计数，活动局已清除。FIX-03 更新规则版本回归断言。 [构建证据](../../evidence/TapTap/20261107-docs55-fix-tap-candidate-01/result.json)

PERF-01 本地同会话对照中，超过 50 ms 的帧从 28 降到 11，update 峰值从 7.1 ms 降至 4.5 ms。PCNM00 和平台同包准入报告待核。 [性能结果](../../evidence/Docs55/perf/local-desktop-before-after.json)

## 早期迁移与平台证据

- 11-15 首次将公共工程与平台目录分层，随后构建 TapTap、抖音及 Web 候选。原迁移表、断链清单及历史状态见 [原版重构日志](../../archive/docs/20261118/58-project-restructure.md)。11-18 候选整理见 [清理与核验](../archive-location.md#2026-11-18-候选与缓存清理)。
- 经典杯排行榜回执整改的 Web 模拟验证及原始记录在 [TapTap 榜单文档](../../platforms/taptap/docs/56-classic-global-leaderboard.md)。最新未验证项见 [当前进度](current.md)。
