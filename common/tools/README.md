# 工具入口

公共工具在 `common/tools/`，平台构建脚本在 [`platforms/*/tools/`](../../platforms/README.md)。所有命令都在**项目根**执行。

当前事实与待办见[当前进度](../../docs/project/current.md)，结构与验证见[三端隔离日志](../../docs/project/engineering-log.md)。

## 现有检查

```powershell
python -X utf8 common/tools/sync_design_config.py --check
python -X utf8 common/tools/sync_client_contracts.py --check
npm run typecheck --prefix common/game
npm run verify:art --prefix common/game
node common/tools/verify_rewarded_shake.cjs
node common/tools/verify_host_utf8.cjs
```

`verify_rewarded_shake` 在 `build-artifacts/rewarded-tests` 下建独立的回归副本；该目录是缓存。现有 211 项覆盖原场景加抖音广告/榜单/存储 4 项；额外复活故障复现位于 `evidence/Acceptance/20261105-tap-host-review/probe-revive-boundaries.cjs`。

## 构建

每次使用新唯一 ID，不能照抄现有候选 ID：

```powershell
python -X utf8 common/tools/build_cupauto_web.py --build-id NEW_UNIQUE_WEB_ID --mode release
python -X utf8 platforms/taptap/tools/build_taptap_minigame.py --build-id NEW_UNIQUE_TAP_ID --version 1.8.0
python -X utf8 platforms/douyin/tools/build_douyin_minigame.py --build-id NEW_UNIQUE_DOUYIN_ID --version 1.8.0
```

版本示例不表示后台已接受。构建使用隔离副本，调用 `prepare_p1c_release_assets`；发布构建经 `strip_p1c_release_debug` 剥离调试分支。Tap 扩展和各端运行适配分别从其平台目录复制到隔离副本。

## 派生资源核验

原稿使用 `verify_runtime_art.py` 严格检查。优化包使用派生核验，不把原稿哈希直接套给缩放后的 PNG：

```powershell
python -X utf8 common/tools/verify_optimized_assets.py --build-id <buildId> --evidence-dir evidence/TapTap/<buildId> --package build-artifacts/cocos-taptap-minigame-build/<buildId>/TapBuild/game.zip
```

`optimize_runtime_assets` 只处理隔离镜像；`prepare_v2_art` 是素材重导出工具，prepare/install 均按需使用，不要把旧安装清单覆盖当前素材。

## 历史

一次性清理脚本、计划、执行日志与复核位于[清理记录](../../evidence/maintenance/20261105-project-cleanup)。历史文档与包体位置见[归档入口](../../docs/archive-location.md)。`validate_design.py` 检查现行文档链接、设计配置、契约和阶段用例。加 --build 可将网页版导出到 build-artifacts/document-export/。
