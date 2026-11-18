# 工程变更与验证日志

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
