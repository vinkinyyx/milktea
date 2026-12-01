# 项目当前进度

截至 2026-12-01，经典杯已具备自动落料、按住杯体移动、九级自然合成、夹出一颗、生成统计、结算与本地续局。现行玩法和需求编号见 [玩法规格](../design/gameplay.md)。五款奶茶、云存档、券、录屏奖励和挑战仍按 [路线图](roadmap.md) 跟踪。

| 目标 | 已核对 | 待验证或接入 |
| --- | --- | --- |
| 共享工程 | 类型、设计与契约镜像、71 张运行图，通过 211 项既有回归 | 以真机样本评估平衡和性能 |
| Web 调试预览 | Edge 操作排行降级、返回首页、开局和浏览器持久存档，进入 PLAYING | 实体手机和平台宿主 |
| TapTap | 本地转换、ZIP 完整性、宿主 UTF-8 模拟、适配隔离与榜单 ID | 开发包上传后比对 package_id、专属入口和手机 buildId，再测真机开局、续局、广告、榜单与官方性能 |
| 抖音 | 本地构建、AppID、ZIP 完整性和适配隔离 | 开发者工具导入、真机开局续局、真实广告和 native 榜单 |
| 微信 | v1-31 本地构建，微信 AppID、ZIP 与新分享封面回读，主域 9/9、子域 16/16、共享 211/211；v1-30 DevTools 曾通过进入和返回 | 当前同包的真实好友榜授权与双账号成绩、分享接收端、iOS/Android 拖动和续局，以及后台资质与审核 |

- 工程为 Cocos Creator 3.8.8，公共参数和类型在 common/config 和 common/contracts。平台构建从 [三端目录](../../platforms/README.md) 进入。当前产品不提供广告奖励或广告复活。
- 当前 [TapTap 候选](../../output/taptap-upload/CURRENT-CANDIDATE.md) 为 20261118-platform-isolation-tap-02。抖音候选为 [20261118-platform-isolation-douyin-01](../../evidence/Douyin/20261118-platform-isolation-douyin-01/result.json)。Web 为 20261118-platform-isolation-web-01。两端当前候选均为本地产物。
- 当前微信候选为 [v1-31](../../build-artifacts/cocos-wechat-minigame-build/20261201-wechat-v1-31-share-cover/wechatgame/)，ZIP SHA-256 `993c2aeda4294098716ece6d4d73f61ebee3b7dd2a5cd71a1064b49f5f719486`，主包 4,139,321 / 4,194,304 字节。详细证据见 [微信验收记录](../../platforms/wechat/docs/validation-record.md)。
- 下一轮按 [验收手册](../qa/acceptance.md) 核对同包身份及宿主行为。新构建使用新的 buildId，平台上传和提审须取得对应授权。
- [工程变更与证据](engineering-log.md) · [开发与交付](../engineering/workflow.md) · [项目记忆](../../memory/PROJECT_MEMORY.md) · [历史归档](../archive-location.md)
