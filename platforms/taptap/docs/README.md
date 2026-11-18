# TapTap 小游戏文档

本目录只放**以 TapTap 平台为实施与验收对象**的文档。共用玩法、物理、计分、存档规则在 [`docs/`](../../../docs/README.md)。

| 文档 | 内容 |
| --- | --- |
| [51-development-closure-masterplan.md](51-development-closure-masterplan.md) | host5 之后开发闭环总设计、TextEncoder 修复边界、门禁与执行提示词 |
| [56-classic-global-leaderboard.md](56-classic-global-leaderboard.md) | 经典杯全服排行榜客户端实现、回执严格校验整改与验收 |

> 原 `38-taptap-minigame-current.md`（Tap 入口现状）内容已被 51 与 [当前事实](../../../docs/project/current.md) 取代，2026-11-15 合并后删除。

## 平台路线

Creator 3.8.8 + 构建暂存时装入的 Tap 扩展 1.2.2，经中间构建转换为 Tap 小游戏，不是 H5 托管或 APK。配置在 [`platforms/taptap/config/taptap-minigame.json`](../config/taptap-minigame.json)，真实 Tap 宿主开局、真实广告与性能仍待验收。

## 平台资产位置

- 配置：[`platforms/taptap/config/`](../config/)（MiniApp ID、榜单 ID、激励视频策略、复活策略）
- 构建：[`platforms/taptap/tools/build_taptap_minigame.py`](../tools/build_taptap_minigame.py)
- 运行时适配：[runtime/](../runtime/)
- Creator 扩展：[extensions/taptap-minigame-tools/](../extensions/taptap-minigame-tools/)。使用已安装的 1.2.2 完整扩展目录（包括 dist 和转换器依赖），构建时复制到隔离工程。
- 候选清单：[`output/taptap-upload/CURRENT-CANDIDATE.md`](../../../output/taptap-upload/CURRENT-CANDIDATE.md)

历史编辑器构建配置在 [editor-profile/](../editor-profile/)，由平台脚本生成的当次配置用于实际构建。官方转换路径见 [Cocos 引擎适配](https://developer.taptap.cn/minigameapidoc/dev/engine/Cocos-Laya-Egret/)。

## 命令

```powershell
python -X utf8 platforms/taptap/tools/build_taptap_minigame.py --build-id NEW_UNIQUE_TAP_ID --version 1.8.0
```

每次构建必须使用新 buildId。构建成功只代表本地转换通过（`LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`），不代表已上传或宿主验收。
