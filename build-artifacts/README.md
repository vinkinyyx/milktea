# Cocos 构建产物

本目录只放**可重建的构建输出**与隔离源码快照；证据 JSON、日志与验收结论在 `../evidence/`，交付索引在 `../output/`。历史构建与旧阶段产物见 `../docs/archive-location.md`。

| 目录 | 内容 |
| --- | --- |
| `cocos-taptap-minigame-build/` | TapTap 小游戏 `game.zip` |
| `cocos-douyin-minigame-build/` | 抖音小游戏 `douyin-minigame.zip` |
| `cocos-p1b-build/` | Web 调试/Release 构建 |
| `cocos-p1b-build-source/` | 隔离源码副本（构建时生成，可随时删除） |
| `rewarded-tests/` | `verify_rewarded_shake.cjs` 的临时工作区（可随时删除） |

## 2026-11-18 本轮构建

| 平台 | buildId | 说明 |
| --- | --- | --- |
| TapTap | 20261118-platform-isolation-tap-02 | `cocos-taptap-minigame-build/20261118-platform-isolation-tap-02/TapBuild/game.zip` |
| 抖音 | 20261118-platform-isolation-douyin-01 | `cocos-douyin-minigame-build/20261118-platform-isolation-douyin-01/douyin-minigame.zip` |
| Web | 20261118-platform-isolation-web-01 | 共享工程调试预览，已通过浏览器冒烟 |

TapTap 和抖音目录保留当前 ZIP。Web 目录保留最新可打开的预览。旧包、隔离工程、重复解包和临时文件的位置见 [2026-11-18 清理归档](../docs/archive-location.md#2026-11-18-候选与缓存清理)。

候选索引与 SHA 见 [TapTap 当前候选](../output/taptap-upload/CURRENT-CANDIDATE.md)，抖音状态见 [抖音平台文档](../platforms/douyin/docs/README.md)，构建命令见 [工具入口](../common/tools/README.md)。

## 已清理（2026-11-15）

`20261107-cup-relief-tap-candidate-01`、`20261107-docs55-fix-tap-candidate-01`、`20261108-classic-leaderboard-tap-candidate-01`、`20261115-douyin-port-01`、`20261115-douyin-port-02`、`20261107-docs55-debug-01|02`、`20261108-classic-leaderboard-web-01|02`、全部隔离源码副本、Creator 用户数据目录。对应证据 JSON 仍在 `../evidence/`。

## 约定

- 每次构建必须使用新 buildId；已存在的目录不会被覆盖。
- 隔离源码副本与 Creator 用户数据都是缓存，可随时删除，不影响源码与证据。
- 调整输出位置改对应脚本的 `staged` / `output` 变量：`../platforms/taptap/tools/build_taptap_minigame.py`、`../platforms/douyin/tools/build_douyin_minigame.py`、`../common/tools/build_cupauto_web.py`。
