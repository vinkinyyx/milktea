# 奶茶挤挤项目记忆

- 游戏工程使用 Cocos Creator 3.8.8。经典窄杯、自动落料、按住杯子真实左右移动、同级合成。杯体用 Kinematic 刚体驱动，动态小料和动画分离。
- 公共参数以 common/config/design-baseline.json 为准。公共类型以 common/contracts/types.ts 为准。改动后使用对应同步工具，并核对和 Cocos 镜像逐字节一致。共享存档通过双槽提交和 UTF-8 SHA 校验，迁移平台代码时保持存档键与格式兼容。
- 共用设计和验收在 [docs](../docs/README.md)。运行素材在 common/game/assets。美术、音频原稿与许可保留在 common/assets、common/assets2、common/audio。
- 平台实现从 [platforms](../platforms/README.md) 查找。TapTap 和抖音有独立适配和构建。微信首版本地候选及宿主能力见 [微信接入](../platforms/wechat/docs/README.md) 和 [当前进度](../docs/project/current.md)；体验权限和真机回读待验。
- 当前产品关闭广告奖励与广告复活；夹出次数用完后继续正常游玩，洒出按普通结算处理。历史存档字段保持兼容。微信专属验收见 [微信接入](../platforms/wechat/docs/README.md)。
- TapTap 包体用其转换扩展产出。抖音使用 Creator 的 bytedance-mini-game。微信使用独立 wechatgame 路线。各平台构建只挂载本端实现，检查共用工程从 [common/tools](../common/tools/README.md) 开始。
- 进度、候选包和已验证范围维护在 [当前事实](../docs/project/current.md)。构建变化写进 [迁移与验证日志](../docs/project/engineering-log.md)。上传、提审、发布和线上配置以明确授权及平台回读为准。
