# 抖音小游戏文档

本目录只放**以抖音小游戏平台为实施与验收对象**的文档。共用玩法、物理、计分、存档规则在 [`docs/`](../../../docs/README.md)。

| 文档 | 内容 |
| --- | --- |
| [57-douyin-minigame-port.md](57-douyin-minigame-port.md) | 抖音接入设计、官方依据、平台适配点、门禁结果与阻断项 |

## 平台资产位置

- 配置：[`platforms/douyin/config/`](../config/)（AppID、激励视频策略、复活策略、榜单分区）
- 构建：[`platforms/douyin/tools/build_douyin_minigame.py`](../tools/build_douyin_minigame.py)（Creator 目标 `bytedance-mini-game`）
- 运行时适配：[`common/game/assets/scripts/platform/douyin/`](../../../common/game/assets/scripts/platform/douyin/)

## 命令

```powershell
python -X utf8 platforms/douyin/tools/build_douyin_minigame.py --build-id NEW_UNIQUE_DOUYIN_ID --version 1.8.0
```

`platforms/douyin/config/douyin-minigame.json` 的 AppID 为空时，构建会产出本地目录并标记 `requiresAppId=true`，该产物不能导入开发者工具或上传。

## 未完成

AppID 未配置、抖音开发者工具未安装、真实激励视频未开通、native 榜单与真机启动/性能 NOT_RUN。本地构建通过不等于宿主验收。
