# common · 公共开发内容

两个平台共用的一切都在这里，平台专属内容在 [`../platforms/`](../platforms/README.md)。

| 目录 | 内容 | 备注 |
| --- | --- | --- |
| `game/` | Cocos Creator 3.8.8 工程 | 唯一一份玩法源码；`assets/scripts/platform/{shared,taptap,douyin}` 是运行时平台分层 |
| `config/` | `design-baseline.json` 等 | 参数唯一源；改动后用 `tools/sync_design_config.py` 校验工程镜像 |
| `contracts/` | `types.ts`、OpenAPI、示例 | 类型唯一源；改动后用 `tools/sync_client_contracts.py` 校验工程镜像 |
| `tools/` | 门禁、同步、构建与校验脚本 | 入口见 [`tools/README.md`](tools/README.md) |
| `assets/`、`assets2/` | 素材原稿与补充原稿 | 只读原稿；来源见 [`assets/README.md`](assets/README.md) |
| `audio/` | 音频原稿与渲染工具 | 保留许可证与母版 |
| `skills/`、`research/` | 技能快照与调研 | 由 `validate_design.py` 校验快照哈希 |

`game/assets/` 是**游戏运行素材**（Cocos 资源），与 `assets/`（素材原稿）不是同一目录，不要互相覆盖。

工程内的 `game/extensions/taptap-minigame-tools/` 是 TapTap 构建扩展。Cocos 要求扩展随工程目录放置，因此它保留在共用工程内，但它只服务 Tap 构建，抖音构建不使用。
