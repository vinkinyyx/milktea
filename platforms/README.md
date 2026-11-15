# 平台分层

共用游戏源码、配置、素材与工具在 `../common/`。**不要为单个平台复制整份工程**；平台差异只放在本目录和 `../common/game/assets/scripts/platform/`。

| 目录 | 内容 |
| --- | --- |
| `taptap/config/` | TapTap MiniApp ID、激励视频与复活策略 |
| `taptap/tools/` | TapTap 小游戏构建、转换与 ZIP 产出 |
| `taptap/docs/` | TapTap 专属文档（当前形态、开发闭环、全服排行榜） |
| `douyin/config/` | 抖音 AppID、激励视频与复活策略、榜单分区 |
| `douyin/tools/` | 抖音 `bytedance-mini-game` 构建与 ZIP 产出 |
| `douyin/docs/` | 抖音专属文档（移植设计、官方依据、门禁与阻断） |

## 运行时分层

```
common/game/assets/scripts/platform/
  shared/     宿主识别、广告工厂、排行榜契约（平台无关）
  taptap/     TapTap 激励视频与榜单
  douyin/     抖音激励视频与 native 榜单
```

## 命令

```powershell
python -X utf8 platforms/taptap/tools/build_taptap_minigame.py --build-id NEW_UNIQUE_TAP_ID --version 1.8.0
python -X utf8 platforms/douyin/tools/build_douyin_minigame.py --build-id NEW_UNIQUE_DOUYIN_ID --version 1.8.0
```

每次构建必须使用新 buildId。抖音 AppID 为空时构建会产出本地目录并标记 `requiresAppId=true`，该产物不能导入开发者工具或上传。

## 文档

- [TapTap 小游戏文档](taptap/docs/README.md)
- [抖音小游戏文档](douyin/docs/README.md)
