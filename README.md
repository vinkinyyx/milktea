# 奶茶挤挤

《奶茶挤挤》是一款 Cocos Creator 3.8.8 竖屏 2D 小料合成游戏。玩家按住奶茶杯左右移动，接住定时落下的小料。同级小料碰撞后合成升级，玩家每局可夹出两颗小料，次数用完后继续正常游玩，不提供广告奖励或广告复活。

## 平台状态

| 平台 | 当前进度 |
| --- | --- |
| [TapTap](platforms/taptap/docs/README.md) | 小游戏本地转换、ZIP 与平台适配检查通过。真机开局、续局、广告及榜单待验。 |
| [抖音](platforms/douyin/docs/README.md) | 小游戏本地构建、AppID 与 ZIP 检查通过。开发者工具导入、真机、广告及榜单待验。 |
| [微信](platforms/wechat/docs/README.md) | 好友榜视觉改版及本地候选 `20261129-wechat-v1-12` 构建通过；开发者工具模拟器导入后视觉/点按验收、体验权限和双账号真机验收待完成。 |
| Web | 共享工程可在 Creator 中预览。已在 Edge 实测开局、榜单降级和本地存档。 |

候选身份、已验证范围和后续工作见 [当前进度](docs/project/current.md)。

## 本地开发

安装 Cocos Creator 3.8.8、Node.js/npm 和 Python 3。从仓库根目录安装共享工程依赖并运行静态检查。

```powershell
npm ci --prefix common/game
npm run typecheck --prefix common/game
npm run verify:art --prefix common/game
python -B -X utf8 common/tools/validate_design.py
```

用 Creator 打开 `common/game`，从 Boot 场景进入预览。小游戏构建在隔离副本中装入目标端的代码和配置。请按 [三端构建入口](platforms/README.md) 使用对应脚本，TapTap 转换需要完整的 TapTap 构建扩展。依赖、Creator 缓存和生成的包体在本地按需重建。

## 目录

| 路径 | 内容 |
| --- | --- |
| [common/game](common/game/README.md) | 共用工程、场景、物理、玩法、存档与运行资源 |
| [common/config](common/config/) · [common/contracts](common/contracts/) | 共享玩法参数和类型唯一源 |
| [common/assets](common/assets/README.md) | 素材、原稿来源和授权说明 |
| [platforms](platforms/README.md) | TapTap、抖音、微信的适配、配置及专属文档 |
| [docs](docs/README.md) | 现行需求、玩法、美术音频、工程指南与验收 |
| [archive](archive/docs/20261118/README.md) | 整理前的历史文档与阶段手册 |
| [evidence](evidence/) | 平台构建、验收及维护记录 |

[共享开发工具](common/tools/README.md) · [工程变更日志](docs/project/engineering-log.md) · [项目约定](AGENTS.md) · [第三方声明](THIRD_PARTY_NOTICES.md)
