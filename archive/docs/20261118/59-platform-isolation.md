# 三端目录迁移与验证日志

## 2026-11-18 目录迁移

| 内容 | 当前目录 |
| --- | --- |
| 玩法框架、场景、运行资源、双槽存档 | [common/game/](../common/game/README.md) |
| 共享文档 | [docs/](README.md) |
| 共享原稿 | [common/assets/](../common/assets/README.md)、common/assets2/、common/audio/ |
| TapTap 宿主适配、配置、转换扩展、构建与操作文档 | [platforms/taptap/](../platforms/taptap/docs/README.md) |
| 抖音宿主适配、配置、构建、移植与 P2 封测文档 | [platforms/douyin/](../platforms/douyin/docs/README.md) |
| 微信平台入口、接入合同和未完成项目 | [platforms/wechat/](../platforms/wechat/docs/README.md) |

各平台适配的 Cocos .meta 跟随源码迁移，现有 UUID 保留。共享工程的 ActivePlatforms 默认空列表，由小游戏构建脚本在隔离副本生成目标注册。广告、榜单和存档调用由平台合同转发。TapTap 的榜单 ID 保持原值，配置移至平台目录。玩法参数、存档键与格式、原始素材保持原样。

TapTap 的 Creator 转换扩展 1.2.2 和历史构建配置从共享目录移入 TapTap 目录。只在 TapTap 隔离构建中挂载该扩展。网页版使用共享工程构建，平台功能不可用时沿用本机纪录及对应提示。

## 验证

| 校验 | 结果 |
| --- | --- |
| 共用 TypeScript、设计与类型镜像、交接脚本 | 通过 |
| 共用素材与现有玩法回归 | 素材 71 图检查通过。玩法、激励视频、排行榜适配、存档回归 211 项通过 |
| TapTap | `20261118-platform-isolation-tap-02`，Creator 构建、Tap 转换、ZIP 完整性与派生素材核对通过。 [构建证据](../evidence/TapTap/20261118-platform-isolation-tap-02/result.json) |
| 抖音 | `20261118-platform-isolation-douyin-01`，Creator 构建和 ZIP 完整性通过，包内 AppID 与配置吻合。 [构建证据](../evidence/Douyin/20261118-platform-isolation-douyin-01/result.json) |
| 微信接口 | 仅装入微信适配并通过类型检查。模拟存在微信全局对象时，预留适配仍返回能力不可用 |
| Web 调试预览 | Edge 393×852 实际点击排行、返回首页、开始新局并跳过教程。榜单降级文案正常，对局进入 PLAYING，小料落下，浏览器持久存档修订号为 4。控制台有 favicon 404 和 Cocos 视口相关告警。 [预览构建](../evidence/CupAuto/20261118-platform-isolation-web-01/web/build-result.json) |
| 平台隔离 | 回读暂存工程与实际 ZIP，确认两端分别只有各自适配；Tap 榜单 ID 仅进入 Tap 包，Tap 扩展仅进入 Tap 暂存工程。 [核验结果](../evidence/maintenance/20261118-platform-isolation/result.json) |

TapTap 首次构建在类型门禁发现降级广告错误缺少 retryable，补齐后用新的 buildId 重建通过。 [首次日志](../evidence/TapTap/20261118-platform-isolation-tap-01/typecheck.log)

现有包体验证均在本地完成。TapTap 与抖音真机启动、续局、真实广告、真实榜单与平台审核仍待完成。微信处于接口预留阶段。

## 项目入口

[项目约定](../AGENTS.md) · [项目记忆](../memory/PROJECT_MEMORY.md) · [当前进度](22-current-progress-and-resume.md) · [上次重构日志](58-project-restructure.md)
