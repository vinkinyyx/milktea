# 奶茶挤挤 Cocos工程

使用 Creator 3.8.8 打开本目录（`common/game`）。Boot 为玩家入口，源码在 `assets/scripts`，运行图在 `assets/resources/art/p1/v2`；构建时分配 Bundle。

参数与类型由 `../config/design-baseline.json`、`../contracts/types.ts` 同步到工程镜像。工程依赖保留；`library`/`temp` 等导入缓存已清理，首次打开会重新导入。

共享工程只包含平台合同、空默认入口和预览逻辑。小游戏构建由 [platforms/](../../platforms/README.md) 的入口在隔离副本装入对应适配。

当前状态见[当前事实](../../docs/project/current.md)，结构与清理见[隔离日志](../../docs/project/engineering-log.md)。原稿、许可证与旧证据见[素材入口](../assets/README.md)和[归档入口](../../docs/archive-location.md)。
