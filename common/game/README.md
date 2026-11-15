# 奶茶挤挤 Cocos工程

使用 Creator 3.8.8 打开本目录（`common/game`）。Boot 为玩家入口，源码在 `assets/scripts`，运行图在 `assets/resources/art/p1/v2`；构建时分配 Bundle。

参数与类型由 `../config/design-baseline.json`、`../contracts/types.ts` 同步到工程镜像。工程及 Tap 扩展依赖保留；`library`/`temp` 等导入缓存已清理，首次打开会重新导入。

平台适配只放在 `assets/scripts/platform/{shared,taptap,douyin}/`，构建入口在仓库根 `platforms/{taptap,douyin}/`，不要把整份工程复制到平台目录。

当前状态见[当前事实](../../docs/22-current-progress-and-resume.md)，结构与清理见[重构记录](../../docs/58-project-restructure.md)。原稿、许可证与旧证据见[素材入口](../assets/README.md)和[归档入口](../../docs/archive-location.md)。
