# 经典杯全服排行榜

当前榜单 ID 的唯一配置为 [config/runtime.json](../config/runtime.json) 的 leaderboardId，构建时写入目标暂存工程。下文所列共用规则 JSON 路径为迁移前的历史记录。

## 1. 目标与范围

《奶茶挤挤》继续采用 Cocos Creator 3.8.8 与 TapTap 普通小游戏路线。经典杯可以离线游玩和结算，玩家主动查看榜单或确认上榜时才访问 TapTap 排行榜。榜单和账号身份由平台提供，客户端直接使用小游戏排行榜 API。普通小游戏正式上架前在 TapTap 办理小游戏前置备案。此功能仅调用平台内置能力，无需为榜单另购域名、接入云引擎或部署自建服务。 [TapTap 小游戏前置备案](https://developer.taptap.cn/minigameapidoc/quick-start/guide/pre-filing/) · [TapTap 排行榜接入指南](https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/leaderboard-tutorial/)

首版交付一张经典杯标准局公开永久榜。好友榜、周期榜、其他杯型、助力分榜、奖励、云存档与服务端回放验分均在本版范围之外。

## 2. 排名和资格规则

| 项目 | 规则 |
| --- | --- |
| 指标 | 单局正式结算总分，正整数。平台按分数降序排列，保留每个 TapTap 账号的最高分。 |
| 周期 | 永久榜。平台返回的名次、显示名次及顺序直接展示，同分顺序以平台实测结果为准。 |
| 合格对局 | 当前规则版本、`classic` 模式与关卡、`standard` 对局、自然结束（`CUP_FULL` / `SPILLED`）、且结算已成功持久化。使用基础夹出仍是标准局。 |
| 助力与退出 | 广告奖励夹出实际用掉、或复活成功后，现有引擎会把该局记为 `assisted`。此类成绩继续保留在现有本地纪录。主动放弃、异常结束、调试存档、仅内存局以及零分均没有上榜资格。 |
| 规则版本 | 本机候选附带 `rulesVersion`。当前版本为 `design-v0.8-cup-relief-01`。更改计分、杯型等影响可比性的规则时，创建新榜单并同时替换榜单 ID 和规则版本。 |
| 既有档案 | 旧档可继续读取。此功能生效后的合格结算开始累计可上榜纪录。旧个人纪录可能含对局检查点或未自然结束的成绩，继续用于原有的本地展示。 |

## 3. 玩家流程与界面

| 场景 | 行为 |
| --- | --- |
| 入口 | 首页底部「全服排行」随时可打开。结算页等当前局保存成功后提供同一入口。返回按钮回到原入口页面。 |
| 榜单页面 | 复用项目的奶茶色面板和按钮。顶部展示本机可上榜纪录及规则，中间最多 10 条平台榜单，底部展示当前 TapTap 账号的全服名次和榜上分数。前 10 和我的成绩分别请求，一方失败时另一方仍可展示。 |
| 主动上榜 | 点击「提交成绩」后展示具体分数，并提示公开昵称、分数和名次。只有再点击「确认上榜」才提交。本机纪录会提交给当前登录的 TapTap 账号，共用设备时请在确认前核对账号。 |
| 确认结果 | 平台回执需要含本榜 ID，且返回分数至少等于所提交分数。回执确认后显示「成绩已提交」，重新读取前 10 和我的名次。读榜失败时分别显示错误，可以手动刷新。 |
| 断网及故障 | 继续本地结算。打开榜单时显示加载状态；超时或调用失败后可返回、刷新或手动重试提交。没有自动补传或定时轮询。 |
| 暂未配置 | 榜单 ID 为空时显示「全服排行榜尚未开放」，页面仍可查看本机可上榜纪录。ID 已配置但宿主缺少排行榜接口时，引导玩家在支持的 TapTap 客户端打开。 |

### 流程图

```mermaid
flowchart TD
  A[经典杯开局] --> B[本地自然结束并结算]
  B --> C[原子写入结算与符合规则的本机最高分]
  C --> D[玩家从结算页打开全服排行]
  M[玩家从首页打开全服排行] --> E[读取公开前十和我的排名]
  D --> E
  E --> F[玩家查看本机纪录]
  F --> G[玩家选择提交并确认公开信息]
  G --> H[TapTap 保留当前账号最高分]
  H --> E
```

## 4. 实现与数据边界

- `GameRoot.commitResult` 复用现有存档事务，将 `LocalProfile.classicRankBest` 与 `lastResult` 一起提交。周期检查点继续更新既有个人纪录。仅当当前规则版本的合格分数变高时才更新可上榜纪录。普通局结算完全走原有本地路径。
- `LocalProfile.classicRankBest` 是可选字段，保存 `{ rulesVersion, score }`。存档版本沿用 v3，校验允许旧档没有该字段。新档写入此字段后，回退到更早且严格限制档案字段的包体前需要处理存档兼容性。
- `TapClassicLeaderboard` 封装 `tap.getLeaderboardManager()`，读取公开榜 `loadLeaderboardScores`、当前账号 `loadCurrentPlayerLeaderboardScore`，确认时通过 `submitScores` 提交一个整数分数。业务界面只接收昵称、分数和名次，响应中的 Open ID、Union ID 和头像不进入游戏存档或排行榜 UI。 [小游戏排行榜管理器](https://developer.taptap.cn/minigameapidoc/dev/api/open-api/leaderboard/LeaderboardManager/)
- 官方 API 详情将个人成绩定义在 `currentUserScore`，将提交结果定义在 `results[].leaderboardId` 和 `results[].scoreResult.rawScore`。现有客户端的个人成绩兼容解析可保留。提交回执的宽松解析在复验中发现误报，按第 7 节整改。 [个人成绩接口](https://developer.taptap.cn/minigameapidoc/dev/api/open-api/leaderboard/LeaderboardManager.loadCurrentPlayerLeaderboardScore/) · [提交成绩接口](https://developer.taptap.cn/minigameapidoc/dev/api/open-api/leaderboard/LeaderboardManager.submitScores/)
- 单次请求最多等待 8 秒。排行页面实例拥有自己的请求结果，退出页面或销毁场景后，迟到的回调不会更新新页面。提交在途时拦截重复确认。超时后的手动重试依赖平台「保留历史最高分」的幂等结果，即使前一次后来送达也不会将成绩累加。
- 本地成绩是设备存档中的记录，玩家可将它提交给当前平台账号。本版依靠客户端资格过滤和平台榜单规则，客户端上报不能作为可独立验证的比赛成绩。当前用途为休闲榜。

## 5. TapTap 开发者中心配置

1. 在正确的《奶茶挤挤》游戏下进入「游戏服务 → 游戏排行」，创建「经典杯 · 全服最高分」。排序设为降序，重置周期设为永久，计算设为「保留历史最高分」，分数格式选整数。若配置分数范围，应覆盖正常对局成绩并用真机实测核对。先使用测试白名单，仅加入指定测试账号。 [TapTap 排行榜接入指南](https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/leaderboard-tutorial/)
2. 复制该榜单的客户端 ID，填入 `common/config/design-baseline.json` 的 `tap_leaderboard_id`，同步到 `common/game/assets/resources/config/design-baseline.json`。当前已配置 `asc4ebjuhpg4o14oyw`。
3. 在小游戏隐私保护指引说明排行榜使用玩家昵称、成绩和排名，写明提交后其他玩家可见，并提供适用的隐私请求处理方式。游戏内每次主动上榜单独确认。正式上架走 TapTap 小游戏前置备案及平台版本审核。 [TapTap 小游戏行为规范](https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/behavior-standards/) · [个人信息保护法](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)
4. 使用新 buildId 打包，核对 ZIP 的 SHA256、平台包体 ID 与真机 buildId。使用至少两个白名单账号测完下表，再决定公开范围。测试分数与正式榜应隔离，公开榜可以另建新榜，正式包使用其真实 ID。创建、改可见范围、上传包体及发布均以用户确认的具体动作和范围执行。

## 6. 验收

| 编号 | 操作 | 预期 |
| --- | --- | --- |
| RANK-01 | 在没有榜单 ID 的构建中打开首页入口、返回、开始游戏；测试完成结算后打开入口 | 显示尚未开放；首页及结算页返回正确；开始、结算与本地保存可用。 |
| RANK-02 | 使用有历史记录的旧档，再完成一次正分标准局；刷新后回读存档 | 旧档可读；新合格成绩跟随 `lastResult` 原子落盘。再打一局较低分，保留之前的高分。 |
| RANK-03 | 分别完成标准局、广告夹出或复活的辅助局、主动退出、仅内存局；模拟结算写入失败后重试 | 只有成功持久化的正分标准局自然结算更新纪录。写入失败后可以重试，榜单不提前显示未保存的新纪录。 |
| RANK-04 | 白名单账号 A 完成标准局，在确认页先取消，再确认 | 取消不发送成绩。确认后读回账号 A 的真实成绩和名次，前 10 与平台榜一致。 |
| RANK-05 | 账号 A 提交更低分；账号 B 提交更高分；检查两个账号的榜单 | A 的最高分不下降；B 按真实分数排序；各账号的「我的排名」对应当前账号。 |
| RANK-06 | 断网完成对局、重启游戏，再联网手动上榜；模拟请求延迟、连续点击、提交后立即返回 | 断网时本地纪录可回读。联网后可提交。超时可重试，在途只提交一次，旧页面回调不覆盖后来页面。 |
| RANK-07 | 用缺失或错误 ID、低版本宿主、非白名单账号访问；分别模拟仅前十或仅个人排行读取失败 | 显示对应降级状态。能读到的一侧仍可查看，平台失败不写入成功提示。 |
| RANK-08 | 核对同分显示与规则版本切换 | 同分名次按平台回读核对；新版换榜，旧规则本地成绩不提交到新版榜。 |

验证证据分层记录。TypeScript、配置镜像和项目回归用于检查本地实现。Cocos Web 预览可以用注入的 Tap API 模拟响应验证界面与异步行为。真实 TapTap 白名单成绩、排名、登录及断网宿主行为以同一构建的真机回读为准。官方文档于 2026-11-08 复核，页面未标注具体修订版本。

本次本地结果（第二轮，buildId `20261108-classic-leaderboard-web-02`）。TypeScript 0 错误；config/contract 镜像逐字节一致；`verify_runtime_art.py` PASS（71 图）；现有存档与玩法回归 **207 项通过**。Cocos Web 调试构建在 393 × 852 视口完成 **27 项 UI 断言全部通过**：RANK-01 无榜单 ID（首页入口、返回、本机纪录区域、不显示提交/刷新）；RANK-07 宿主缺少排行榜接口、空榜、未上榜账号、前十单侧失败仍显示个人名次；RANK-02 旧档可读、321 分可上榜纪录重载回读；RANK-04 首页入口、前十顺序、直接返回结构的我的排名、确认页分数与公开昵称/名次提示、取消不上报、确认上报一次、回执后重新查询；RANK-06 在途重复点击只上报一次、上报失败后手动重试、8 秒超时后按钮恢复、离开页面后的迟到回调隔离；RANK-08 旧规则纪录不进入新版榜。证据：[ui-verification.json](../../../output/playwright/20261108-classic-leaderboard-web-02/ui-verification.json)、[rank-list.png](../../../output/playwright/20261108-classic-leaderboard-web-02/rank-list.png)、[rank-confirm.png](../../../output/playwright/20261108-classic-leaderboard-web-02/rank-confirm.png)、[rank-timeout.png](../../../output/playwright/20261108-classic-leaderboard-web-02/rank-timeout.png)。模拟阶段仅在包内 config 中临时把 `tap_leaderboard_id` 替换为 `mock-classic-global-01` 并注入 Tap API，测试后已还原为 `null`。真实榜单 ID、白名单双账号真机回读（RANK-04/05/06/08 的平台侧）待完成。

本次本地结果（第三轮，buildId `20261108-classic-leaderboard-web-03`）。先在 web-02 旧构建上复现缺陷：他榜单条回执、仅顶层分数、本榜缺 ID 同层分数、数字字符串四种非法回执均被接受并显示「成绩已提交。」，同时触发前十与个人名次重查。证据：[repro-bug-receipts.json](../../../output/playwright/20261108-classic-leaderboard-web-02/repro-bug-receipts.json)。整改后重新构建 web-03（`WEB_CANDIDATE_BUILD_PASS`，typecheck 0，`outputBytes` 23674651，`indexHtmlSha256` `3ba9d9a2…0f6d21c5`）。同一注入式 Tap API 套件运行 **39 项断言全部通过**，其中新增 RANK-FIX-01 正反向 11 条：本榜 500 分回执视为成功并重查；他榜单条、仅顶层分数、缺 ID、重复匹配、缺 `rawScore`、同层 `score`、低于提交分、小数、数字字符串、空数组、无 `results` 共 11 类非法回执均进入未确认分支，成功提示未出现、本机 321 分保留、返回/刷新/重试入口存在且未触发重查。RANK-06 覆盖在途去重、网络失败后手动重试成功、8 秒超时恢复、离开页面后的迟到回调隔离；RANK-08 旧规则纪录仍不进入新版榜。证据：[ui-verification.json](../../../output/playwright/20261108-classic-leaderboard-web-03/ui-verification.json)、[rank-submitted.png](../../../output/playwright/20261108-classic-leaderboard-web-03/rank-submitted.png)、[rank-fix-unconfirmed.png](../../../output/playwright/20261108-classic-leaderboard-web-03/rank-fix-unconfirmed.png)、[rank-submit-fail.png](../../../output/playwright/20261108-classic-leaderboard-web-03/rank-submit-fail.png)、[rank-timeout.png](../../../output/playwright/20261108-classic-leaderboard-web-03/rank-timeout.png)、[rank-late-callback.png](../../../output/playwright/20261108-classic-leaderboard-web-03/rank-late-callback.png)。本轮复跑 `npm run typecheck --prefix 奶茶挤挤` 0 错误、`sync_design_config.py --check`（SHA-256 `c0af1f2d…6112674`）与 `sync_client_contracts.py --check` 逐字节一致、`verify_rewarded_shake.cjs` **207 项通过**。模拟同样只在 web-03 包内临时替换 `tap_leaderboard_id`，测试后已还原为 `null` 并删除备份文件。

## 7. 验收整改设计

整改前的 Web 构建复现了错榜回执、缺 ID 回执、顶层分数和数字字符串被接受的问题。第 7.1 节的严格校验已在 `TapClassicLeaderboard.submit()` 实施，web-03 反向模拟全部拒绝。第 7.3 节末尾记录真实榜单接入、测试包构建和真机验收的当前状态。

### 7.1 严格确认本榜成绩

在 `TapClassicLeaderboard.submit()` 调用原生 API 时，使用当前提交意图中的 `leaderboardId` 和整数分数作为校验基准。回调 `onSuccess` 到达后，依次检查以下条件。 [TapTap 提交成绩接口](https://developer.taptap.cn/minigameapidoc/dev/api/open-api/leaderboard/LeaderboardManager.submitScores/)

1. 回执的 `results` 是数组，且其中恰有一条 `leaderboardId` 与本次请求精确相等的结果。
2. 只读取该条结果的 `scoreResult.rawScore`。值必须是数值类型的正安全整数，且大于或等于本次提交分数。较大的值代表平台可能已保留该账号此前的更高分。
3. 两项条件均满足时解析为成功。移除取第一条记录、顶层 `score`、同层别名字段和数字字符串的成功兜底。空数组、重复匹配、缺少 ID、ID 不同、缺少嵌套分数和非法分数均进入未确认分支。

`GameRoot.submitRanking()` 在严格校验成功后显示「成绩已提交」，再刷新前十与个人成绩。回执无法确认时显示「平台暂未确认成绩，请刷新榜单核对，或稍后重试。」玩家可以返回或主动刷新，刷新结果用于展示实际榜上成绩。未确认状态和 8 秒超时都保留本机纪录及手动重试入口。沿用提交在途去重、页面实例隔离和原有网络错误提示。日志只记录必要的结果分类或脱敏信息。

改动范围集中在 `TapClassicLeaderboard` 的提交回执判断及 `GameRoot` 的结果提示。继续沿用当前经典标准局资格、原子结算、旧档兼容及离线游玩逻辑。

### 7.2 配置白名单榜并校验新包体

1. 在对应的《奶茶挤挤》项目下确认「经典杯 · 全服最高分」榜的真实 ID、整数、降序、永久和「保留历史最高分」设置，使用仅白名单可见的测试榜和两个获准测试账号。榜单 ID 由后台生成。缺少真实 ID 时完成本地整改与模拟，保留 `null` 的未配置行为。 [TapTap 排行榜接入指南](https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/leaderboard-tutorial/)
2. 把真实 ID 写入根 `config/design-baseline.json` 的 `tap_leaderboard_id`。在项目根目录执行 `python -X utf8 tools/sync_design_config.py --sync`，再执行 `python -X utf8 tools/sync_design_config.py --check`，核对工程镜像逐字节一致。测试榜 ID 与正式榜 ID 按各自用途使用。
3. 按项目 `taptap-release-readiness` 流程为本轮分配新的 buildId 和目标版本。使用 `platforms/taptap/tools/build_taptap_minigame.py` 的 `--build-id`、`--version` 参数构建 Cocos Tap 小游戏 ZIP，对实际 staging 源码通过类型检查和 `verify:host-utf8` 门禁。
4. 解包核对实际 ZIP 中的排行榜客户端、资源配置里的真实榜单 ID、规则版本与本轮 buildId。记录 ZIP 路径、大小、SHA256 和配置核对结果。源码配置正确或 Web 预览通过均不能替代 ZIP 检查。
5. 获得具体上传授权后，把该 ZIP 上传为开发测试包。记录平台 `package_id` 与专属自测入口，并在手机上核对显示的 buildId。包体身份对上后才记录宿主读回结果。公开榜单、提审和发布分别遵循项目授权范围。

### 7.3 整改复验与通过条件

| 编号 | 复验操作 | 通过条件 |
| --- | --- | --- |
| RANK-FIX-01 | 模拟提交 321 分。依次返回本榜 321、此前保留的本榜 500、他榜 321、仅顶层 321、缺 ID、重复匹配、缺少 `rawScore`、本榜 320、小数或数字字符串。 | 仅前两种进入成功分支并重新读榜。其余显示未确认，可刷新或手动重试，保留本机纪录。 |
| RANK-FIX-02 | 复用前轮模拟覆盖，验证取消、网络失败、连续确认、超时及退出后回调。 | 取消时请求数为 0，在途确认请求数为 1。失败和超时都可恢复操作，迟到回调不会改变新页面。 |
| RANK-FIX-03 | 对本轮 Tap ZIP 解包，再核对上传包和手机上的身份。 | ZIP 包含排行榜代码、真实白名单 ID 与预期规则版本，SHA256、`package_id` 和真机 buildId 可追溯到同一候选。 |
| RANK-04 / 05 | 白名单账号 A 先取消再确认提交，读回实际成绩和名次。用另一台设备或隔离的本地档，让同一账号 A 提交一个更低的合格分数。账号 B 提交更高分。 | 取消不改榜，A 的最高分保留，B 按成绩排序。两账号的「我的排名」各自正确，前十与同一白名单榜的数据一致。第二设备或隔离档用于避免本机最高分机制挡住低分提交。 |
| RANK-06 / 08 | 在已进入游戏的真机上断网完成一局，回读本机纪录后联网手动提交。用两个白名单账号检查同分显示，并复核旧规则成绩隔离。 | 离线结算和存档成功，联网后能确认并读回成绩。同分名次与平台回读一致，旧规则纪录不能提交到新规则榜。 |

本地阶段复跑 `npm run typecheck --prefix common/game`、配置和类型镜像检查、`node common/tools/verify_rewarded_shake.cjs`。优先使用模拟覆盖 RANK-FIX-01/02，并记录哪些断言实际运行。若真实 ID、授权或真机条件仍缺失，分别报告本地、模拟、Tap 包体和真机状态及阻塞项。线上验收以同一 Tap 包体的真实分数和名次为依据。

第三轮分层结果（接入真实榜单前）

| 层级 | 状态 | 说明 |
| --- | --- | --- |
| 本地 | 通过 | TypeScript 0 错误；config/contract 镜像逐字节一致；现有存档与玩法回归 207 项通过。RANK-01/02/06/07/08 的本地侧成立。 |
| 模拟 | 通过 | web-03 注入式 Tap API 回归 39/39。RANK-FIX-01 正反向 11 条、RANK-FIX-02 的取消/在途去重/失败重试/超时/迟到回调均实际运行。旧 web-02 的 4 类非法回执复现已留证。 |
| Tap 包体 | 未执行 | 无真实白名单榜单 ID，`tap_leaderboard_id` 保持 `null`；无具体上传授权，未构建 Tap ZIP。RANK-FIX-03 未完成。 |
| 真机 | 未执行 | 缺白名单双账号、真机与测试包体。RANK-04/05/06/08 的平台侧未验证。 |
| 平台 | 未确认 | 后台榜单「整数、降序、永久、保留历史最高分」需在真实榜创建后回读核对，未取得授权不改后台。 |

真实榜单接入结果（2026-11-08）。已配置 `asc4ebjuhpg4o14oyw`，Tap 测试包 `1.7.4` 已通过 RANK-FIX-03 的本地 ZIP 检查。完成开发测试上传后，仍需核对同一包的 `package_id`、自测入口与手机 buildId，再用两个白名单账号回读 RANK-04/05/06/08。后台列表确认榜单归属、客户端 ID 和永久周期。白名单成员、排序及计分设置仍待核对。 [测试包及 SHA256](../../../output/taptap-upload/CURRENT-CANDIDATE.md)

## 8. 可直接复制的整改提示词

```text
在 D:/Workspace/TapTap/奶茶挤挤 按 docs/56-classic-global-leaderboard.md 第 7 节整改「经典杯 · 全服排行榜」。先读 AGENTS.md 和 docs/project/current.md，核对工作区现状，保留其他已有改动。沿用 Cocos Creator 3.8.8 和 TapTap 内置公开榜。

先复现错误榜单回执和无榜单 ID 回执被接受的问题。收紧 TapClassicLeaderboard.submit()。只有 results 中恰有一条 leaderboardId 精确匹配请求，且该条 scoreResult.rawScore 是大于或等于提交值的正安全整数时，才允许 GameRoot 显示「成绩已提交」并刷新前十和个人名次。移除单条回执、顶层分数、其他分数字段和数字字符串的兜底。未确认时保留本机分数，提示刷新核对或手动重试。保留取消、在途去重、8 秒超时、离开后的回调隔离、现有结算资格和离线存档行为。

按 RANK-FIX-01/02 做正反向模拟回归，并运行 TypeScript、两组镜像核对与现有存档回归。对非法回执同时检查成功提示没有出现、玩家仍能刷新或重试。现有 Web 模拟记录不能替代新增的反向验证。

拿到本项目真实白名单榜单 ID 后，写入根配置 tap_leaderboard_id 并同步 Cocos 镜像。确认平台榜按整数、降序、永久和保留历史最高分配置。按项目发布准备流程以新 buildId 构建 Tap ZIP，校验实际 staging 的门禁，解包核对排行榜代码、榜单 ID 和规则版本，记录 SHA256。取得具体上传授权后再上传，并核对 package_id、专属自测入口和手机 buildId。没有真实 ID 时，完成可独立进行的本地整改和模拟，保持 null 并报告缺项。

在同一候选上用两个白名单账号回读真实分数和名次，验证取消、低分保留、排序、同分与断网后手动提交。分别报告本地、模拟、Tap 包体、真机和平台状态，列明实际通过的验收编号和未完成条件。按 AGENTS.md 的授权范围处理后台变更、上传、提审和发布。
```
