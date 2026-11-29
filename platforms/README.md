# 小游戏平台

共享工程位于 [common/game](../common/game/README.md)。三个平台的接入代码、配置与文档各自在自己的目录维护。

| 平台 | 运行时源码 | 本地构建 | 文档 |
| --- | --- | --- | --- |
| TapTap | [runtime/](taptap/runtime/) | Creator 先构建中间包，再用随暂存工程装入的 Tap 扩展转换为 game.zip | [TapTap](taptap/docs/README.md) |
| 抖音 | [runtime/](douyin/runtime/) | Creator bytedance-mini-game 目标，输出 douyin-minigame.zip | [抖音](douyin/docs/README.md) |
| 微信 | [runtime/](wechat/runtime/) | 独立 Creator `wechatgame` 候选构建 | [微信接入](wechat/docs/README.md) |

共用 [PlatformAdapter](../common/game/assets/scripts/platform/shared/PlatformAdapter.ts) 定义宿主识别、同步存储、激励视频和排行榜接口。各端在 runtime/index.ts 导出 createPlatform。构建脚本先复制共用工程，再由 [stage_platform_runtime.py](../common/tools/stage_platform_runtime.py) 复制目标 runtime（含 .meta），在隔离副本生成静态导入。广告和复活策略也只覆盖目标副本。Creator 编辑器和 Web 使用空的平台入口以及原有的浏览器存档路径。

在仓库根运行，每次使用一个新的 buildId。

```powershell
python -X utf8 platforms/taptap/tools/build_taptap_minigame.py --build-id NEW_UNIQUE_TAP_ID --version 1.8.0
python -X utf8 platforms/douyin/tools/build_douyin_minigame.py --build-id NEW_UNIQUE_DOUYIN_ID --version 1.8.0
python -X utf8 platforms/wechat/tools/build_wechat_minigame.py --build-id NEW_UNIQUE_WECHAT_ID --version 0.1.0
```

[当前平台状态和证据](../docs/project/current.md)
