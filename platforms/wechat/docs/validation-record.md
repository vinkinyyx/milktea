# 微信首版候选验收记录

状态以 [候选 evidence](../../../evidence/Wechat/) 中对应 buildId 的 `result.json`、日志、包清单为准。上传、提审和发布不属于本地构建授权。当前本地候选为 `20261201-wechat-v1-31-share-cover`。v1-30 是返回交互复核基线，v1-20 和 v1-16 保留作历史对照。

## 2026-12-01 分享封面候选 v1-31 与发布复核

**结论：本地候选包通过，正式发布验收尚未完成。** v1-31 的共享构建源清单与 v1-30 一致，微信平台构建来源清单的唯一变化为分享封面。Creator 重建时重新分配了音频分包的资源标识，9 个音频文件内容哈希集合一致。

| 项目 | 结果 |
| --- | --- |
| 新候选 | `20261201-wechat-v1-31-share-cover`，Creator 3.8.8 `wechatgame`，AppID `wx71e5cb7fdb6c766e` |
| 包体回读 | ZIP 3,207,934 字节，SHA-256 `993c2aeda4294098716ece6d4d73f61ebee3b7dd2a5cd71a1064b49f5f719486`；主包 4,139,321 / 4,194,304 字节，余 54,983 字节。ZIP 完整，入口、buildId 和封面已回读 |
| 新封面 | 包内 `share-card.jpg` 与素材目录一致，1000×800、212,476 字节，SHA-256 `284b9c35c2a9916cfe7f4736023a2822db21f908ae9a6ec5c4531428fd4b3473` |
| 本地回归 | 主域 9/9、开放数据域 16/16、共享 211/211。共享套件使用了补齐 `view` 和 UITransform 坐标方法类型声明的测试替身。共享及隔离副本类型检查、规则与契约镜像、71 个运行素材校验、宿主 UTF-8 门禁通过 |
| 微信开发者工具 | CLI 成功打开 v1-31，MCP 获取 404×877 菜单画面。v1-30 曾完成四次进入与返回的场景树读回 |
| 发布前待验 | 真实好友授权、双账号上榜／回读／撤下；菜单和结算发出分享后接收方看到新图并成功进入；iOS/Android 空杯及多料拖动、切后台与杀进程续局。微信后台资质、隐私指引、两项备案及该包版本审核状态未取得。按 [个人主体清单](release-checklist.md) 确认 |

[候选 ZIP](../../../build-artifacts/cocos-wechat-minigame-build/20261201-wechat-v1-31-share-cover/wechat-minigame.zip) · [可导入目录](../../../build-artifacts/cocos-wechat-minigame-build/20261201-wechat-v1-31-share-cover/wechatgame/) · [构建记录](../../../evidence/Wechat/20261201-wechat-v1-31-share-cover/result.json) · [新封面](../materials/wechat-share-card.jpg)

## v1-16 复查整改候选 v1-20

| 项目 | 结果 |
| --- | --- |
| 基线 | 提交 `b2fa714`；候选 `20261129-wechat-v1-16`；AppID `wx71e5cb7fdb6c766e` |
| 主域生命周期 | 移除销毁自循环；先停用并从动作容器 detach 旧节点，再排队 destroy；代次封锁旧动作；退出清理授权计时器并令迟到回调失效 |
| 返回交互补丁 v1-30 | 微信原生 `wx.onTouchStart/onTouchEnd/onTouchCancel` 映射到 750×1334 排行榜控件；微信运行时由宿主触摸直接处理，关闭时注销监听；共享主域输入与返回节点动作作为降级/幂等兜底。主域 9 项通过。最终候选在 DevTools 上通过场景树回读完成 3/3 次菜单→好友榜→返回，加测 1 次通过。候选包 `[wechat-minigame.zip](../../../build-artifacts/cocos-wechat-minigame-build/20261201-wechat-v1-30-native-touch/wechat-minigame.zip)`；AppID 回读正确；ZIP 3,066,665 字节，SHA-256 `ef0c2cd8df27479efb33f355308782e1ede7a738370f53bc129ca4f9a3063ab2`。模拟器画面截图存在滞后，交互结论依据运行时场景节点移除；好友榜授权/数据状态和真机触摸仍待验；见 [v1-30 记录](../../../evidence/Wechat/20261201-wechat-v1-30-native-touch/simulator-regression.md) |
| 授权状态 | 超时/临时错误不会记为拒绝；隐私和好友授权的明确拒绝都不会在重新进入时自动重复申请；显式重试/设置后按当前授权读取；每个当前面板最多发送一次 `open` |
| 好友头像 | 关闭 `avatarUrl` 提取、图片创建、加载、缓存及绘制；仍使用昵称首字。与未披露头像的隐私指引草稿一致，好友数据继续只留开放数据域 |
| 分享卡 | 1000×800（5:4）JPEG quality 92，使用游戏真实经典杯分层与小料 sprite；文案为「接小料 · 同级合成 · 挑战高分」，无「解锁五杯」。菜单和结算仍沿用同图与通用启动路径 |
| 回归 | 主域 Cocos 延迟销毁语义桩 6 项通过；开放数据域 16 项通过，追加断言 avatar URL 不会触发图片读取；共享回归 211 项通过；TypeScript、隔离构建、UTF-8 门禁通过 |
| 构建身份 | Creator 3.8.8，`wechatgame`；包内 `project.config.json` 回读 `appid: wx71e5cb7fdb6c766e`、`compileType: game` |
| buildId / 包体 | `20261130-wechat-v1-20`；ZIP 3,065,585 字节；SHA-256 `6481a1a6f05a227b65c45576399f532ce959d7a056aeb4422957a0c0436c614f`；主包 4,006,943 / 4,194,304 字节（余 187,361）；classic 分包 1,006,738 字节 |
| 分享图 | 包内 `share-card.jpg`；1000×800；83,901 字节；SHA-256 `1767e2ec4bf1f07b526e32bd231fdd354ce1051d4894685d9287db598fd54035` |
| 构建证据 | [result.json](../../../evidence/Wechat/20261130-wechat-v1-20/result.json) · [回归日志](../../../evidence/Wechat/20261130-wechat-v1-20/rank-host-regression.log) · [开放数据域日志](../../../evidence/Wechat/20261130-wechat-v1-20/open-data-regression.log) · [共享 211 项日志](../../../evidence/Wechat/20261130-wechat-v1-20/shared-regression.log) |
| 候选包 | [wechat-minigame.zip](../../../build-artifacts/cocos-wechat-minigame-build/20261130-wechat-v1-20/wechat-minigame.zip) · [可导入目录](../../../build-artifacts/cocos-wechat-minigame-build/20261130-wechat-v1-20/wechatgame/) |

### 尚未完成的宿主与设备验证

微信开发者工具服务端口为 17432；CLI 已打开 v1-20。后续 `wechat-devtools` MCP 已连接并完成一次模拟器冒烟回归：菜单及好友榜截图已保存，榜单停留于好友授权检查超时；scope 在模拟器授权设置中缺失。返回按钮可见，但刷新后模拟触摸未稳定关闭页面，故此交互待查。详细环境、坐标和截图见 [模拟器补充回归](../../../evidence/Wechat/20261130-wechat-v1-20/simulator-regression.md)。未验证空榜/好友列表、提交撤下、分享接收、续局和拖动；无体验账号、真机及接收端，双账号榜单和设备性能仍待验。

| 项目 | 状态 | 所需后续证据 |
| --- | --- | --- |
| 榜单合成页 | 待验 | 用本 ZIP/目录在 DevTools 检查菜单和结算入口、返回、无权限、空榜、有榜、长昵称、分页、确认/错误、安全区及胶囊遮挡；记录视口、sharedCanvas、SubContextView 和触点坐标链，并附同包截图 |
| 分享 | 待验 | 两个互为好友账号分别走菜单、结算，取消后核对页面/游玩状态；接收方在微信会话打开卡片，记录标题、图和实际启动 buildId |
| 物理与拖动 | 待采样 | 同 build、同规则、空杯/固定多料各三轮；DevTools、iOS、Android 逐轮记录时间线及每次存档边界。没有观测数据前不调整固定步、杯壁、手感参数或加表现插值 |
| 续局与双槽存档 | 待验 | 同包由菜单/结算往返榜单、后台切换和重新启动；确认原双槽格式、恢复语义与本机正式成绩不变 |
| 头像与隐私 | 安全降级已实现 | 真实头像持续关闭。只有游戏披露文本与微信后台声明经运营确认并发布后，才能另行启用读取；失败时仍需昵称首字回退 |

测试步骤和原始拖动数据模板见 [v1-20 回归记录](../../../evidence/Wechat/20261130-wechat-v1-20/drag-sampling-record.md)。

## 榜单视觉改造 v1-16

按用户提供的参考图重做好友榜外观，并把「开发者工具里的卡顿、分享和榜单观感」逐项核对。

| 项目 | 结果 |
| --- | --- |
| 视觉 | 奶油面板 + 我的成绩卡（黄色竖条、大号分数）、上榜/撤下/取消胶囊按钮、名次·好友·分数表头、头像圆底好友行、页脚说明、底部返回与翻页；面板高度随内容收紧，空榜/错误不留整屏空表 |
| 面板归属 | 主域只画品牌背景、标题和底部「返回」；面板与内容由开放数据域绘制，两域共用同一安全区数值，返回仍在主域（开放数据域不能向主域发消息） |
| 头像 | v1-16 曾读取开放数据域内可用的 `avatarUrl`；v1-17 已禁用 URL 提取与网络图片加载，统一绘制昵称首字圆底，直到隐私披露更新并经运营确认 |
| 授权缺陷 | `wx.authorize('scope.WxFriendInteraction')` 在不支持该 scope 的环境会失败，旧逻辑把能力缺失当成用户拒绝，榜单不会打开。现在只有明确 deny/cancel 才算拒绝，其余交给子域读取结果兜底 |
| buildId | `20261129-wechat-v1-16`，`assets/main/index.js` 回读一致 |
| AppID | `wx71e5cb7fdb6c766e`，包内 `project.config.json` 一致，`compileType: game`、竖屏、`openDataContext` |
| ZIP | 3,222,633 字节，SHA-256 `b006c3648bf6150fc68a031087daf6ca24a2471b3c38d1eb78a43c27a1fc7097`，213 个文件 |
| 主包 / 分包 | 4,152,242 / 4,194,304 字节（余量 42,062）；`classic` 音频分包 1,006,738 字节 |
| 回归 | 开放数据域夹具 16/16；隔离副本类型检查通过；宿主 UTF-8 门禁 110 样本 / 660 比较 |
| 预览 | [榜单](../../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/01-ranked.png) · [操作行](../../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/02-menu.png) · [空榜](../../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/03-empty.png) · [错误](../../../evidence/Wechat/20261129-wechat-v1-16/open-data-preview/04-error.png) |
| 汇总 | [result.json](../../../evidence/Wechat/20261129-wechat-v1-16/result.json) · [verification.json](../../../evidence/Wechat/20261129-wechat-v1-16/verification.json) |

### 开发者工具观感复核

| 现象 | 结论 | 依据 |
| --- | --- | --- |
| 模拟器里拖杯子卡 | 尚未在模拟器采到帧数据，不能确认是代码缺陷；判断以模拟器环境为主，须真机复测 | 每帧只做固定步物理、视图同步和带签名的背景校准；存档每 120 tick 触发且 250 ms 节流。同规则 Web 对照 P95 帧间隔 18 ms、跟随误差中位 8–9 DU。榜单节点在关闭时销毁、未获准时 `SubContextView` 不激活，不参与对局帧 |
| 点分享效果不如成熟小程序 | 用法与官方一致；工具里显示的是模拟分享面板 | `shareAppMessage` 省略 `path`（该参数只接独立分包），`imageUrl` 用包根相对路径，图 1000×800（5:4）。真机才会拉起微信会话选择器，接收方仍需实测 |
| 工具里榜单像没数据 | 好友榜数据只对真实微信账号和同玩好友返回，工具通常为空或报错 | 旧版还可能因 `authorize` 能力缺失停在「未授权」；v1-16 已改为不把能力缺失当拒绝，读取失败显示错误态与重试 |

真机复测建议：同一台 iOS/Android 安装 v1-16，录屏记录空杯与多料拖动、帧间隔和接触点；用两个互为好友的账号核对上榜、回读、撤下和分享接收页。

## 上一版候选 v1-15（已被 v1-16 取代）

| 项目 | 结果 |
| --- | --- |
| Creator | Cocos Creator 3.8.8，`wechatgame` |
| AppID | `wx71e5cb7fdb6c766e`，包内 `project.config.json` 回读一致 |
| buildId | `20261129-wechat-v1-15`，在 `assets/main/index.js` 回读一致 |
| ZIP SHA-256 | `cb651001c3f1d878f3717af19772b7cfa199c31070519edab4c12f07dae63632` |
| 可导入候选包 | [wechat-minigame.zip](../../../build-artifacts/cocos-wechat-minigame-build/20261129-wechat-v1-15/wechat-minigame.zip)；目录版：[wechatgame](../../../build-artifacts/cocos-wechat-minigame-build/20261129-wechat-v1-15/wechatgame/) |
| ZIP / 解压总大小 | 3,221,018 / 5,152,922 字节；213 个文件 |
| 主包 / 分包 | 4,146,184 / 1,006,738 字节；主包低于 4 MiB，余量 48,120 字节。音频分包为 `classic`，运行时只异步加载该分包，失败时静音降级。 |
| 配置 | `compileType: game`、竖屏、`openDataContext: openDataContext`；开放数据域入口与分享图均在包根回读 |
| 开放数据域 | 源码与包内 `openDataContext/index.js` SHA-256 均为 `35814ea916ad1f24d50ac45aa0b2945ac8750401d12a8eda3025f89ed94804a9` |
| 回归检查 | 类型检查通过；微信开放数据域夹具 16/16；共享 211/211；宿主 UTF-8 门禁 110 个样本 / 660 次比较通过；设计配置、客户端合同和运行素材镜像检查通过。 |
| 广告配置 | 微信包不包含广告策略或激励入口；共享存档历史字段仅格式兼容。 |
| 本地视觉证据 | [改前/改后开放数据域同尺寸对照](../../../evidence/Wechat/20261129-wechat-v1-15/open-data-preview/)；[结算页三档尺寸与长错误](../../../evidence/Wechat/20261129-wechat-v1-15/results-layout/)；[杯体拖动 GIF、前后图和读数](../../../evidence/Wechat/20261129-wechat-v1-15/web-drag/) |
| 汇总 | [verification.json](../../../evidence/Wechat/20261129-wechat-v1-15/verification.json)、[result.json](../../../evidence/Wechat/20261129-wechat-v1-15/result.json)、[package-manifest.json](../../../evidence/Wechat/20261129-wechat-v1-15/package-manifest.json) |

## 本轮整改结果

| 编号 | 状态 | 本地证据 |
| --- | --- | --- |
| WX-01 本人托管数据回包 | 已修复（本地） | 本人读取改用顶层 `KVDataList`；官方结构下已托管 300、本机 120 时提交写入次数为 0；回包形状异常时本次不写入。 |
| WX-02 单一状态与失败保留 | 已修复（本地） | 读取失败保留旧行并标「暂为上次结果」；写入被接受、回读确认、回读失败分开显示；空榜隐藏表头。 |
| WX-03 会话隔离与超时 | 已修复（本地） | 关闭后立即重开仍会发出新的好友读取；旧面板和关闭后的迟到回调被丢弃；读取 5 秒、写入 8 秒超时。 |
| WX-04 命中区与状态 | 已修复（本地） | 可见按钮与实际命中矩形同源；空态无空表头；分页有可见按钮；Cocos viewport 触摸换算通过夹具。 |
| WX-05 返回与异常清理 | 已修复（本地） | 关闭先发 `close`，随后在 `finally` 销毁节点；共享 `GameRoot` 打开榜单有同步异常回退并恢复输入拦截。 |
| WX-06 分享卡参数 | 代码已修，接收端未验 | 两处分享均省略 `path`；分享图改为包根相对路径。 |
| WX-07 杯体拖动 | Web 通过，宿主待验 | 改前 v1-12 Web 对照从 850 DU 起拖无响应、420 DU 正常；改后 375×667 从 850 DU 和 1000 DU 起拖均响应（850 DU 目标 110 DU、杯体约 109.3 DU），420/700/350 DU 响应，300 DU 不响应。首拖时 0–1 颗小料，多料阶段 6–8 颗；P95 帧间隔 18 ms，单步跟随误差中位约 8–9 DU、最大 12.6 DU；worldId 保持 1，saveRevision 随自动落料推进。无表现阶梯，未加插值。 |
| WX-08 结算布局 | Web 通过，宿主待验 | 375×667、390×844、360×800 三档状态行独立；长错误改为两行可读文案并设置 CLAMP，未遮挡操作按钮。 |

## 未验项与所需配合

1. **微信开发者工具状态**：在非交互会话中 GUI 启动后退出，CLI 服务端口未启用，未取得同包模拟器截图。需在已登录的开发者工具导入 `packageRoot`，或启用服务端口后人工导出拒绝授权、设置回流、空榜、有榜、确认、错误六种状态。
2. **两个互为好友的账号**：未取得账号，无法核对真实上榜、本人回读、低分保护、撤下和对端刷新。需两个互为微信好友的小游戏体验账号。
3. **分享接收方**：右上角菜单与结算页卡片未由接收方真实打开。需至少一个接收账号记录卡片标题、图片和打开后的入口。
4. **真机拖动与续局**：Web 对照已通过，微信开发者工具、iOS、Android 未测。开放数据域触点按 `clientX/clientY` 配合 Cocos `viewport` 换算，宿主是否二次换算未在真机确认。需安装 v1-15 的 iPhone 与 Android 手机，各记录空杯和多料拖动视频、帧数据与后台切前台续局，并抓取 viewport、Canvas 尺寸、原始触点和换算后坐标。

开发者工具模拟接口通过不能替代以上真机结果；上传、提审和发布仍需按仓库已有授权流程单独确认。

## 历史候选

`20261129-wechat-v1-12` 为本轮基线：ZIP SHA-256 `0b4d24a7776294323519aeeaf60e8eeaedc50e67600bf89c10f3b2dc6b30a7d6`，主包 4,126,211 字节，分包 1,006,738 字节。其开放数据域把本人回包当作 `data[0].KVDataList`，按官方回包会出现 300 分被 120 分覆盖、读取失败仍报已上榜、旧读取阻塞重开等问题；本轮已在新候选修复。
