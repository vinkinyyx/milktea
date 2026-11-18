# 微信小游戏接入

当前状态为接口预留。[runtime/index.ts](../runtime/index.ts) 提供可装入隔离副本的 createPlatform，宿主识别默认返回 false。微信存档、广告、排行榜和包体构建均待接入。

| 能力 | 接入位置 |
| --- | --- |
| 宿主识别与本地存档 | 实现 PlatformAdapter.matchesHost 和 storage，绑定微信宿主的同步存储并复用共用双槽存档 |
| 激励视频与复活 | 实现 PlatformAdapter.rewardedAd，通过共用 IRewardedAdProvider 返回真实状态；完整观看的宿主回执才能进入奖励流程 |
| 排行榜 | 实现 PlatformAdapter.leaderboard，按实际获批能力选择展示方案；没有平台能力时保留本机纪录 |
| 配置与打包 | 把微信 AppID 和平台策略放在本平台目录，由独立构建入口装入微信 runtime；使用 Creator 3.8 的 wechatgame 目标 |
| 验收 | 微信开发者工具导入、真机开局和续局，按已启用能力验收广告与榜单 |

微信和 TapTap 分别装配。TapTap 使用 wechatgame 作为转换过程中的 Creator 构建目标，微信路线直接生成微信包。

[平台适配合同](../../../common/game/assets/scripts/platform/shared/PlatformAdapter.ts) · [Creator 3.8 小游戏平台文档](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-mini-game.html)
