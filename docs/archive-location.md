# 文档与构建归档

## 2026-11-29 微信候选与证据清理

清理将 27 项旧版本从项目内移出（3,312 个文件，191,468,633 字节），归档位于 `D:/Workspace/TapTap/_cleanup-backups/奶茶挤挤-20261129-build-cleanup`，保留原相对路径。项目内文件数从 63,200 降到 16,615，占用从 2.60 GB 降到 1.09 GB。

- 归档：微信中间候选 `20261129-wechat-v1-01` 至 `v1-07`、`v1-09`、`v1-10`、`v1-11`、`v1-13`、`v1-14` 的包体与证据；`build-artifacts/cocos-p1b-build/20261129-wechat-qa-web-c`；`build-artifacts/qa-wechat-review`；`output/playwright/20261108-classic-leaderboard-web-01|02|03`。
- 直接删除、不承诺恢复：`build-artifacts/cocos-p1b-build-source`（19 份隔离源码副本）、`build-artifacts/rewarded-tests`（12 个临时工作区）、`common/tools/__pycache__`、`platforms/wechat/tools/__pycache__`、空目录 `.screenshots` 与 `build-artifacts/document-export`，共 43,275 个文件、1,428,459,392 字节，均可由现用源码与构建/回归脚本重建。
- 保留：最终微信候选 `20261129-wechat-v1-15`（ZIP SHA-256 复核一致）、整改基线 `v1-12`、被 `next-iteration-review-design.md` 引用的 `v1-08`；杯体拖动改前/改后对照 `20261129-wechat-qa-web-a|b`；当前 TapTap、抖音与 Web 候选；`common/assets`、`common/assets2`、`common/assets/library`、`common/audio` 原稿与许可证；软著申请材料与源码。

[执行记录](../evidence/maintenance/20261129-build-cleanup/execution.jsonl) · [汇总](../evidence/maintenance/20261129-build-cleanup/summary.json)

## 2026-11-18 文档合并

59 份整理前的 Markdown、HTML 和 CSV 已按原相对路径迁至 [项目历史档案](../archive/docs/20261118/README.md)，迁移后逐项核对 SHA256。生成的图像台账和 SVG 保留在原位置。活跃文档从 [分类索引](README.md) 进入。旧作者用语、旧状态、命令和链接在原文中保留供追溯。

## 2026-11-18 候选与缓存清理

清理从项目内移出 21,953 个文件，共 472.18 MiB。归档位于 D:/Workspace/TapTap/_cleanup-backups/奶茶挤挤-20261118-artifact-cleanup，保留原相对路径。归档根目录中的两份旧 ZIP 和 444838 自测图已核对 SHA256，暂存源码、重复解包目录、旧 Web 输出和工具缓存放在其 _regenerable 子目录。

项目内保留最新 TapTap 和抖音 ZIP、最新 Web 调试预览、原始素材、开发依赖、软著资料和验收证据。两个 ZIP 已复核 SHA256 及完整性，Web 入口文件与配置存在。

[旧包与自测图归档清单](../evidence/maintenance/20261118-artifact-cleanup/archive-plan.json) · [缓存移出清单](../evidence/maintenance/20261118-artifact-cleanup/moved-caches.jsonl) · [清理后核验](../evidence/maintenance/20261118-artifact-cleanup/validation.json)

## 既往归档

以下项目外位置来自当时执行记录。本轮盘点时，旧的 _cleanup-backups 路径已不在工作区，记录与校验清单仍可用于追溯。2026-11-18 文档原件现存于本项目的 archive/docs/20261118。

2026-11-07 终版清理归档：

`D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261107-final-cleanup`

记录中的归档按原相对路径存放：旧Web调试验收证据（CupAuto/guard04）、旧Tap候选证据（guard02/1.7.3）、已废弃的一键颠杯与强颠杯设计（docs52、docs53）、过期临时进度草稿 progress.md。本轮只移出项目、不删除归档。

- 执行记录：[execution.jsonl](../evidence/maintenance/20261107-final-cleanup/execution.jsonl)

本轮直接删除、不承诺恢复的内容：`build-artifacts/cocos-p1b-build-source`（130.6 MB staging 副本）、旧 Tap 包体 `20261107-guard02-tap-candidate-01`、`奶茶挤挤/build`（旧 web-mobile 调试构建）、`奶茶挤挤/library`、`奶茶挤挤/temp`、`奶茶挤挤/.creator`、`tools/__pycache__`、空目录 `.screenshots`。约 198 MB，均可用现用源码与 tools 脚本重新生成。

保留不动：当前候选 `20261107-cup-relief-tap-candidate-01` 及其证据、`evidence/maintenance`、docs 现行入口与基础设计文档、`assets/`（运行图 71+7+1 全部被 catalog 引用）、`assets/library/`（含 source 原稿与许可证）、`assets2/`（美术原稿包）、`audio/`（音频原稿）、`config/`、`contracts/`、工程 `assets`、`extensions`（Tap 转换扩展）、`node_modules`、`skills/`、`research/`、`.agents`、`.codex`（项目 Skill taptap-release-readiness）。未发现未引用的运行图片或视频；`assets2` 内 mp4/gif 为动画原稿参考，不参与运行打包。

2026-11-07 强颠杯收口后清理归档：

`D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261107-guard-closeout-cleanup`

记录中的归档按原相对路径存放：旧验收证据（CupAuto bump01/02、guard01–03）、旧 Tap 候选证据（bump01、guard01、host3–6）、Acceptance 全部门禁日志、asset-intake/supplement-2026-10-27、progress-2026-10-27-art-binding、tooling，以及过期评审文档 docs44–50（含 50-host-boot-injection-fix）。本轮只移出项目、不删除归档。

- 执行记录：[execution.jsonl](../evidence/maintenance/20261107-guard-closeout-cleanup/execution.jsonl)

本轮直接删除、不承诺恢复的内容：`build-artifacts/cocos-p1b-build-source`（1.24 GB staging 副本）、`build-artifacts/cocos-p1b-build`（6 个旧 Web 构建）、旧 Tap 包体（bump01、guard01、host3/4/5/6，仅保留当前候选 `20261107-guard02-tap-candidate-01`）、`runtime-deps`（Playwright 依赖副本）、`rewarded-tests`、`.screenshots`、`.trae-html-share-packages`、证据目录内的 Cocos 编辑器缓存 `creator-user-data`。均可用现用源码与 tools 脚本重新生成。

保留不动：当前候选 guard02 及 TapTap/guard02 证据、CupAuto/guard04 验收证据、`evidence/maintenance`、docs 现行入口与基础设计文档（00–23、38、51–53、archive-location、README 及 art/development/spec/visuals 子目录）、`assets/`、`assets2/`、`assets/library/`（含 source 原稿与许可证）、`audio/`、`config/`、`contracts/`、工程 `assets`、`extensions`（Tap 转换扩展）、`node_modules`、`skills/`、`research/`。项目内未发现游离图片/视频素材：运行图片以 catalog 绑定的 71 项为准并由 `verify:art` 核验。

2026-11-07清理归档：

`D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261107-project-cleanup`

记录中的归档按原相对路径存放：P1-A/CupAuto 旧验收证据、旧 Tap ZIP 证据（1.3.0/1.4.0/1.5.0 之前候选）、旧验收目录、已过期的进度/评审文档、旧设计汇总（complete-design）、旧设计 ZIP、旧 `client/` 工程副本。本轮只移出项目、不删除归档；需要历史材料时按原相对路径取回并核对内容。

- 执行记录（逐项动作与字节数）：[execution.jsonl](../evidence/maintenance/20261107-project-cleanup/execution.jsonl)

本轮直接删除、不承诺恢复的内容：`build-artifacts/cocos-p1b-build-source`（源码构建副本）、`build-artifacts/cocos-p1b-build`（旧Web/调试构建）、旧 `cocos-taptap-minigame-build` 候选、`rewarded-tests`、`__pycache__`、`.trae-html-share-packages`、`.playwright-cli`、`.screenshots`。均可用现用源码与 tools 脚本重新生成。

保留不动：`assets/`、`assets/library/`（含 source 原稿与许可证）、`assets2/`（美术设计包原稿）、`audio/`（音频原稿）、`config/`、`contracts/`、`奶茶挤挤/extensions`（Tap 转换扩展）、`奶茶挤挤/node_modules`（开发依赖）、`skills/`、`research/`。

2026-11-05清理归档：

`D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261105-project-cleanup`

记录中的归档按原相对路径存放：旧文档、旧验收原始证据、旧Tap ZIP和旧交付文件可找回；修改前的现行入口文档位于_active-docs-before-cleanup。此归档位于项目之外，不随当前项目发布。

- [清理计划](../evidence/maintenance/20261105-project-cleanup/plan.json)
- [执行记录](../evidence/maintenance/20261105-project-cleanup/execution.jsonl)
- [归档逐文件SHA256](../evidence/maintenance/20261105-project-cleanup/archive-files.jsonl)
- [清理后验证](../evidence/maintenance/20261105-project-cleanup/validation.json)

可再生的旧Web/转换中间物、源码构建副本、node_modules副本、library/temp、测试编译缓存与临时自动化输出直接删除，不承诺从归档恢复；使用现用源码和tools中的构建脚本重新生成。原工程开发依赖及Tap扩展保留，素材原稿、许可证、音频、配置、公共类型均保留。

需要历史材料时按原相对路径从归档复制单项，先核对hash，避免整个归档覆盖当前源码。当前报告中的历史链接可能指向项目外归档；历史文档内旧可执行包路径不表示产物仍有效。

更早的2026-11-03归档仍位于 `D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261103-review-cleanup`。本轮不删除该归档或父目录其它项目。

当前工作从[最新事实](project/current.md)、[最近一次验证](project/engineering-log.md)及[唯一候选](../output/taptap-upload/CURRENT-CANDIDATE.md)。

## 2026-12-01 微信中间构建归档

将 v1-17 至 v1-19、v1-21 至 v1-29 的本地包目录和隔离构建副本按原相对路径移至项目外。共 24 个目录和一个与原稿相同的旧分享参考图，合计 970,197,231 字节。旧分享封面也保存在该目录。现行候选、被文档引用的历史包、验收日志、软著申请材料、源码与共享素材原稿保留在原位置。

归档根目录为 `D:\Workspace\TapTap\_cleanup-backups\奶茶挤挤-20261201-wechat-release-review`。根目录的 `archive-manifest.json` 列出每次移动的原相对路径、类别、文件数和字节数。需要恢复时按原相对路径复制指定项，先核对目标是否已有新版本。
