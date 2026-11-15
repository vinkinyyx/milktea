# 素材入库检查与补交清理

> 2026-11-15 合并：原 `17-asset-intake-report.md` 与 `18-supplement-cleanup-report.md` 合并为本文件，避免两份报告互相引用、状态口径不一致。以下两节均为历史事实记录，不作为当前待办；当前素材状态以 `common/assets/library/catalog.json` 与 `common/assets/README.md` 为准。

## 一、首次素材检查（原 docs17）

日期2026-10-27。结论：现有静态素材可分批用于开发，但整套交付尚不满足最终锁版条件。原包自检报告只作参考，本报告依据实际文件重新检查。

本文件保留首次检查事实。其后已补交P4-A和9份ORA恢复稿；当前结果与清理记录以 下文「补交复查与清理」一节 为准，不再将下文历史缺件表作为当前待办。

## 1. 数量与去向
| 项目 | 独立检查结果 |
| --- | --- |
| 原交付文件 | 702个，全部保留，整理后逐个校验SHA256未改变 |
| 需求资产ID | 213项；数量包含运行图片、程序绘制、平台依赖和候选槽，不能全部按PNG计 |
| 有规范运行导出的静态资产 | 182项，其中178项进入运行/宣传资源库，4项上架截图只放模板区 |
| 文件级无记录警告 | 103项；另79项静态文件附条件使用，不能等同最终验收通过 |
| 程序绘制 | 14项有Canvas参考源码，2项缺失；有源码不代表已移植到Cocos |
| 平台依赖 | 4项有接入合同，1项缺合同；真实头像/入口码/平台标志仍需实际平台提供 |
| 未立项候选 | 2项，不要求本轮绘制 |
| P1客户端待导入 | 81项静态资产、117张PNG；含3项可选表情，未升级为必做玩法 |
| 入库复制 | 540个文件，含源文件/许可证/代码依赖/客户端副本；逐个与原文件哈希一致 |

[规范库索引](../common/assets/library/catalog.json)、[素材使用说明](../common/assets/README.md)、[客户端P1索引](../client/assets/resources/art/p1/catalog.json)。

## 2. 已完成的实际检查
- 文件可解码、PNG格式、清单所需尺寸、透明/不透明规则、透明边界和文件散列。
- 可编辑SVG解析与主动脚本/事件处理检查，ORA压缩包完整性/图层结构检查；未执行交付脚本。
- 唯一asset_id映射、尺寸变体选择、源文件追溯、九切边距合法性。
- 6张总览逐项人工目视；九级小料独立大图；五杯七层合成与几何叠加。检查整体风格、材质、图标语义、四态按钮和明显文字/背景问题。
- 九种小料每张按360个方向取alpha≥32轮廓采样，最大径向偏差约1.78%，在规范8%内。此为静态外廓检查，不代替真实接触。
- 五款杯内缘四个锚点与配置一致，静态源坐标差0DU；前高光按alpha加权面积约2.06%～2.58%，仅为遮盖量参考，不宣称肉眼遮挡与其完全等价。
- 九张图鉴详情与当前P1母版LANCZOS缩小结果像素一致。

量化记录：[几何与派生检查](../evidence/asset-intake-2026-10-27/geometry-and-derivatives.json)。
入库记录：[复制清单](../evidence/asset-intake-2026-10-27/installation-manifest.json)、[完整性复查](../evidence/asset-intake-2026-10-27/installation-verification.json)。

最终复查：[文件与链接校验](../evidence/asset-intake-2026-10-27/final-verification.json)确认239张导出为8bit PNG、595个素材库链接存在、540个副本与702个原交付文件的校验符合预期；[浏览器检查](../evidence/asset-intake-2026-10-27/browser-review.json)确认182张预览均可解码，缺件/P1筛选分别11/81项，桌面与375px宽显示无横向溢出。

## 3. 必须补交：P4-A的11项
当前assets/P4/P4-A_V1实际只有README和两张总览预览，README描述的source_svg/export_png/runtime/platform/qa等未在目录中出现。以下不能以“说明声称存在”验收：

| 类型 | 缺失asset_id |
| --- | --- |
| 5个功能图标 | ui_icon_calendar、ui_icon_friend、ui_icon_win、ui_icon_tie、ui_icon_loss |
| 挑战卡底 | ui_panel_challenge |
| 2张分享卡底 | share_daily_background、share_friend_background |
| 2个程序元素 | gen_daily_budget、gen_challenge_status |
| 平台接入合同 | platform_challenge_entry_code |

请补交独立源文件和尺寸导出，而非把总览裁切成图标；平台项需接入合同，真实入口码在上线后合法生成。其余P4交付可独立使用，不因P4-A缺件一并退回。

## 4. 附条件与待确认项
### 小料分层源稿
9张1024PNG母版、27张128/256/512导出均有，但没有规范中的base/texture/highlight/optional_face可编辑独立层。已按暂行栅格母版入source，运行PNG可试用，不标完整源稿交付。不要为凑层数简单把整张图重复放四层。

### 色彩元数据
239张规范运行导出中有63张没有显式ICC或sRGB块，不能仅据截图看起来正常就认证sRGB。缺少标记的具体文件在audit.json的warnings/variants中列明。常见引擎可按默认sRGB解释，但仍需由设计导出时确认实际源色彩、由引擎核对导入设置。本轮未重存图片、未改变原色。

### 四张上架截图
marketing_screenshot_play/merge/stages/rank含模板说明和待填实机区，不是真实运行截图。已放library/templates，未混入运行目录，不得直接当商店实机截图发布。

### 外观与可读性
暖奶茶色、软高光配料与圆润UI总体一致，未发现明显需要整套返工的问题。西米/椰果均为浅色聚合团，小尺寸易相近；大小珍珠均为棕珠，需保留不同亮面与等级提示，P1-C再用实际显示尺寸复查。图鉴锁态均近圆剪影是当前设计的派生结果，不表示已完成未发现内容的游戏逻辑。
按钮图片不能单独证明文字对比和48CSSpx触摸范围；真实文案、主题、控件位置尚需UI集成后验收。

### 程序与平台
已有14项程序参考主要使用CanvasRenderingContext2D，尚非Cocos组件；保留依赖归档，未自动执行或接入游戏。平台入口码、授权头像和广告标志仍是真实接入依赖，不属于应由美术画出的静态图片。未来平台尺寸候选尚未经过真实后台确认。

## 5. 尚未执行
Cocos编辑器实际导入及SpriteFrame/九切/图集配置、动态碰撞与杯内缘叠加、真机/DPR/压缩格式、录屏压缩、弱动态与UI触摸联调、平台上架审核均未执行。它们不能由本次文件入库替代。
版权记录仅保留用户交付来源与随包声明；本次没有额外认证所有第三方字体、笔刷或平台标志的商用权。

## 6. 下一步
先使用P1已入库PNG推进视听试集成；补交P4-A与九级分层稿可并行。P1-C中执行编辑器导入、显示比例、杯七层前后关系、九切和真机可读性检查，再决定正式锁版。

## 二、补交复查与清理（原 docs18）

2026-10-27，supplement-v2。当前结论：上次P4-A缺少的11项已全部到位，九份ORA重建分层稿也已收到。可以继续开发试集成，仍不等同Cocos/真机/平台验收完成。

## 1. 补交归位与检查
- 原补交目录共51个文件。P4-A_V2移入assets/P4/P4-A_V2，9份ORA移入assets/P1/packages/P1-01_layered_recovery，补交QA保留在本轮evidence/delivery-QA。
- [归位清单](../evidence/asset-supplement-2026-10-27/normalization-plan.json)记录移动前后路径、字节和SHA256。
- P4-A随包37条文件哈希全部一致；没有缺失或错配。8项图片的13份规范导出、8份SVG、2个Canvas参考模块、1份平台合同独立存在，未从总览裁图补交。
- 经阅读两个模块和断言文件后，实际执行Node测试，15项通过。它只验证120投边界与核验前不得领先等参考函数，不证明游戏或服务端业务完成。
- P4-A独立图片已目视核对，圆角、暖棕轮廓和奶油色系与原库一致；分享卡留空动态数据区，不画假玩家/二维码。

证据：[随包哈希复核](../evidence/asset-supplement-2026-10-27/provided-hash-verification.json)、[参考源码测试](../evidence/asset-supplement-2026-10-27/runtime-reference-tests.json)、[P4-A独立图总览](../evidence/asset-supplement-2026-10-27/P4A-independent-contact.png)。

## 2. 九份ORA的准确结论
9份文件均为1024×1024，压缩包及stack.xml可读取，有base、texture、highlight、optional_face图层。前三层有不同的非空像素，optional_face是隐藏空层，符合可选表情留槽用途；不是把同一整图复制成四层。
它们由原栅格恢复分层，不是原始创作过程的独立绘制工程。可用于编辑和返修参考，材质/高光能否满足将来的具体修改仍需设计师确认，不把这一点扩大成必须重画所有配料。
合成图与当前PNG的alpha完全一致，RGB平均每通道绝对误差最高约0.0181/255，属于很小的像素量化差异。为保持已定视觉与派生图一致，本轮没有用ORA重新导出覆盖现有PNG。

证据：[图层结构与非空检查](../evidence/asset-supplement-2026-10-27/ora-layer-review.json)、[与当前母版对照](../evidence/asset-supplement-2026-10-27/ora-current-master-comparison.json)。其中补交时路径由归位清单映射到现目录。

## 3. 当前库状态
| 项目 | 当前结果 |
| --- | --- |
| 总资产ID | 213 |
| 静态素材 | 190项，含4张待实机替换的上架截图模板 |
| 程序参考 | 16项，待逐项Cocos适配 |
| 平台接入合同 | 5项，真实能力与原件仍需实际平台 |
| 未立项候选 | 2项，不要求本轮制作 |
| 静态/程序/平台合同文件缺件 | 0 |
| P1客户端资源 | 81项、117张PNG，运行版本未改变 |
| 入库复制 | 576个文件，逐个校验与来源一致 |

[浏览素材库](../common/assets/library/index.html)、[开发索引](../common/assets/library/catalog.json)、[本轮审计](../evidence/asset-supplement-2026-10-27/audit.json)、[入库记录](../evidence/asset-supplement-2026-10-27/installation-manifest.json)。

## 4. 清理范围与恢复
清理采用项目外可恢复移动，不永久删除原稿。处理对象：
- 旧浏览器自动化会话、控制台日志与Python字节码缓存。
- temp中的重复Git检出与可再生P1-A编译结果。
- 过期v0.1/v0.2设计ZIP；保留当前分册、阅读版、代码和工具。
- 已由完整V2取代、只有说明与预览的P4-A_V1。
- 与同目录保留预览SHA256完全相同的URL编码重复副本。
- 补交内容归位后留下的空包装目录。

不清理：当前工程、有效源文件、运行导出、.meta、配置/契约、授权声明、技能快照、独立验收证据，以及有用途的不同尺寸/格式导出。原包与规范库的双份文件承担追溯与取用两种用途，不能仅因字节相同就删掉。

[清理计划](../evidence/asset-supplement-2026-10-27/cleanup-plan.json)含各路径、原因和备份位置；[执行记录](../evidence/asset-supplement-2026-10-27/cleanup-execution.json)确认已从项目移出301个文件、10,710,405字节（约10.7MB），12个清理目标均完成，301个归档文件哈希全部一致，没有永久删除文件。

项目外备份根目录是D:/Workspace/TapTap/_cleanup-backups/milktea-20261027-supplement-v2。历史原包哈希中的已归档预览可通过清理清单找到，不能误报素材丢失。恢复时仅按清单将所需项目移回原路径；若目标已有新版本，应先比对，不能覆盖。

[最终完整性检查](../evidence/asset-supplement-2026-10-27/final-verification.json)核对当前运行库、源文件、归位与归档引用；[浏览器记录](../evidence/asset-supplement-2026-10-27/browser-review.json)确认190张预览均解码、P4-A筛选11项/8张图、缺件筛选0项，桌面与375px显示无横向溢出。可运行python -B tools/verify_asset_library.py重新检查；Cocos与真机验证另行执行。

## 5. 仍保留的限制
63张原运行PNG未显式标记ICC/sRGB，本次补件没有重新定义其源色彩，因此没有盲目加标或改色。四张上架图仍是模板。Cocos实际导入、物理接触、DPR/纹理压缩、真机触摸和平台审核尚未执行；这些不应再混为“素材文件缺失”。

首次检查保留在 上文「首次素材检查」一节，其中P4-A缺件属于当时事实，以本报告和最新素材库为当前状态。
