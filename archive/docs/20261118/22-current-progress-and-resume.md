# 当前事实与继续入口

## 2026-11-18 三端运行时隔离

共享框架、公共文档、美术音频及运行素材继续由同一工程维护。TapTap、抖音适配源码和平台配置从各自目录装入隔离工程。微信已有宿主接口入口，待开发本地存档、广告、榜单和微信包体。

- TapTap 榜单客户端 ID 从共用玩法规则移入 [TapTap 运行配置](../platforms/taptap/config/runtime.json)。
- 共用工程直接用于 Creator 编辑器和 Web 预览。TapTap 扩展、运行时实现、历史编辑器构建配置均已迁入 TapTap 目录。
- TapTap 本地转换通过。ZIP、buildId 和 SHA 见 [当前候选](../output/taptap-upload/CURRENT-CANDIDATE.md)。
- 抖音本地构建通过，AppID 已核对。 [douyin-minigame.zip](../build-artifacts/cocos-douyin-minigame-build/20261118-platform-isolation-douyin-01/douyin-minigame.zip) · [构建结果](../evidence/Douyin/20261118-platform-isolation-douyin-01/result.json)
- Web 调试预览已实测排行降级、返回、正常开局与浏览器存档。 [核验结果](../evidence/maintenance/20261118-platform-isolation/result.json)
- 两端宿主启动、真实广告与榜单的端到端验收仍待执行。
- [平台索引](../platforms/README.md) · [项目记忆](../memory/PROJECT_MEMORY.md) · [迁移与验证日志](59-platform-isolation.md)

本地目录已整理，只保留最新的两个小游戏 ZIP 和 Web 预览。旧版本与构建缓存的取回路径见 [清理记录](archive-location.md#2026-11-18-候选与缓存清理)。

## 2026-11-15 目录重构（历史）

共享开发内容统一收进 `common/`：`common/game`（Cocos 工程）、`common/config`、`common/contracts`、`common/tools`、`common/assets`、`common/assets2`、`common/audio`、`common/skills`、`common/research`。平台差异与专属文档只在 `platforms/taptap/`、`platforms/douyin/`。映射、脚本改动、清理清单与验收见 [docs58](58-project-restructure.md)。

- 新路径下的门禁全部通过：typecheck 0；config/contract 镜像逐字节一致；`verify_rewarded_shake.cjs` 211/0；`verify_host_utf8` PASS（110/660/6）；`verify_runtime_art.py` PASS（71 图）。
- Tap 候选 `20261115-restructure-tap-02`：`game.zip` **3,050,829 字节**，SHA256 `165de3d74c76b2050b297c88b22e9c5eb6bd92c6df3f9f185d7bcbe9529e36a1`，398 条目 / 77 PNG，`originalSourceChanges=[]`，`LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。
- Web release `20261115-restructure-web-01` 浏览器冒烟：首页与对局 HUD 正常、无应用级报错；引擎视口适配告警 2 条。浏览器证据不等于 Tap 宿主证据。
- 清理：删除约 1.07 GB 可重建 staging、被取代的 4 个旧候选/构建、字节码与本地自动化缓存。未动证据 JSON、原稿、软著材料与最新候选。
- 仍未完成：Tap 宿主真实开局/广告/真机；抖音开发者工具导入、真实广告与 native 榜单、真机与提审。

## 2026-11-15 抖音 AppID 配置与本地构建（历史）

AppID `tte1ac97117fd35a1302` 已写入 `platforms/douyin/config/douyin-minigame.json`，产出 `20261115-douyin-appid-01`：`douyin-minigame.zip` **2,975,985 字节**，SHA256 `42b7af0b8b5efbf2392c6a5986fe7b95cc28d1d556b096b245c15f38003fec03`，212 条目 / 75 PNG，包内 `project.config.json` appid 已核验，竖屏 + common/classic 分包，门禁全过，`runtimeVerified=false`。

激励视频仍未开启：抖音需先在后台「商业化 → 流量主」申请开通，再在「流量主 → 广告管理」创建激励视频广告位取得 adUnitId；未取得前两份策略保持 `enabled=false`（代码在缺少 adUnitId 时返回 `UNCONFIGURED`，不会误拉起广告）。

## 2026-11-15 抖音小游戏接入与双平台分层（历史）

按用户明确要求，在保留 TapTap 路线和整体玩法的前提下接入抖音小游戏。共用玩法源码未复制：宿主识别、广告工厂与榜单契约在 `assets/scripts/platform/shared/`，TapTap 与抖音适配分别在 `platform/taptap/`、`platform/douyin/`；平台配置与构建入口在根 `platforms/taptap/`、`platforms/douyin/`。设计与官方依据见 [docs57](../platforms/douyin/docs/57-douyin-minigame-port.md)。

- 抖音代码：`tt.createRewardedVideoAd` 适配只在顶层 `onClose.isEnded === true` 发奖；榜单走 `tt.login` → `tt.setImRankData` → `tt.getImRankList` native 总榜；存档租约对 `tt` 同步存储共用现有提交路径。
- 本地候选 `20261115-douyin-port-02`：`douyin-minigame.zip` **2,975,981 字节**，SHA256 `c610cf95f7fbbb45daa279b6b907a4818a9647c272a7e07895de79ef55efcbfe`，212 条目 / 75 PNG，竖屏，包内 buildId 唯一并含 `design-v0.8-cup-relief-01`。状态 `LOCAL_BUILD_PASS_NOT_HOST_VALIDATED`，`runtimeVerified=false`。
- 门禁：typecheck 0；config/contract 镜像一致；`verify_runtime_art.py` PASS（71 图）；`verify_host_utf8` PASS（110/660/6）；`verify_rewarded_shake.cjs` **211/211**（新增 DY-01～DY-04）。
- TapTap 构建路径回归：同一共用源码经新路径构建 `20261115-shared-core-tapcheck-01`，`game.zip` 3,050,332 字节，SHA256 `4bd9467194e22623ba86ddfd7a794b9039f5cf79087510fa2930ac376679f124`，394 条目/77 PNG，`LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。仅证明构建兼容，不是新上传候选；该包已于 2026-11-15 清理，证据保留。
- 未完成：抖音 AppID 为空（包内 `appid` 已置空并标记 `requiresAppId=true`）；抖音开发者工具未安装；真实广告未开通；native 榜单与真机启动/性能 NOT_RUN；Tap 测试包未上传/未真机。
- 证据：`evidence/Douyin/20261115-douyin-port-02/result.json`、`evidence/TapTap/20261115-shared-core-tapcheck-01/`。

## 2026-11-08 经典杯全服排行榜测试包已构建，待上传与真机复验（历史）

经典杯公开永久最高分榜已完成客户端实现、回执严格校验整改及 Web 模拟复验。整改后 web-03 的 39 项模拟断言全部通过。真实榜单 ID `asc4ebjuhpg4o14oyw` 已同步到根配置与 Cocos 镜像，版本 `1.7.4` 的新 Tap 测试包已解包核对排行榜代码、ID 和规则版本。 [当前候选](../output/taptap-upload/CURRENT-CANDIDATE.md) · [整改设计与提示词](../platforms/taptap/docs/56-classic-global-leaderboard.md#7-验收整改设计)

- 存档：`LocalProfile.classicRankBest { rulesVersion, score }` 与 `lastResult` 同一次事务提交；仅当前规则版本、标准局、`CUP_FULL`/`SPILLED` 自然结束、正整分且写入成功时更新；旧档可读。主存档写入后重载回读 321 分可上榜纪录。
- 界面：首页「全服排行」随时可开，结算页在保存成功后提供同一入口；页面展示本机可上榜纪录、公开榜前 10、当前账号名次；确认页显示分数并提示公开昵称、分数和名次。
- 适配已修：`TapClassicLeaderboard.submit()` 只接受 `results` 中唯一精确匹配本榜 ID 且 `scoreResult.rawScore` 为 `>=` 提交值的正安全整数。他榜单条、仅顶层分数、缺 ID、同层 `score`、数字字符串、小数、低于提交分、重复匹配、空数组、无 `results` 全部进入未确认分支，提示「平台暂未确认成绩，请刷新榜单核对，或稍后重试。」并保留本机分、刷新与重试。取消、在途去重、8 秒超时、离开后回调隔离和离线存档行为不变。
- 复现证据：web-02 旧构建上 4 类非法回执均显示「成绩已提交。」并触发重查，见 [repro-bug-receipts.json](../output/playwright/20261108-classic-leaderboard-web-02/repro-bug-receipts.json)。
- 门禁：typecheck 0；config/contract 镜像逐字节一致；`verify_runtime_art.py` PASS（71 图）；`verify_rewarded_shake.cjs` 207/207；Web 调试构建 `20261108-classic-leaderboard-web-03` 的 39 项 UI 断言全部通过，含 RANK-FIX-01 正反向 11 条与 RANK-FIX-02。证据：[ui-verification.json](../output/playwright/20261108-classic-leaderboard-web-03/ui-verification.json)。
- 未完成：RANK-FIX-03 已完成本地 ZIP 核对，平台 `package_id`、自测入口和手机 buildId 尚待同包核对。RANK-04/05/06/08 仍需两个白名单账号的真机回读。后台列表已确认榜单归属、客户端 ID 和永久周期，白名单成员及其他计分设置待核对。

## 2026-11-08 docs55 整改完成，新 Tap 候选待上传复测

按 [docs55](55-mochi-merge-and-settlement-fix.md) 完成 FIX-01～03 与 PERF-01，本地门禁、真实 Box2D 浏览器点测和 Tap 候选构建已通过；上传、真机与官方准入仍待授权与同包报告。

- FIX-01：`RunEngine.projectChild` 改用真实杯壁几何 `CupGeometry` 求投影，替换原近似边界。真实 Box2D（L8 两颗芋泥初始 375/500 与 375/724）合成一颗 L9 麻薯：+600、`topGenerated.mochi=1`、`taro` 保留为 2、tick 继续推进、无 `lastTickFault`。
- FIX-02：`SaveValidator` 增加 `topGenerated {pudding,taro,mochi}` 校验，仅对 `design-v0.8-cup-relief-01` 强制必填，旧规则摘要缺字段仍可读。同一结算局提交后新仓库回读：run=null、`activeRunId=null`、runId/score/三个计数/纪录 `bestScoresByRules[design-v0.8-cup-relief-01].classic.standard=600` 一致；刷新后最新槽保持 run=null，另一槽保留上一活动局（双槽预期）。
- FIX-03：`verify_rewarded_shake.cjs` 的 BP-01 改为 v0.8 规则断言（每局 2 次免费、L2–L9 分值表），新增 2b/2c 两组回归，全量 **207 checks passed / 0 failed**；旧档夹具改用 v0.7 规则版本，保留原有有效断言。
- PERF-01：同一 headless 会话内前后对照（构建 01 vs 02，seed 777、empty、30 秒稳态）：>50ms 帧 28→11（2.87%→1.26%），update 峰值 7.1→4.5ms，dtP95 48.2→46.7ms；保存、固定步追帧上限与资源首用未见命中，未改。详见 [本地对照](../evidence/Docs55/perf/local-desktop-before-after.json)。PCNM00 不在手边，本地数据不代表官方卡顿率。
- 门禁：typecheck 0 错误；config/contract 镜像逐字节一致；`verify_runtime_art.py` PASS（71 图）；`verify:host-utf8` PASS（110 样本/660 比较/6 模式）。
- 新 Tap 候选 `20261107-docs55-fix-tap-candidate-01` / 1.7.0：`game.zip` **3,043,339 字节**，SHA256 `3c5aa6a18fe6dc9de7fff6cc76bd000cfec7176eb83e7e7948596620b158b7fe`，396 条目 / 215 文件 / 77 PNG，解压 5,227,302 字节；包内 buildId 唯一，含 `design-v0.8-cup-relief-01`、`topGenerated`、`IngredientRemoved`，包内配置 L7=250/L8=380/L9=600、每局 2 次；Release 包内无 `__P1B_*` 调试 API。`runtimeVerified=false`、`status=LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。**未上传、未真机、未提审、未发布**。
- 外部阻断：广告未开通（`status=0`，无 `space_id`）→ ADS-01 BLOCKED；无专属自测入口与 ADB 设备 → HOST-01 NOT_RUN；PCNM00 13.60% 卡顿率对应包体身份无法从截图与仓库核对，新包官方报告缺失 → PERF-01 官方准入待复测；草稿主包仍指向失效 `433619`、`region_flag_ios` 缺失 → RELEASE-01 待授权。
- 证据目录：`evidence/TapTap/20261107-docs55-fix-tap-candidate-01/`、`evidence/Docs55/20261107-docs55-debug-01|02/`。

## 2026-11-07 夹出小料、生成计数与计分设计（实施记录）

按 [docs54](54-cup-relief-and-score-design.md) 完成「夹出一颗」替换颠杯：点按钮进入选取态，点杯内小料固定步移除成功才扣次数（每局 2 次免费，复用奖励次数）；夹出本身不加分，周围小料自然下落合成。HUD 与结算页显示布丁 L7/芋泥 L8/麻薯 L9 本局累计生成数，合成成功时同步更新计数与分数。L7/L8/L9 得分调整为 250/380/600，新规则版本 `design-v0.8-cup-relief-01` 区分纪录并保护旧档。修复 REC-02：错误重试保住原局后点击「继续」实际恢复 tick，只清恢复操作自身的暂停标记。

- 玩法：`REMOVE` 命令携带 `targetEntityId`，固定步成功后扣次数；`IngredientRemoved` 领域事件；`topGenerated {pudding,taro,mochi}` 在 L7/L8/L9 合成时递增；夹出后周围小料自然下落和计分。
- 计分：L7 布丁 250 分、L8 芋泥 380 分、L9 麻薯 600 分；L2–L6 沿用现有得分；新规则版本写入快照与 `LocalLastResult`，旧档缺字段时可读并默认零值。
- REC-02 修复：`retryRenderSameRun` 改用 `RENDER_RECOVERY` 暂停标记（非阻塞 `continueRun`），`continueRun` 只删除 `MANUAL`/`RENDER_RECOVERY`/`PICK_OUT`/`RESUME_REQUIRED`，保留后台、广告等其他暂停原因。
- 验收：typecheck 0 错误；config/contract 镜像一致；`verify:host-utf8` PASS（110/660/6 模式）；真实 Edge + Playwright 点测：夹出目标成功扣次数、取消不扣次数、2 次耗尽后按钮阻塞、pudding 计数随 L7 合成递增、刷新回读 topGenerated 与 rulesVersion 一致。
- 新 Tap 候选 `20261107-cup-relief-tap-candidate-01` / 1.7.0：`game.zip` 3,043,266 字节，SHA256 `cf2086af66e9c2d28e9af073a05d4d51dc9eb9b783391a5797b531f6430d52ed`；包内 buildId 唯一，含 `design-v0.8-cup-relief-01`、`topGenerated`、`IngredientRemoved`；包内 config 确认 L7=250/L8=380/L9=600。**未上传、未宿主验证、未提审**。
- 外部阻断：广告未开通（`status=0`，无 `space_id`）→ ADS-01 BLOCKED；无专属自测入口与 ADB 设备 → HOST-01/PERF-01 NOT_RUN；草稿主包仍指向失效 `433619`、`region_flag_ios` 缺失、资质查询被阻塞 → RELEASE-01 写入待授权。

## 已归档：一键颠杯 / 强颠杯（历史）

颠杯方案已被 2026-11-07 的「夹出一颗」取代，`SHAKE` 命令不再使用。两轮颠杯的设计、参数、实测矩阵与旧候选记录（docs52 一键颠杯 v1、docs53 强颠杯与杯口保护，候选 `20261107-bump01-tap-candidate-01`、`20261107-guard02-tap-candidate-01`）已归档至项目外，按[历史资料与清理](archive-location.md)取回；不得据此恢复颠杯或判定当前候选状态。

## 2026-11-07 host6 开发自测确认

用户确认开发包 `444838` 可以在手机上自测。本地候选 `20261107-host6-gate-candidate-01` 与该包体大小一致，平台显示版本 `1.7.0`。证据范围为用户反馈可自测，完整真机矩阵和平台 SHA 仍待核对。晃杯力度不足是当前玩法反馈。激励视频两处入口的客户端代码已准备，广告能力未开通。平台仍提示缺 `region_flag_ios`，资质查询因草稿绑定包体版本不存在被拒绝。版本核对和进度详见 [开发闭环](../platforms/taptap/docs/51-development-closure-masterplan.md#11-2026-11-07-用户上传后的自测核查)。

## 2026-11-07 开发闭环总入口

host5之后所有可开发事项、TextEncoder同类错误复发边界、门禁和唯一执行提示词见[docs51](../platforms/taptap/docs/51-development-closure-masterplan.md)。其中DEV-01/02是无需等待平台的本地开发缺口；host5同SHA Tap实测、真实广告和约400MB性能结论仍需设备/平台证据。不要把本地修复等同最终验收。

## 2026-11-07 host5：截图报错根因修复（优先）

用户截图运行host3/1.5.0：新局存档计算哈希时`TextEncoder is not a constructor`，进入ERROR，不能再泛称纯背景/网络加载。已有host4/1.6.0只按typeof判定，仍可被不可构造函数触发同错。

本轮将Sha256 UTF-8编码统一为项目内实现，不依赖宿主TextEncoder；6种宿主状态660组比较一致，完整回归普通/无TextEncoder各170/0，typecheck通过。新buildId `20261107-host5-utf8-candidate-01`/1.7.0；实际包/SHA见CURRENT最新节。实现与证据见 docs50（已归档至项目外）。同SHA Tap正常开局和错误按钮显示仍需现场验证，广告/性能未关闭；本轮未上传或修改后台。

## 2026-11-07 独立验收与最终交付路径（优先）

最新事实、未完成根因、用户操作与完整提示词见[docs49](49-final-delivery-platform-device-plan.md)。本轮客户端验收通过，整体进入平台/真机阶段，尚未最终晋升。

- 实际复跑170/0、typecheck/配置/合同/设计通过，94baeac3包3,030,312字节、资源/CRC及313项源清单一致；独立回读失败探针证明免费重试到账一次、show1/receipt1；StartupTrace摘要与32环实测通过。
- 不再索要用户手工广告位ID：当前官方MCP工作流要求选应用后check_ads_status自动查。实际list_developers_and_apps报TOKEN_REVOKED；start_oauth却认为本地已有有效MAC，需获确认后仅重置失效MCP登录并扫码，不动有效CLI凭证。
- CLI有效；503251/1021353返回available类型空、declared=[spark]，并有绑定超声明warning。用户已明确此前自测就是1021353，不能换游戏；先核对能力/槽位，不自动切Maker/H5或清绑定。
- 用户已选安卓USB调试。ADB已安装 `%LOCALAPPDATA%/CodexDeviceTools/platform-tools/adb.exe`；当前devices无设备，需要手机数据线/调试/RSA允许。
- 待落实具体MCP重置与开发测试上传授权；平台真实两广告、同SHA开局/启动内存仍待执行。下一Agent按docs49从接入条件推进，不重复本地修复接力。未上传/改后台/提审发布。

## adfix2 整改（本节优先）

整体 **BLOCKED**，最新详细设计/执行提示词见[docs48](48-adfix-review-and-device-closeout-design.md)。本轮已修复并重新构建 Tap 诊断候选。

- 已修复额外晃杯"提交成功后回读失败→免费重试持续CAS冲突"：commit 成功立即同步宿主 revision；retry 先回读校验 receipt/run/attempt 身份，已提交只免费幂等应用正差额（不重看、不追加 receipt、不重扣配额），采用回读信封自身 revision。补 SR01–SR07，合计 **170 PASS / 0 FAIL**（原152项有效断言全部保留）。
- StartupTrace 已补独立有界 `errorSummary`，`stage()` 独立写入不被 `code` 覆盖；支持 Error/字符串/对象/null。
- `validate_design.py` 已修正：仅对 classic(stages[0]) 硬校验，P3 四阶段列入 `deferred_stage_fit`，`errors=[]`；未改经典杯/小料尺寸，未启用 P3。
- 新唯一 buildId `20261106-adfix2-tap-candidate-01`：3,030,312 bytes，SHA256 `94baeac3409b4109d397f922db095e6b0df6d6e639a1b826f38fdd5ee231bc89`；71 art + 7 effect、CRC/派生哈希/无 source map/无 Debug API 全 PASS；源码 manifest `originalSourceChanges=[]`。
- 真实广告位仍 `enabled=false, adUnitId=null`；Tap 同 SHA 开局/真实广告/启动内存仍 NOT_RUN。新候选仅诊断，未晋升最终包。
- 未上传、未改线上配置、未提审发布。

## 2026-11-06 adfix 轮：本地修复与候选包已产出，整体仍 BLOCKED（本节优先）

源码基线 `f1c49c0` + 本轮工作区改动（未提交）。本机有 D 盘/Node/Python/Creator，已按 [docs47](47-ad-acceptance-and-final-package-design.md) 顺序执行。

本轮实际关闭的本地缺陷：

| 缺陷 | 修复 | 证据 |
|---|---|---|
| Release 裁剪 expected46/found48 | `strip_p1c_release_debug.cjs` 用精确独立语句集合匹配调试环清理，第二组精确计数 46→48（`returnToMenuFromError` 新增的两个独立 clear），不放宽匹配 | `release-codeExitCode=0`（Web/Tap 两次），`release-code-staging.json` 记录 `exactNodeEdits:48` |
| R2c 夹具混淆 | 拆成同 run 换 owner（R2c-1）与新 run（R2c-2，合法 UUID + 重封候选哈希）两场景，各自独立计数器/bundle/revision | `verify_rewarded_shake.cjs` R2c-1/R2c-2 全 PASS |
| 两个广告服务清理无归属 | `clearStalePending` 先回读最新信封→校验 attemptId/runId→用新鲜 revision CAS→复核 host/generation/run，过期 owner 零回调；`watch` 写入前同步 revision | OW02-a/b/c、OW03-a/b/c 全 PASS |
| 已提交复活 apply=false 仍 GRANTED | receipt 落盘但应用失败转 ERROR + `retrySettle=true`，免费重试且不再看广告 | RC01-a/b PASS |
| 额外晃杯重复/丢失 | `applyCommittedExtraGrant(amount)` 按持久化总量差额幂等补齐，不改写 `extraUsed` | RC02-a/b PASS |
| 广告实例解绑/销毁异常 | `TapRewardedAdProvider` 每监听独立 off、destroy 最多一次、部分创建/注册失败回滚、晚到/重复 close 忽略、timer 清理 | AD05-a~e PASS |

本轮本地门禁实际结果：

- `npm run typecheck`：0 错误；`sync_client_contracts.py --check`、`sync_design_config.py --check`、`npm run verify:art`：通过。
- `node tools/verify_rewarded_shake.cjs`：**152 checks passed, 0 failed**（原 126 项有效断言全部保留，新增 RC01/RC02/AD05/OW02/OW03 等）。
- Web Release `20261106-adfix-web-release-01`（新唯一 buildId）：`WEB_CANDIDATE_BUILD_PASS`，`sourceMapCount=0`，调试 API 字符串不存在；真实浏览器完成菜单→教程三步→开局→落料→拖杯→暂停/继续→两次晃杯→次数耗尽→杯满结算→刷新续局→损坏存档回退（截图见证据目录）。
- Tap 候选 `20261106-adfix-tap-candidate-01`：`tools/verify_optimized_assets.py` **PASS**，`artMappings=71`、`effectMappings=7`、`packageAssetsPresent=78`、ZIP CRC 通过、派生资源哈希全部命中、无 source map、`.js` 内无 `__P1B_*`/Fake/Mock 调试 API；RGBA 由 60,251,896 降至 24,119,392（原稿未改，构建期派生）。
- 包体：`D:\Workspace\TapTap\奶茶挤挤\build-artifacts\cocos-taptap-minigame-build\20261106-adfix-tap-candidate-01\TapBuild\game.zip`，3,030,025 bytes，SHA256 `84a1db3fe6bdbc6d8ff8907ee013477196002f15591a7f7715e174e4044f9b85`，398 文件 / 77 PNG / 解压 5,180,242 bytes。

保持 BLOCKED / NOT_RUN 的项：

- 两个真实广告点（额外晃杯 +1、洒出同局同分复活）仍 `enabled=false`、`adUnitId=null`，**没有真实 TapTap 广告位**；未造 ID、未用 Mock 冒充完成，因此真实广告交付仍为**未交付**。
- Tap 宿主同 SHA 开局、真实两广告（完整/取消/失败/重复/晚到 close）、启动与内存曲线：**NOT_RUN**，不能用小 ZIP 或 JS 堆证明约 400MB 峰值已解决。
- `tools/validate_design.py` 报“最大小料直径不能大于经典杯口内宽”，属 `f1c49c0` 既有基线问题，本轮未改设计基线，未宣称通过。
- 本轮未上传、未改线上配置、未提审、未发布。

## 2026-11-06 独立验收（历史：问题复现轮）

源码 `f1c49c0`，当前本机有D盘、Node、Python、Creator。整体 **BLOCKED**。最新设计与完整提示词见[docs47](47-ad-acceptance-and-final-package-design.md)。

- 本轮实际通过：原工程typecheck、合同/配置镜像、71图完整性、前后台分段预算与旧令牌隔离集成探针。
- 原始回归实际126项，125通过/1失败。R2c把新旧宿主回调计数混用，且旧snapshot覆盖了想传入的新runId。隔离诊断变体126/0不代表原runner已修；保留有效断言并正确修夹具。
- 已复现真实缺陷：clearStalePending回调过期宿主；复活apply=false仍GRANTED/used0；SDK异常解绑跳过destroy、部分创建失败未销毁、dispose重复销毁。
- 新Web Release尝试 `20261106-ae-ad-review-web-release-01` 在裁剪阶段失败：expected46/found48，未进入Creator。本轮没有新Web成品/新Tap ZIP，没有本轮新UI或同SHA真机通过证据。
- 两个真实广告位均disabled/null；真实视频、Tap空屏及此前约400MB峰值仍未关闭。先修本地阻断，再真实广告候选与真机验证，最后晋升正式包。
- 证据：`evidence/Acceptance/20261106-ae-ad-review/`；本轮未改运行源码、未提交推送、未上传或改线上配置。

## 以下为上一执行轮历史记录（环境与验证状态已由上节更新）

2026-11-06（第二整改轮）。**整体BLOCKED。** 源码身份=commit `cc70736` + 本轮工作区改动；不能只用旧commit标识本轮全部源码。

## 本轮（A–E + 广告门槛）代码完成，验证未执行

本轮实施环境为 `c:\Users\vinkin.yx.yu\文件\05_其他\milktea`（执行机**无D盘**，`D:\Workspace\TapTap\奶茶挤挤` 不存在）。该执行机**未安装 Node、Python（仅Store占位）、Cocos Creator**，因此 typecheck、118项回归、Debug/Web/Tap 打包、真机验证全部为 **NOT_RUN**，不是通过。

| 项 | 根因 | 修改 | 状态 |
|---|---|---|---|
| A 预算桥接 | `tickBudget` 用“当前可见性”分类跨越后台的整段 delta，hide期间20s被计入；`assertScope`/`settle` 不对时 | `ArtAssets` 改为 `lastAccountedAtMs`+`previousForeground` 分段记账，订阅 hide/show 先按旧状态补记；callback/assert/settle 前对时；不 clamp 大 delta | 代码完成 / 未跑A类集成测试 |
| A 令牌化 | `settleLoadScope()`/`cancelScope()` 无令牌，旧批次 finally 可拆掉新批次 | 两方法接受 `ArtLoadBudget` 令牌，令牌不符即 no-op；`failScope` 终止过期批次 | 代码完成 / 未跑测试 |
| B 独立错误层 | `showStartupFailure` 先调普通 `render()`，抛错即跳不到 overlay；返回菜单不清 overlay/pointer | `render()` 拆为 `renderUnsafe()`+兜底；新增 `returnToMenuFromError()` 清 overlay/按钮/pointer/engine/world | 代码完成 / 未实机点验 |
| C 首屏设置 scope | 首屏 scope 已 settle，设置面板复用即 `START_ART_CANCELLED` | `openModal('SETTINGS')` 自建 `SETTINGS_UI` scope，令牌化收尾；仅按需加载 `ui_*` | 代码完成 / 未截图 |
| D 宿主交接 SETTLING | `bind()` 在 busy 时不复位瞬态 phase；旧 finally 无代际校验 | 代际变更时清除 PREPARING/SHOWING/SETTLING；同run已提交 receipt 走 `applyCommittedRevive` 免费恢复；finally 加代际校验 | 代码完成 / 未跑探针 |
| E Boot 归因 | AppRoot 完全没有 `BOOT_CONFIG` 记录，失败无阶段/堆栈 | 新增 `BOOT_CONFIG` start/ok/error，细分 `BOOT_CONFIG_READ/VALIDATE`、`BOOT_PHYSICS_UNSUPPORTED`、`BOOT_GAMEROOT_FAILED`、`BOOT_LAB_SCENE`；`StartupRecord.stack` 存前6帧 | 代码完成 / 未跑 |
| 广告门槛 | 60秒前台保护对**已完成首局**的老玩家永久生效，属无依据隐形阻断 | 两个 Ledger 改为仅“首局完成前”要求60秒；无限模式用“完成一局”映射平台“1个关卡” | 代码完成 / 断言已同步，未执行 |
| D 交接遗留 pending | 交接后 `pendingAttempt` 归属旧宿主，`clearPending` 的 ownership 校验永远失败，新宿主被 `PENDING_ATTEMPT` 永久阻断 | `bind()` 立即解除阻断并异步 `clearStalePending()`（CAS 失败安全放弃），`getView().pendingAttempt` 不再伪装成本次尝试 | 代码完成 / 未跑探针 |
| 回归补充 | 原 118 项未覆盖交接后瞬态、已提交 receipt 免费恢复、额外晃杯补发 | `verify_rewarded_shake.cjs` 新增 RV-32a/b/c、RV-31a/b、RS-30a/b 共 7 条；断言总数 118→125（未执行） | 代码完成 / 未执行 |
| 预算探针补充 | 原探针只覆盖“先前台后后台”和超时回调 | `budget-integration-probe.cjs` 新增 A02（起始即后台20s→前台15s必超时）与 B01（旧令牌不能 settle/cancel 新 scope） | 代码完成 / 未执行 |
| 预算定时器隔离 | 旧批次的 150ms 定时器回调可能清除新批次的共享定时器句柄 | `tickBudget` 对被替换的 scope 直接返回，不再调用 `stopBudgetTimer()` | 代码完成 / 未执行 |
| busy 归属 | 旧批次的 `watch/retrySettlement/abandonPending` 在 await 后无条件写 `busy=false`，可能清掉新批次的 `busy`，导致重复开广告 | 统一走 `releaseBusy(owner,generation)`；`bind()` 变更代际时无条件复位 busy 与 attempt 内存态；`abandonPending` 交接后不再触碰新宿主 UI/局面 | 代码完成 / 未执行 |

本轮新增回归 ID 与用途：`RV-32a/b/c`（广告批次进行中换宿主：新宿主不为瞬态、旧完成不发奖、账本无新 receipt）、`RV-31a/b`（同 run 已提交复活 receipt 不再要求观看，直接 GRANTED）、`RS-30a/b`（额外晃杯 receipt 免费补发且不再 offer）。

两个真实广告点（额外晃杯、洒出复活）**代码路径完整**（自愿触发、收益展示、结束本局、`isEnded===true` 判据、取消/失败不发奖、互斥、独立记账、每局一次、120tick缓冲），但两个策略仍 `enabled=false, adUnitId=null`。**没有真实广告位，不得填假ID或以Mock冒充上线**，故真实广告交付仍为 **未交付**。

## 本机无法继续的原因与最小补测步骤

阻断项（本机确认为缺环境，不是代码失败）：

- 无 Node/npm：`where node`、`where npx` 均无结果，`奶茶挤挤/node_modules` 不存在 → 无法 tsc/跑回归/打包。
- Python 仅 Store 占位（`python --version` 退出码 9009）。
- 无 Cocos Creator / CocosDashboard / Cocos 安装目录 → 无法生成 Web/Debug/Tap 包与截图。
- 无 D 盘，`D:\Workspace\TapTap\奶茶挤挤` 不存在。
- 无真实 Tap 广告位 `adUnitId`，无 Tap 宿主设备 → 真实广告与平台验收无法进行。

到有环境的机器后的最小步骤（按序）：

1. `npm ci`（或按工程锁文件安装）；`npx tsc --noEmit -p 奶茶挤挤/tsconfig.json` 校验 A–E 与广告门槛改动。
2. `node tools/verify_rewarded_shake.cjs`，期望 **125** 项全通过（118 旧 + 7 新）；失败即为新断言暴露的真实缺陷，禁止删断言。
3. `node evidence/Acceptance/20261106-host-revive-review/budget-integration-probe.cjs`，期望 `background.actualForegroundMs=5000`、`overdue.status=EXPIRED`、`startedBackground.status=EXPIRED`、`tokens.afterOldSettle.newStatus=ACTIVE`、`tokens.newSettled=true`。
4. 合同镜像与 71 art+7 effect/CRC：按现有脚本重跑，确认 `contracts` 与 `build-artifacts/rewarded-tests/js` 同步。
5. Web Release 实操：开始→教程→落料→拖杯→晃杯→暂停→刷新续局→制造错误后“返回菜单”→“开始新局”，逐步截图回看。
6. 全新唯一 buildId 依次生成 Debug、Web Release、Tap `game.zip`；分别构建广告关闭（`enabled=false`）与开启（真实 adUnitId）两版，记录源码身份、未提交差异、版本、字节数与 SHA256，旧包保留。
7. 同 SHA 真机/Tap 宿主：真实广告完整看完/取消/加载失败、奖励落盘与恢复、前后台、晃杯、洒出复活、启动速度、10 分钟、20 次重开、约 400MB 峰值复测。

在上述 1–7 完成前，本文档状态保持 **BLOCKED**，不得声称“本地通过/真实广告通过/平台通过”。

## 上一轮独立复核结论（保留）

2026-11-06。**整体BLOCKED。** 当前V3基于bd12b73加工作区未提交整改，不能只用旧commit标识本轮全部源码。

本次独立复核：原工程与现有Tap Release裁剪副本typecheck通过，根/工程合同一致，118项回归通过。Tap ZIP为3,026,101 bytes，SHA256 `b2c3519df4371255346590a583c0413260c003d3b56b6a8842e36f18640a57e7`，71+7资源/CRC/哈希复核通过；原工程构建清单313项无后续变化。

Web Release实际完成开局/跳过教程/落料/拖杯/晃杯/暂停和刷新续局：同run、score30、tick290、晃杯used1恢复PAUSED，未出现物理fault。localhost上下文persistent=true，并非Web天然不支持持久化。

新增失败：

1. 前台5秒+后台20秒、timer停调时，恢复后误记25秒并超时；回调先于timer时又能在16秒后错误settle。不得用delta clamp掩盖真实等待。
2. 错误页返回菜单仍overlay=true，实际开始点击无效；普通render抛错时独立错误层也未显示。
3. 首屏设置未建立资源scope，22项未增，主题资源加载失败；游戏资源加载后再测设置不能覆盖首屏问题。
4. 换宿主后旧回调已为0，但旧任务结束仍SETTLING；新视图可操作性和免费权益恢复尚未闭合。
5. 真正AppRoot Boot及错误摘要/阶段归因仍有缺口。

完整验收、下一轮设计与测试：[docs46](46-v3-review-and-host-closeout-design.md)；[执行提示词](46-v3-review-and-host-closeout-design.md#12-完成标准与执行提示词)。docs45为前轮设计基线，不重复修已关闭的合同/裁剪错误。

保留V3产物：

- Debug：`build-artifacts/cocos-p1b-build/20261105-host-revive-v3-debug-01/`。
- Web Release：`build-artifacts/cocos-p1b-build/20261105-host-revive-v3-web-release-01/`。
- Tap Release：[候选与SHA](../output/taptap-upload/CURRENT-CANDIDATE.md)。该包是存在已知异常边界的复测基线，不是正式完成版。

真实Tap开局、真实广告、原始手机晃杯异常及约400MB平台峰值复测仍OPEN/NOT_RUN，不是可选工作。广告关闭/开启配置对应不同SHA，分别验证。本轮只验收与文档设计，未修运行代码、未生成新包、未提交/推送或上传。
