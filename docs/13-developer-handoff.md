# 当前开发交接

先读[当前事实](22-current-progress-and-resume.md)与[结构重构记录](58-project-restructure.md)，随后按其中最新一节执行。复活业务与持久化要求以[docs43及其分册](43-spill-revive-performance-design.md)为依据；不要执行历史归档中的旧阶段队列。

工程：`common/game`（Cocos Creator 3.8.8，Boot 为玩家入口）。唯一配置与类型源是 `common/config/design-baseline.json`、`common/contracts/types.ts`。物理固定步、真实刚体移杯、原子合成与事件去重保持；动画不能直接驱动物理。

[工具入口](../common/tools/README.md)列出实际检查与构建命令；[Tap 闭环设计](../platforms/taptap/docs/51-development-closure-masterplan.md)与[抖音入口](../platforms/douyin/docs/57-douyin-minigame-port.md)记录候选和未验证项。使用新 buildId，不覆盖已有证据。不把回归通过或构建成功当作 Tap 真机通过。

素材原稿和运行资源保留，见[素材说明](../common/assets/README.md)。导入缓存已清理，首次打开编辑器会重新导入；工程及 Tap 扩展的现用 node_modules 保留。旧阶段资料和包体见[归档入口](archive-location.md)。
