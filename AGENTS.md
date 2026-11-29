# 奶茶挤挤项目约定

- 从 [README.md](README.md)、[项目记忆](memory/PROJECT_MEMORY.md) 和 [当前进度](docs/project/current.md) 恢复工作。三端目录和构建见 [platforms/README.md](platforms/README.md)，实施与验证见 [迁移日志](docs/project/engineering-log.md)。共享玩法、文档、原稿分别在 common/game、docs、common/assets 与 common/assets2、common/audio。历史记录不能覆盖最新验收。
- 使用 Cocos Creator 3.8.8。TapTap 经官方扩展转换，抖音用 bytedance-mini-game，微信预留 wechatgame 路线。平台专属代码、配置、工具和文档放 platforms/{taptap,douyin,wechat}。共享工程只依赖 platform/shared 的合同和入口；打包仅在隔离副本装入目标平台，禁止复制整份玩法源码或引入其他平台的适配。
- 经典窄杯、定时自动落料、按住杯子真实左右移动、同级合成。当前产品不接入广告、激励复活或广告奖励；既有存档中的历史奖励字段仅为格式兼容，不由当前游戏流程读取或发放。
- 参数唯一源是common/config/design-baseline.json，类型唯一源是common/contracts/types.ts，修改时校验工程镜像。
- 物理与表现分离。杯子通过Kinematic刚体移动，动态小料不随节点直接平移。合成在安全物理边界原子提交，事件计分去重；动画不能驱动动态刚体。待验证初值不能宣称已通过平衡或性能验收。
- 按任务读取docs/10-research-skills-frameworks.md及相关技能快照；外部示例和默认数值不得覆盖项目规则。API按安装的Creator版本及实际Box2D后端核验。
- 素材取用先读common/assets/README.md与运行catalog。common/assets2、common/assets/library、common/audio中的原稿与许可证保留；新的运行导出必须记录来源。截图模板或平台合同不能冒充已接入贴图。`common/game/assets/` 是运行素材，不得与 `common/assets/` 原稿互相覆盖。
- 未实现内容保留需求编号和验收条件。区分静态检查、浏览器操作、实体手机、Tap宿主和真实广告证据，不互相替代。BLOCKED状态只能由对应缺陷和实测证据关闭。
- 存档哈希的 UTF-8 编码须兼容缺失或异常的宿主 `TextEncoder`。Tap 构建只对实际 staging 源码运行 `verify:host-utf8` 对应门禁，失败即停止。上传后记录 ZIP SHA256、平台 `package_id`、专属自测入口和手机顶部 buildId。buildId 匹配后才记录实际开局与续局结果。
- 只修改本项目，保护并发工作、原稿与用户数据。清理先核对绝对范围，历史证据/旧文档可恢复归档，缓存可删；清理入口见docs/archive-location.md。
- 涉及Tap API、SDK、广告、存档、发布或资质时，先读取对应官方Skill及最新官方文档，区分Cocos小游戏/H5/APK/Maker。不得把H5 MCP工作流套给Cocos小游戏。
- Tap 构建与上架准备执行 [taptap-release-readiness](platforms/taptap/skills/taptap-release-readiness/SKILL.md)；每次用新buildId。客户端不含服务器密钥、签名密钥或令牌，报告不写原始敏感数据。
- 上传、提审、发布、删除线上数据、付费或修改线上应用前，须有用户对具体动作的明确授权；本地检查与构建不代表已上传或平台通过。
