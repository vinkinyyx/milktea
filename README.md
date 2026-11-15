# 奶茶挤挤

竖屏 2D 奶茶小料合成游戏。Cocos Creator 3.8.8 同一套共用内核，分别产出 TapTap 小游戏 `game.zip` 与抖音小游戏包。

**2026-11-15 目录重构（当前结构入口）**：共享开发内容统一收进 `common/`，平台差异只在 `platforms/{taptap,douyin}/`；平台专属文档已分别移入 `platforms/taptap/docs/` 与 `platforms/douyin/docs/`。映射、清理与验收见 [项目结构重构记录](docs/58-project-restructure.md)。

## 目录分工

| 路径 | 归属 | 内容 |
| --- | --- | --- |
| `common/game/` | 公共 | Cocos Creator 3.8.8 工程（共用玩法内核、运行素材、场景） |
| `common/config/` | 公共 | 参数唯一源 `design-baseline.json` 与素材库设置 |
| `common/contracts/` | 公共 | 类型唯一源 `types.ts`、OpenAPI 与示例 |
| `common/tools/` | 公共 | 镜像同步、门禁、构建与校验脚本 |
| `common/assets/`、`common/assets2/`、`common/audio/` | 公共 | 素材原稿、补充原稿与音频（只读原稿） |
| `common/skills/`、`common/research/` | 公共 | 技能快照与调研资料 |
| `platforms/taptap/` | TapTap | MiniApp/广告/复活配置、构建转换脚本、Tap 专属文档 |
| `platforms/douyin/` | 抖音 | AppID/广告/复活/榜单配置、`bytedance-mini-game` 构建脚本、抖音专属文档 |
| `docs/` | 公共 | 需求、设计、验收、进度与平台文档索引 |
| `build-artifacts/`、`evidence/`、`output/` | 生成物 | 本地候选包、证据 JSON 与交付清单 |
| `软著申请材料/` | 交付物 | 软著登记原稿材料 |

运行时平台分层仍在共用工程内：`common/game/assets/scripts/platform/{shared,taptap,douyin}/`。Tap 构建扩展 `common/game/extensions/taptap-minigame-tools/` 由 Cocos 要求随工程放置，不是共用逻辑。

## 当前状态

- TapTap：本地候选已构建并解包核对，状态 `LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`；未上传、未真机、未提审。
- 抖音：本地候选 `20261115-douyin-port-02` 已构建；AppID 为空、开发者工具未安装、真实广告未开通，`runtimeVerified=false`。
- 本次重构后已用新路径重建 Tap 候选并复跑门禁，结论见 [docs/58](docs/58-project-restructure.md)。

## 入口

- [当前事实与待办](docs/22-current-progress-and-resume.md)
- [文档导航](docs/README.md)、[开发交接](docs/13-developer-handoff.md)、[工具命令](common/tools/README.md)
- [TapTap 小游戏文档](platforms/taptap/docs/README.md)、[抖音小游戏文档](platforms/douyin/docs/README.md)
- [唯一候选及 SHA](output/taptap-upload/CURRENT-CANDIDATE.md)
- [素材与来源](common/assets/README.md)、[历史归档与清理记录](docs/archive-location.md)

共用参数来源是 `common/config/design-baseline.json`，配置镜像校验通过；类型源 `common/contracts/types.ts` 与工程镜像逐字节一致。两份平台广告策略默认关闭且未填真实广告位。五款、云档、奖励券仍属于后续需求。
