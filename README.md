# 奶茶挤挤

《奶茶挤挤》是一款 Cocos Creator 3.8.8 竖屏 2D 小料合成游戏。玩家按住奶茶杯左右移动，接住定时落下的小料。同级小料碰撞后合成升级，玩家每局可夹出两颗小料，次数用完后继续正常游玩，不提供广告奖励或广告复活。

## 平台状态

| 平台 | 当前进度 |
| --- | --- |
| [TapTap](platforms/taptap/docs/README.md) | 小游戏本地转换、ZIP 与平台适配检查通过。真机开局、续局、广告及榜单待验。 |
| [抖音](platforms/douyin/docs/README.md) | 小游戏本地构建、AppID 与 ZIP 检查通过。开发者工具导入、真机、广告及榜单待验。 |
| [微信](platforms/wechat/docs/README.md) | 候选 `20261201-wechat-v1-31-share-cover` 本地构建通过：AppID、ZIP 与新分享封面回读，主域 9/9、子域 16/16、共享 211/211；v1-30 已在微信开发者工具验证进入与返回。真实好友榜授权与双账号成绩、分享接收方、iOS/Android 拖动和续局待验。 |
| Web | 共享工程可在 Creator 中预览。已在 Edge 实测开局、榜单降级和本地存档。 |

候选身份、已验证范围和后续工作见 [当前进度](docs/project/current.md)。

## 当前候选

| 平台 | buildId | 状态 |
| --- | --- | --- |
| TapTap | `20261118-platform-isolation-tap-02` | 本地转换与完整性检查通过，待上传真机 |
| 抖音 | `20261118-platform-isolation-douyin-01` | 本地构建与完整性检查通过，待开发者工具导入 |
| 微信 | `20261201-wechat-v1-31-share-cover` | 主包 4,139,321 / 4,194,304 字节，ZIP SHA-256 `993c2aeda4294098716ece6d4d73f61ebee3b7dd2a5cd71a1064b49f5f719486`，待真机与双账号验证 |
| Web | `20261118-platform-isolation-web-01` | 浏览器调试预览 |

构建产物、Creator 缓存和 `node_modules` 不入库，按 [三端构建入口](platforms/README.md) 在本地重建。

## 本地开发

安装 Cocos Creator 3.8.8、Node.js/npm 和 Python 3。从仓库根目录安装共享工程依赖并运行静态检查。

```powershell
npm ci --prefix common/game
npm run typecheck --prefix common/game
npm run verify:art --prefix common/game
node platforms/wechat/tools/verify_wechat_open_data.cjs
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
