# 微信首版候选验收记录

状态以 [候选 evidence](../../../evidence/Wechat/) 中对应 buildId 的 `result.json`、日志、包清单为准。上传、提审和发布不属于本地构建授权。最终验收以 `20261129-wechat-v1-16` 为准，v1-12 仅作为本轮整改基线。

## 榜单视觉改造 v1-16

按用户提供的参考图重做好友榜外观，并把「开发者工具里的卡顿、分享和榜单观感」逐项核对。

| 项目 | 结果 |
| --- | --- |
| 视觉 | 奶油面板 + 我的成绩卡（黄色竖条、大号分数）、上榜/撤下/取消胶囊按钮、名次·好友·分数表头、头像圆底好友行、页脚说明、底部返回与翻页；面板高度随内容收紧，空榜/错误不留整屏空表 |
| 面板归属 | 主域只画品牌背景、标题和底部「返回」；面板与内容由开放数据域绘制，两域共用同一安全区数值，返回仍在主域（开放数据域不能向主域发消息） |
| 头像 | 读取开放数据域内可用的 `avatarUrl`（微信 CDN），失败回退昵称首字圆底；昵称、身份和原始行仍不出子域 |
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
