# 项目结构重构、文档整理、清理与验收记录

这是 2026-11-15 的历史记录。当前结构和验证见 [三端隔离日志](59-platform-isolation.md)。

日期：2026-11-15。范围：仅本项目本地文件与路径；未上传、未提审、未发布、未修改线上配置、未改玩法。

## 1. 目标

用户要求：把项目文件夹按「公共开发 / 素材 / TapTap / 抖音」分割存放；整理全部文档；确认 TapTap 小游戏仍可正常游玩；清理不需要的文件；完整记录本轮本地调整。

## 2. 重构后的目录

```
奶茶挤挤/
├─ common/                     公共开发（两平台共用）
│  ├─ game/                    Cocos Creator 3.8.8 工程（原 奶茶挤挤/）
│  ├─ config/ contracts/       参数唯一源、类型唯一源
│  ├─ tools/                   公共门禁与校验脚本（原 tools/）
│  ├─ assets/ assets2/ audio/  素材原稿、补充原稿、音频
│  └─ skills/ research/        技能快照与调研
├─ platforms/
│  ├─ taptap/{config,tools,docs}   TapTap 配置、构建、专属文档
│  └─ douyin/{config,tools,docs}   抖音配置、构建、专属文档
├─ docs/                       公共文档与统一索引
├─ build-artifacts/ evidence/ output/   生成物、证据、交付清单
└─ 软著申请材料/
```

运行时平台分层未变，仍在共用工程内：`common/game/assets/scripts/platform/{shared,taptap,douyin}/`。

## 3. 迁移映射

| 原路径 | 新路径 |
| --- | --- |
| `奶茶挤挤/` | `common/game/` |
| `config/` | `common/config/` |
| `contracts/` | `common/contracts/` |
| `tools/` | `common/tools/` |
| `assets/`、`assets2/`、`audio/` | `common/assets/`、`common/assets2/`、`common/audio/` |
| `skills/`、`research/` | `common/skills/`、`common/research/` |
| `docs/17-asset-intake-report.md`、`docs/18-supplement-cleanup-report.md` | 合并为 `docs/17-asset-intake-and-cleanup.md` |
| `docs/38-taptap-minigame-current.md` | 内容并入 `platforms/taptap/docs/` 索引与 51，原文件删除 |
| `docs/51-development-closure-masterplan.md` | `platforms/taptap/docs/` |
| `docs/56-classic-global-leaderboard.md` | `platforms/taptap/docs/` |
| `docs/57-douyin-minigame-port.md` | `platforms/douyin/docs/` |
| `docs/`、`platforms/{config,tools}`、`build-artifacts/`、`evidence/`、`output/`、`软著申请材料/` | 位置不变 |

新增文件：`common/README.md`、`platforms/taptap/docs/README.md`、`platforms/douyin/docs/README.md`、本文件。

## 4. 代码与脚本改动

约定：`common/tools/*.py` 中 `ROOT = parents[1]` 仍是「公共根」（`common/`），新增 `PROJECT_ROOT = ROOT.parent`（仓库根，生成物与证据）与 `ROOT/'game'`（Cocos 工程）。

| 文件 | 改动 |
| --- | --- |
| `common/tools/sync_design_config.py` | 工程镜像目标改为 `game/assets/resources/config`，工程设置改为 `game/settings/...` |
| `common/tools/sync_client_contracts.py` | 合同镜像目标改为 `game/assets/scripts/contracts/types.ts` |
| `common/tools/verify_runtime_art.py` | `PROJECT = ROOT/'game'` |
| `common/tools/verify_host_utf8.cjs`、`verify_rewarded_shake.cjs` | 默认工程目录 `game`；`build-artifacts` 改到仓库根 |
| `common/tools/strip_p1c_release_debug.cjs` | 隔离构建根改为 `../../build-artifacts/cocos-p1b-build-source`（首次构建因此报错，见 §6） |
| `common/tools/build_cupauto_web.py` | 工程、staging、输出、证据路径改到新结构 |
| `common/tools/prepare_p1c_release_assets.py`、`optimize_runtime_assets.py` | 证据与隔离构建根改为仓库根 |
| `common/tools/prepare_v2_art.py`、`verify_optimized_assets.py`、`build_copyright_packet.py` | 工程与输出路径改到新结构 |
| `common/tools/prepare_publish.py` | 打包根改为仓库根 |
| `common/tools/build_image_catalog.py`、`validate_handoff.py`、`validate_design.py` | `docs/` 输出与校验根改为仓库根；`validate_design` 追加校验 `platforms/**/*.md` |
| `common/tools/asset_library_paths.py` | 证据根改为仓库根 |
| `common/tools/cleanup_project.ps1` | 项目根上移一级 |
| `platforms/taptap/tools/build_taptap_minigame.py` | 工程改 `common/game`，工具改 `common/tools` |
| `platforms/douyin/tools/build_douyin_minigame.py` | 同上 |
| `common/game/package.json` | 未改：`../tools/...` 随目录一起移动后仍正确 |
| `.gitignore` | `/奶茶挤挤/.creator/` → `/common/game/.creator/` |

## 5. 文档整理

- 平台专属文档按「以该平台为实施与验收对象」移入 `platforms/*/docs/`，并各建索引页。
- 根 `README.md`、`AGENTS.md`、`docs/README.md`、`platforms/README.md`、`common/tools/README.md` 全部按新结构重写，`docs/README.md` 增加平台文档分区。
- 全仓库本地链接做了一次「按旧目录解析、按新目录重写」的批量校正：修正 49 条受本次移动影响的相对链接（含 `../奶茶挤挤/...` → `../../common/game/...`、`../docs/...`、`../tools/...`、平台文档的 `../../../output|evidence|build-artifacts`）。
- 历史正文中指向已归档文档（46/47/48/49、26/27/44、`_cleanup-backups` 等）的链接**未修复**：这些目标在本轮之前就不在仓库内，已在 `docs/README.md` 标注取回方式，不伪造路径。

## 6. 清理

| 删除项 | 说明 |
| --- | --- |
| `build-artifacts/cocos-p1b-build-source/`（10 个 staging 副本，约 1.07 GB） | 每次构建重建的隔离副本，属缓存 |
| `build-artifacts/cocos-taptap-minigame-build/20261107-cup-relief-tap-candidate-01` | 已被 docs55 整改候选取代 |
| `build-artifacts/cocos-douyin-minigame-build/20261115-douyin-port-01` | 被 douyin-port-02 取代 |
| `build-artifacts/cocos-p1b-build/20261107-docs55-debug-01`、`20261108-classic-leaderboard-web-01` | 被后续构建取代 |
| `common/tools/__pycache__`、`platforms/*/tools/__pycache__` | 字节码缓存 |
| `.playwright-cli/`、`.screenshots/` | 本地自动化痕迹，已被 `.gitignore` 忽略 |
| `build-artifacts/rewarded-tests/` | `verify_rewarded_shake` 每次重建 |
| `evidence/TapTap/20261115-restructure-tap-02/creator-user-data/` | Creator 临时用户目录，8.1 MB |

保留：全部 `evidence/**` JSON/日志（除上述 Creator 临时目录）、最新 Tap 与抖音候选 ZIP、`web-02`/`web-03` 与 `docs55-debug-02` 构建、`output/playwright` 证据、素材原稿与许可证、`软著申请材料`、`common/game/node_modules`。

## 7. 验收

在新路径下依次执行（全部通过）：

| 门禁 | 结果 |
| --- | --- |
| `sync_design_config.py --check` | 配置有效，SHA-256 `05370d26…`，根配置与 Cocos 资源逐字节一致 |
| `sync_client_contracts.py --check` | `contracts/types.ts` 与工程镜像逐字节一致 |
| `npm run typecheck --prefix common/game` | 0 错误 |
| `verify_runtime_art.py` | PASS，71 图 |
| `verify_rewarded_shake.cjs` | 211 / 0 |
| `verify_host_utf8.cjs` | PASS，110 样本 / 660 比较 / 6 种宿主模式 |
| Tap 构建 `20261115-restructure-tap-02` | `LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`；3,050,829 字节，SHA `165de3d74c76b2050b297c88b22e9c5eb6bd92c6df3f9f185d7bcbe9529e36a1`；398 条目 / 77 PNG；`creatorExitCode=36`；`originalSourceChanges=[]` |
| Web release `20261115-restructure-web-01` | `WEB_CANDIDATE_BUILD_PASS`；无 source map、无调试 API 字符串 |
| 浏览器冒烟 | PASS：首页渲染正常、进入对局 HUD 正常（`playing`、分数、杯体与小料）、无应用级报错；仅 2 条 Cocos 视口适配告警 |

首次构建失败记录：`20261115-restructure-tap-01` 在 `release-code` 阶段被 `strip_p1c_release_debug.cjs` 的隔离目录校验拒绝（守卫路径仍按旧结构上溯一级）。修正守卫路径后以新 buildId `-02` 重建成功；失败尝试的证据与 staging 已删除。

证据位置：

- `evidence/TapTap/20261115-restructure-tap-02/result.json`
- `evidence/Acceptance/20261115-restructure-web-smoke/result.json`
- `output/taptap-upload/CURRENT-CANDIDATE.md`

## 8. 未完成与阻断

| 项 | 状态 |
| --- | --- |
| Tap 宿主真实开局、真实激励视频、真机性能 | NOT_RUN（无设备/无广告开通/未上传） |
| 抖音 AppID、开发者工具、真实广告、native 榜单 | NOT_CONFIGURED / NOT_RUN |
| `common/tools/validate_design.py` 的设计断言 | 已陈旧（合计分仍按 9680 校验，与 docs54 的 L7=250 / L8=380 / L9=600 口径不符），本轮未改，不作为现行门禁 |
| 95 条历史文档断链 | 目标在项目外归档，保留原文并集中说明 |

## 9. 2026-11-15 二次清理与文档合并

按用户要求再次整理：清理缓存、过期发布包，合并冗余文档，复核素材。本轮共释放约 **166 MB**，未改动源码、玩法与现行候选。

### 9.1 删除项

| 类别 | 内容 |
| --- | --- |
| 缓存 | `common/tools/__pycache__`、`.screenshots`、`build-artifacts/rewarded-tests`、Tap 扩展 `logs/sync.log` |
| 过期发布包 | `20261107-cup-relief-tap-candidate-01`、`20261107-docs55-fix-tap-candidate-01`、`20261108-classic-leaderboard-tap-candidate-01`、`20261115-shared-core-tapcheck-01`、`20261115-douyin-port-02`、`20261107-docs55-debug-02`、`20261108-classic-leaderboard-web-02`、空目录 `20261115-restructure-tap-01` |
| Creator 用户数据 | `evidence/**/creator-user-data` 8 份、`output/playwright/*/creator-user-data` 3 份（均为可重建的编辑器 profile） |

保留：Tap `20261115-restructure-tap-02`、抖音 `20261115-douyin-appid-01`、Web `20261115-restructure-web-01` 与 `20261108-classic-leaderboard-web-03`，以及全部 `evidence/**` 结果 JSON、日志与截图。

### 9.2 文档合并

| 原文件 | 结果 |
| --- | --- |
| `docs/17-asset-intake-report.md` + `docs/18-supplement-cleanup-report.md` | 合并为 [`docs/17-asset-intake-and-cleanup.md`](17-asset-intake-and-cleanup.md)，两节保留原正文，删除互引链接改为「上一节/下一节」 |
| `platforms/taptap/docs/38-taptap-minigame-current.md` | 内容为 2026-11-06/07 旧候选与已归档 46/47/48/49 的状态，已被 51 与 `docs/22` 取代；「平台路线」段落并入 `platforms/taptap/docs/README.md`，原文件删除 |

同步更新：`docs/04`、`docs/13`、`docs/43`、`docs/README.md`、`docs/58` 与 `platforms/taptap/docs/README.md` 的链接与索引。

### 9.3 素材复核（未删除）

| 目录 | 大小 | 处置 |
| --- | --- | --- |
| `common/assets/library/` | 61.8 MB | 保留：AGENTS 约定原稿与许可证目录，删后需用 `install_asset_library.py` 重建 |
| `common/assets/P1`–`P4` | 82.9 MB | 保留：交付原稿 |
| `common/assets2/` | 126.2 MB | 保留：V2 各批美术交付原稿 |
| `common/assets/P2/{previews,concept_references}`、各 `qa`/`phase_QA` | 约 7 MB | 保留：体量小且是素材质检证据，删除收益低 |

结论：素材侧没有「可安全删除且值得删」的重复或缓存；`.zip/.rar/.7z` 残留为 0。

### 9.4 复核

- 文档本地链接：74 个文件、约 300 条链接，断链均为指向项目外归档文档的历史正文，数量未增加。
- `validate_handoff.py`：通过（阶段文档、`image-elements.json` 213 项、合同 schema 均未受影响）。
- 现行候选目录与证据 JSON 完整，未改动 `common/game` 源码。

## 10. 关键假设

1. `docs/` 保留在仓库根作为公共文档与统一索引，平台文档按平台分散，避免索引被拆散。
2. Tap 构建扩展 `common/game/extensions/taptap-minigame-tools/` 保留在工程内：Cocos 要求扩展随工程目录，且它带 `node_modules`，外移会同时破坏编辑器加载与构建稳定性；已在 `platforms/taptap/docs/README.md` 与 `common/README.md` 标注它只服务 Tap。
3. `common/assets/`（素材原稿）与 `common/game/assets/`（运行素材）保持两个独立目录，不合并、不互相覆盖。
4. 浏览器冒烟只证明「同一套源码重构后仍能启动与进入对局」，不能替代 Tap 宿主验收。
