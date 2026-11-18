# 当前交付候选

## 2026-11-18 三端隔离后的本地候选

| buildId | 产物 | 版本 | 字节 | SHA256 |
| --- | --- | --- | --- | --- |
| `20261118-platform-isolation-tap-02` | `build-artifacts/cocos-taptap-minigame-build/20261118-platform-isolation-tap-02/TapBuild/game.zip` | 1.8.0 | 3,048,289 | `1e094a539d4f988fdbb1dda18a64749f7597c0b0ac3cd399a26aaf946358cf57` |

本地转换及包体核验通过，包内包含 TapTap 适配和迁移后的榜单 ID。构建身份与 SHA256 已从 ZIP 回读。宿主真机、真实广告、上传与平台审核待验证。 [构建日志](../../evidence/TapTap/20261118-platform-isolation-tap-02/result.json) · [隔离核验](../../evidence/maintenance/20261118-platform-isolation/result.json)

## 2026-11-15 目录重构候选（历史）

| buildId | 产物 | 版本 | 字节 | SHA256 |
|---|---|---|---|---|
| `20261115-restructure-tap-02` | [旧 ZIP 已归档](../../docs/archive-location.md#2026-11-18-候选与缓存清理) | 1.8.0 | 3,050,829 | `165de3d74c76b2050b297c88b22e9c5eb6bd92c6df3f9f185d7bcbe9529e36a1` |

- 用途：证明 `common/game` + `platforms/taptap` 新路径能完整走通构建链（隔离副本 → 发布资源 → 调试代码剥离 → typecheck → 宿主 UTF-8 门禁 → Creator Tap 转换 → ZIP 完整性）。源码未改动，`originalSourceChanges=[]`，源清单 330 项，SHA `bd1dfb0d…347e6f`。
- 包身份：398 条目 / 77 PNG，解压 5,262,447 字节；`hostUtf8Gate=PASS`（110 样本 / 660 比较 / 6 种宿主模式）；`creatorExitCode=36`（3.8.8 BUILD_SUCCESS）。
- 同一源码另行构建 Web release `20261115-restructure-web-01` 并做浏览器冒烟：首页与对局 HUD 正常，无应用级报错，见 [smoke 证据](../../evidence/Acceptance/20261115-restructure-web-smoke/result.json)。
- `runtimeVerified=false`，`status=LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。**未上传、未真机、未提审、未发布**。
- 结构说明见 [docs/58](../../docs/project/engineering-log.md#早期迁移与平台证据)。

## 2026-11-08 经典杯全服排行榜候选（已被取代，包体已于 2026-11-15 清理）

| buildId | 版本 | 字节 | SHA256 |
|---|---|---|---|
| `20261108-classic-leaderboard-tap-candidate-01` | 1.7.4 | 3,047,125 | `81505b87bfefa4934b66c43a3ad7cd8b5bf55fe99d7a94c074d89b3a53301db8` |

- 后台只读查询确认《奶茶挤挤》下的「经典 · 全服最高分」为永久榜，客户端 ID 为 `asc4ebjuhpg4o14oyw`。白名单状态、账号成员、排序和最高分规则待核对。
- 解包确认 `assets/main/index.js` 含排行榜调用和本轮 buildId，包内配置为该客户端 ID 与规则版本 `design-v0.8-cup-relief-01`，`game.json` 的产品版本为 `1.7.4`。配置与合同镜像、构建副本类型检查、宿主 UTF-8 检查（660 次比较）、ZIP 完整性和派生资源核验均通过。
- `runtimeVerified=false`。开发测试上传、`package_id` 和自测入口回读、真机验证待完成。 [构建记录](../../evidence/TapTap/20261108-classic-leaderboard-tap-candidate-01/result.json)

## 2026-11-08 docs55 整改候选（已被取代，包体已于 2026-11-15 清理）

| buildId | 版本 | 字节 | SHA256 |
|---|---|---|---|
| `20261107-docs55-fix-tap-candidate-01` | 1.7.0 | 3,043,339 | `3c5aa6a18fe6dc9de7fff6cc76bd000cfec7176eb83e7e7948596620b158b7fe` |

- 本轮按 docs55 整改：FIX-01 麻薯子体投影改用真实杯壁几何；FIX-02 结算摘要 `topGenerated` 校验并对旧规则档兼容；FIX-03 更新过期 BP-01 并补两组回归；PERF-01 只优化实测命中的 HUD 文本重写、背景适配与视图 Set 复用、单次快照提交。
- 功能验收（本地）：真实 Box2D 两颗芋泥合成一颗麻薯 → +600、`topGenerated.mochi=1`、芋泥计数保留、tick 继续；同局结算后双槽回读 run=null、runId/score/三计数/纪录一致，刷新后一致。
- 回归与门禁：`verify_rewarded_shake.cjs` 207 通过 / 0 失败；typecheck 0 错误；config/contract 镜像逐字节一致；`verify:host-utf8` PASS（110 样本/660 比较/6 模式）；`verify_runtime_art.py` PASS（71 图）。
- 包身份：396 条目 / 215 文件 / 77 PNG，解压 5,227,302 字节；`assets/main/index.js` 含本 buildId 与 `design-v0.8-cup-relief-01`、`topGenerated`、`IngredientRemoved`，无 `__P1B_*` 调试 API；包内配置 L7=250、L8=380、L9=600，每局免费夹取 2 次；317 项源清单，`originalSourceChanges=[]`。
- 性能（本地替代设备）：同一桌面 headless 会话前后对照 >50ms 帧 28→11、update 峰值 7.1→4.5ms；PCNM00 缺席，本地数据不代表官方卡顿率。[对照数据](../../evidence/Docs55/perf/local-desktop-before-after.json)
- `runtimeVerified=false`，`status=LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。**未上传、未真机、未提审、未发布**。
- 证据目录：`evidence/TapTap/20261107-docs55-fix-tap-candidate-01/`。
- 待关闭：上传后记录平台 `package_id` 与专属自测入口，核对手机顶部 buildId；取同一 ZIP 的官方报告确认 PCNM00 卡顿率 ≤2.8% 及其余机型准入；广告未开通 → ADS-01 BLOCKED；ADB 无设备 → HOST-01 NOT_RUN。

## 历史：上一轮夹出一颗候选（已被取代，包体已于 2026-11-15 清理）

| buildId | 版本 | 字节 | SHA256 |
|---|---|---|---|
| `20261107-cup-relief-tap-candidate-01` | 1.7.0 | 3,043,266 | `cf2086af66e9c2d28e9af073a05d4d51dc9eb9b783391a5797b531f6430d52ed` |

- 该轮按 docs54 实施「夹出一颗」替换颠杯并调整 L7/L8/L9 计分；独立验收发现麻薯合成投影报错与结算摘要拒收，已在本轮修复，其包体不再作为交付候选。


## 历史构建（包体已清理，仅保留索引）

以下候选的 ZIP、Web 构建和逐轮证据已在 2026-11-07 清理中删除或移出项目（归档位置见 [历史资料与清理](../../docs/archive-location.md)）。仅保留 buildId/SHA 以便核对历史，不能当作现行可下载产物。

| buildId | 版本 | 字节 | SHA256 |
|---|---|---|---|
| `20261107-guard02-tap-candidate-01` | 1.7.3 | 3,040,925 | `b7a8d0acf69b172ead446602ea8e8b47be8fb939c972d4e9d44d8bb7c3b2147f` |
| `20261107-bump01-tap-candidate-01` | 1.7.2 | 3,036,668 | `fd7239e226f9e5a1acd07cdb7c55fe6c84faa52fe996f266b65eddc8870e8b11` |
| `20261107-host6-gate-candidate-01` | 1.7.1 | 3,035,417 | `ba395b0c13f11735217b7d99a3c01f83f6090155a87f44f861c2219c4661b287` |
| `20261107-host5-utf8-candidate-01` | 1.7.0 | 3,035,170 | `b0a3217d9b4e1442a6228390c3b732eae90bc559b400cd902710fa527077b840` |
| `20261107-host4-textencoder-candidate-01` | 1.6.0 | 3,035,200 | `a125f699f34b48f7640073139f54099170688051b7a5786a7332d184ebf310cc` |
| `20261106-adfix2-tap-candidate-01` | — | 3,030,312 | `94baeac3409b4109d397f922db095e6b0df6d6e639a1b826f38fdd5ee231bc89` |
| `20261106-adfix-tap-candidate-01` | — | 3,030,025 | `84a1db3fe6bdbc6d8ff8907ee013477196002f15591a7f7715e174e4044f9b85` |
| `20261105-host-revive-v3-tap-release-01` | — | 3,026,101 | `b2c3519df4371255346590a583c0413260c003d3b56b6a8842e36f18640a57e7` |
| `20261104-spill-revive-tap-02` | — | — | `f768704568d3c43a7122f2a205a79f253650026c3a6a13d4512a0e7ddcd93a3e` |

- 平台事实（历史记录）：开发包 `444838` 对应 host6，平台版本显示 1.7.0、大小 3,035,417 字节；其自测二维码截图已归档。真实 Tap 宿主开局、真实激励广告和启动内存曲线仍未闭环。
