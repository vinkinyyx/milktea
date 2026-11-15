from pathlib import Path
import json, hashlib, re
from docx import Document
from docx.shared import Inches, Pt, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT=Path(__file__).resolve().parents[1]        # common/
PROJECT_ROOT=ROOT.parent                        # 仓库根：生成物与证据
OUT=PROJECT_ROOT/'output'/'copyright-registration'
OUT.mkdir(parents=True,exist_ok=True)
PROJECT=ROOT/'game'

def doc_base(title, subtitle):
    d=Document(); s=d.sections[0]; s.page_width=Mm(210); s.page_height=Mm(297)
    s.top_margin=Mm(20); s.bottom_margin=Mm(18); s.left_margin=Mm(23); s.right_margin=Mm(20)
    normal=d.styles['Normal']; normal.font.name='宋体'; normal.font.size=Pt(10.5)
    normal._element.rPr.rFonts.set(qn('w:eastAsia'),'宋体')
    for name,size in [('Title',22),('Heading 1',16),('Heading 2',13)]:
        st=d.styles[name]; st.font.name='黑体'; st.font.size=Pt(size); st._element.rPr.rFonts.set(qn('w:eastAsia'),'黑体')
    p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.style='Title'; p.add_run(title)
    p=d.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run(subtitle)
    h=s.header.paragraphs[0]; h.alignment=WD_ALIGN_PARAGRAPH.RIGHT; h.add_run('奶茶挤挤软件著作权登记材料（待确认稿）').font.size=Pt(8)
    f=s.footer.paragraphs[0]; f.alignment=WD_ALIGN_PARAGRAPH.CENTER
    f.add_run('第 '); fld=OxmlElement('w:fldSimple'); fld.set(qn('w:instr'),'PAGE'); f._p.append(fld); f.add_run(' 页')
    return d

def table(d, headers, rows):
    t=d.add_table(rows=1, cols=len(headers)); t.style='Table Grid'
    for i,x in enumerate(headers): t.rows[0].cells[i].text=x
    for row in rows:
        cells=t.add_row().cells
        for i,x in enumerate(row): cells[i].text=str(x)
    return t

# Application draft
d=doc_base('计算机软件著作权登记申请信息底稿','软件名称：奶茶挤挤｜技术范围：Cocos Creator TapTap 小游戏')
d.add_heading('一、填报字段（录入登记系统前逐项确认）',1)
rows=[
('软件全称','建议《奶茶挤挤》','项目名及实际玩法相关；抖音规则要求与软著名称保持一致','建议沿用；申报前最终确认并做后台重名/资质校验'),
('软件简称','奶茶挤挤（建议）','项目名称','建议与全称一致；按登记系统字段确认'),
('版本号','抖音实际提交版本待确定；当前可见技术候选 V1.7.4 为 TapTap 构建','CURRENT-CANDIDATE.md；仅记录本地 Tap 候选','不能把 TapTap 候选直接写成抖音最终交存版本，须按实际抖音版本冻结源码'),
('软件分类','应用软件（游戏软件）','功能与运行形态','系统分类选项待核对'),
('作品性质','原创软件（暂拟）','源代码结构与项目资料','须由权利人确认；第三方素材/SDK不改变代码作品范围但需确认授权'),
('开发完成日期','2026-11-03（用户确认）','用户本轮确认；年份按当前工作区日期2026推定','请核实该日期指拟登记的抖音版本；若仅 Tap 候选完成则应修正'),
('发表状态/首次发表日期/地点','未发表（用户确认）','用户本轮确认','确认指拟登记的同一版本；如抖音发布前申报，此状态可用'),
('开发方式','独立开发（用户确认）','用户本轮确认','仍需确认著作权人主体及是否涉及职务开发/第三方权属'),
('著作权人/申请人','待确认法定全称及主体类型','项目中没有可确认的权利人证明','自然人或法人/组织；不得以游戏名或联系人替代'),
('权利取得方式/范围','原始取得、全部权利（暂拟）','依开发及合同事实核实','合作/委托/职务开发需先核合同及权属条款'),
('修改或原版本说明','原创首版或修改版待确认','游戏已有多轮版本','不要把历史版本自动视作独立原创首版'),
('交存方式','一般交存（暂拟）','本包未发现保密交存诉求','由权利人确认是否申请封存/例外交存'),
('开发硬件/操作系统','待研发人员确认','仓库只能确认开发项目','填实际主要开发设备与系统'),
('开发工具/语言','Cocos Creator 3.8.8；TypeScript 5.4.5；Node.js（精确版本待确认）','project package.json/package-lock.json','以实际开发环境核准'),
('运行平台/环境','TapTap 小游戏；Cocos Creator 3.8.8 运行时','README、Tap 插件集成、构建产物','非 H5 托管、非 APK'),
('源程序量','约 7,603 行（业务 assets/scripts 下 .ts/.js，含空行，统计口径草稿）','本次统计脚本；源码文件47个','正式填报前用最终冻结快照复算；排除第三方/生成物/配置'),
('主要功能','见本底稿“功能摘要”','源码与当前事实文档','确保与目标版本一致'),
('联系人/代理及领取信息','待填写','需申请人提供','按门户实际必填字段填报'),
]
table(d,['字段','拟填值','依据','状态/处理'],rows)
d.add_heading('二、功能摘要（待权利人确认）',1)
d.add_paragraph('本软件是一款竖屏 2D 休闲合成游戏。玩家通过移动接料杯承接自动落下的小料；相同等级的小料在物理碰撞后合并为更高等级，玩家管理杯内空间并避免小料越过危险线。软件提供开始游戏、教程、暂停与继续、局内夹出小料、分数和高等级小料生成统计、结算、成绩记录与本地存档等功能。当前可核验的 V1.7.4 是 TapTap 构建并包含经典杯全服最高分榜客户端入口；抖音发布版本尚待确定，最终申请须按目标平台冻结源码和功能范围。')
d.add_heading('三、权属与提交证明材料清单',1)
for x in ['申请人身份证明：自然人身份证件；法人/组织提供有效登记证照及门户要求的盖章材料。','开发权属依据：独立开发可准备开发者声明及研发留档；合作、委托、职务或任务开发须核对合同、任务书、劳动/职务关系及权属条款。','第三方材料：核对素材、字体、音频、引擎及 SDK 的许可证/授权记录；不将第三方程序冒称原创源程序。','线上申请系统生成的申请表/确认签章页：依当前门户流程填报、核对并签字或盖章。','鉴别材料：程序鉴别材料 + 一种文档鉴别材料（本包用户操作说明书）；当前稿待补真实运行截图并冻结版本。','留档建议：最终源代码快照及哈希、提交记录、构建信息、权属文件和申报回执。']:
    d.add_paragraph(x,style='List Bullet')
d.add_heading('四、正式申报前不能留空的关键事实',1)
d.add_paragraph('著作权人法定全称/主体类型、权利归属依据、完成日期、发表状态及首次发表信息、登记版本是否取 1.7.4、软件全称简称、申请联系人、主体证明及签章、素材与第三方授权核实。该等事实不由本稿替申请人作出。')
d.save(OUT/'01-申请信息填报底稿.docx')

# Manual
m=doc_base('奶茶挤挤软件使用说明书','软件版本：V1.7.4（登记候选稿；需对照最终冻结版本复核）')
m.add_heading('文档说明',1); m.add_paragraph('本说明书根据项目源码、产品事实文档及本地候选构建编写。用户计划发布抖音小游戏；当前可核验的 V1.7.4 构建面向 TapTap，抖音实际提交版本尚待确定。正式交存前，应按实际登记版本冻结源码、复核功能并在目标宿主运行，补入清晰截图。')
m.add_heading('1. 软件用途与运行环境',1)
m.add_paragraph('奶茶挤挤是一款竖屏 2D 休闲游戏。用户在杯中接取自动落下的小料，利用左右移动杯体改变承接位置，并通过同等级小料碰撞合成来提升等级与得分。目标是在空间有限的杯体中持续合成，避免小料越过危险线。')
m.add_paragraph('用户计划发布至抖音小游戏。当前已记录的本地候选构建面向 TapTap，不能据此认定其可直接作为抖音运行版本。工程使用 Cocos Creator 3.8.8 和 TypeScript；实际抖音版本的运行环境、平台接口、设备系统及联网条件需按最终构建和实测记录更新。')
m.add_heading('2. 启动与首页',1)
m.add_paragraph('从 TapTap 小游戏入口启动后，程序加载启动资源并进入游戏首页。首页显示游戏标题及可用操作入口。点击“开始”进入新局；如有教程状态，按屏幕提示完成基本操作。若出现启动错误页，按照页面提示重试或返回菜单，并记录设备、构建标识及错误信息。')
m.add_paragraph('【截图待补 1：首页。须为登记版本实际运行截图，显示游戏标题和开始入口；附设备/平台/构建标识记录。】')
m.add_heading('3. 基本对局操作',1)
m.add_paragraph('进入对局后，小料按游戏节奏自动落下。按住杯体并向左或向右拖动，可移动杯体承接小料；松开后杯体停止跟随输入。小料在杯内受物理作用移动，同等级小料接触并满足合成条件时升级为更高等级，界面分数随合成规则增加。')
m.add_paragraph('杯内空间接近危险线时，应调整杯体承接位置，尝试使小料合并并腾出空间。小料越过危险边界后，本局进入结算流程。局内界面显示分数、当前小料状态以及布丁、芋泥、麻薯等高等级小料生成统计。')
m.add_paragraph('【截图待补 2：实际对局界面，显示杯体、落料、分数及局内操作。截图应能对应本节文字。】')
m.add_heading('4. 夹出小料',1)
m.add_paragraph('当局内存在可操作的小料时，点击“夹出”按钮进入选择状态，再点击杯内目标小料将其移除。每局有免费次数；界面按钮显示可用余量。点击取消可退出选择，不消耗次数。成功夹出不直接增加分数；移除后其余小料继续受物理作用下落，后续合成仍按正常规则计分。若没有合法目标或次数用尽，界面会提示当前状态。')
m.add_paragraph('【截图待补 3：选择目标状态及夹出后的局面。需使用目标版本真实界面。】')
m.add_heading('5. 暂停、继续与重新开始',1)
m.add_paragraph('点击暂停入口可暂停当前对局，并进入暂停界面。选择继续可回到当前对局；选择重新开始或返回菜单时，按界面确认提示操作，以避免误结束当前对局。应用切换到后台或恢复时，程序按当前运行状态处理暂停与继续。')
m.add_paragraph('【截图待补 4：暂停菜单及确认界面。】')
m.add_heading('6. 结算、成绩与排行榜',1)
m.add_paragraph('对局结束后进入结算界面，显示本局得分及高等级小料生成统计。符合记录条件的分数写入本机记录。版本 1.7.4 候选包含经典全服最高分榜入口；用户可在首页或结算页进入排行榜，查看榜单和本人名次（以 TapTap 宿主能力、网络和账号状态为准）。提交成绩前会显示确认信息；平台回执未能确认时，应按提示刷新或稍后重试。')
m.add_paragraph('【截图待补 5：结算页；截图待补 6：排行榜页。排行榜截图如为模拟环境，不能用于替代目标宿主实测截图。】')
m.add_heading('7. 本地存档与异常处理',1)
m.add_paragraph('游戏在本机保存玩家进度、纪录和必要的对局状态。重新启动或恢复时，程序读取存档并校验数据；存档缺失或不兼容时按软件规则初始化或迁移可读取的数据。出现资源加载失败、存档错误、网络异常或平台接口暂不可用时，可依界面提示重试、返回菜单或继续使用不依赖该接口的本地玩法。不要在故障时清理应用数据，以免影响本地进度。')
m.add_heading('8. 版本与支持信息',1)
m.add_paragraph('本目录中程序样本取自本地项目业务源码；已知 V1.7.4 候选 buildId 为 20261108-classic-leaderboard-tap-candidate-01，面向 TapTap，尚未上传或完成宿主验证。抖音发布版本和登记版本尚待确定；最终交存前须以将提交抖音审核的同一冻结源码重制程序样本，并同步复核版本号、功能描述和截图。')
m.add_heading('截图与交存检查表',1)
for x in ['使用登记版本在目标 TapTap 宿主中实际操作并截图，不使用网页模拟图替代。','截图遮蔽账号标识等个人信息，且不遮挡关键控件和状态。','一份说明书内截图与操作步骤一一对应，标注图号、名称及说明。','最终版按 A4 排版并核对文档鉴别材料页数和每页文字行数；不足 60 页时按整份文档提交。','删除所有“截图待补”提示并复核软件名称、版本、权利人及功能一致性。']:
    m.add_paragraph(x,style='List Bullet')
m.save(OUT/'02-软件使用说明书-待补真实截图.docx')

# Source sample, 60 sequential pages, 50 nonblank source lines/page
files=sorted([p for p in (PROJECT/'assets'/'scripts').rglob('*') if p.is_file() and p.suffix.lower() in {'.ts','.js'}],key=lambda p:p.as_posix().lower())
entries=[]
for p in files:
    raw=p.read_text(encoding='utf-8-sig').splitlines()
    for no,line in enumerate(raw,1):
        if line.strip(): entries.append((p.relative_to(ROOT).as_posix(),no,line.rstrip()))
if len(entries)<3000: raise RuntimeError(f'Need at least 3000 nonblank source lines, found {len(entries)}')
selected=entries[:1500]+entries[-1500:]
s=doc_base('奶茶挤挤源程序鉴别材料','软件版本：V1.7.4｜一般交存样本：前连续30页 + 后连续30页')
s.add_paragraph('来源：目标项目 assets/scripts 下真实 TypeScript/JavaScript 业务源码。按相对路径及原文件行号拼接；仅移除空行以保证每页 50 行均为非空源码行，不改写代码语句。前30页取拼接源码起始1500行，后30页取拼接源码末尾1500行。源码快照统计和哈希见同目录 source-sample-manifest.json。')
s.add_page_break()
for i in range(60):
    if i: s.add_page_break()
    p=s.add_paragraph(); p.paragraph_format.space_after=Pt(0)
    r=p.add_run(f'第 {i+1:02d} 页 / 60    源程序行 {1+i*50}–{(i+1)*50 if i<30 else len(entries)-1500+(i-29)*50}')
    r.font.name='黑体'; r.font.size=Pt(8)
    for srcpath,lineno,code in selected[i*50:(i+1)*50]:
        p=s.add_paragraph(); p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.0
        run=p.add_run(f'{srcpath}:{lineno}  {code}')
        run.font.name='Consolas'; run.font.size=Pt(6.3); run._element.rPr.rFonts.set(qn('w:eastAsia'),'等线')
s.save(OUT/'03-源程序鉴别材料-前后各30页.docx')
(OUT/'source-sample.txt').write_text('\n'.join(f'{path}:{n}\t{line}' for path,n,line in selected)+'\n',encoding='utf-8')
manifest={'software':'奶茶挤挤','version':'V1.7.4 (candidate; rights-holder confirmation pending)','buildId':'20261108-classic-leaderboard-tap-candidate-01','buildZipSha256':'81505b87bfefa4934b66c43a3ad7cd8b5bf55fe99d7a94c074d89b3a53301db8','snapshot':'working tree at preparation time; source files may have uncommitted modifications','scope':'奶茶挤挤/assets/scripts/**/*.ts, **/*.js; only nonblank source lines counted','files':len(files),'nonblankLines':len(entries),'physicalLines':sum(len(p.read_text(encoding='utf-8-sig').splitlines()) for p in files),'selectedNonblankLines':len(selected),'selection':'first 1500 and last 1500 nonblank source lines of path-sorted concatenation','exclusions':'third-party extensions, node_modules, generated/minified build output, assets, configuration, metadata, declarations outside assets/scripts','filesAndHashes':[{'path':p.relative_to(ROOT).as_posix(),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'nonblankLines':sum(bool(x.strip()) for x in p.read_text(encoding='utf-8-sig').splitlines())} for p in files]}
(OUT/'source-sample-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

# Package notes and proof templates
(OUT/'README.md').write_text('''# 奶茶挤挤软著登记材料包（工作稿）\n\n本目录按 Codex `cn-software-copyright` Skill 制作。登记对象暂定为 Cocos Creator 3.8.8 TapTap 小游戏客户端，版本候选 V1.7.4。由于权利人、完成日期、发表事实和真实运行截图尚未确认，本目录不是可直接签章提交的最终包。\n\n## 文件\n\n- `01-申请信息填报底稿.docx`：拟填字段、来源、待确认项和权属材料清单。\n- `02-软件使用说明书-待补真实截图.docx`：根据功能事实编写，保留六处真实截图待补。\n- `03-源程序鉴别材料-前后各30页.docx`：按路径排序源码形成的60页取样稿，每页50条非空源代码记录。\n- `source-sample.txt`、`source-sample-manifest.json`：源码节选、来源映射、文件哈希和统计口径。\n\n## 尚需申请人补齐\n\n1. 著作权人法定名称、主体类型、身份证明/证照及签章。\n2. 开发方式、权属链、是否原创/修改，必要的合同/任务书/职务开发证明。\n3. 软件完成日期；本版本是否发表，首次发表日期、地点和平台。历史开发测试上传不等于当前候选公开发表。\n4. 确认登记软件名称、简称、版本和申请权利范围。\n5. 提供 V1.7.4 真实 TapTap 宿主截图并与最终冻结源码核对。当前本地模拟界面图没有冒充真实运行截图。\n6. 按登记系统生成并签署官方申请表/确认页；检查当期上传格式及字段要求。\n\n## 核验说明\n\n《计算机软件著作权登记办法》第九至十一条规定申请表、鉴别材料及相关证明；一般交存程序和文档前后各连续30页，不足60页提交全部，程序每页通常不少于50行、文档不少于30行；第十七条要求中文及A4。实际提交应以登记系统当期表单和官方要求为准。当前登记入口公开抓取返回403，未据此假定动态字段、容量或上传格式。\n\n登记程序入口：[中国版权保护中心](https://www.ccopyright.com.cn/)；[登记系统](https://register.ccopyright.com.cn/login.html)。\n''',encoding='utf-8')
(OUT/'04-权属声明模板-需核实后签署.md').write_text('''# 软件开发及权属事实声明模板（不得未经核实签署）\n\n软件名称：奶茶挤挤\n登记版本：V1.7.4（如最终确认）\n\n本人/本单位【著作权人法定全称】确认：\n\n1. 本软件由【开发人/团队/受托方】于【开发期间】以【独立/合作/委托/职务/任务】方式开发，完成日期为【YYYY-MM-DD】。\n2. 软件著作权归属为【具体权利人及份额/范围】；依据为【合同、任务书、职务成果制度或其他事实】。\n3. 软件于【未发表 / YYYY-MM-DD首次发表】在【国家/地区、平台或方式】发表。\n4. 登记源码包含的第三方组件、素材及平台SDK按相应许可使用；本声明不主张第三方作品归申请人所有。\n5. 上述陈述与所提交申请表、源程序、说明书及证明文件一致。\n\n声明人（签字/盖章）：【待填写】\n日期：【待填写】\n''',encoding='utf-8')
(OUT/'05-申报最终核对清单.md').write_text('''# 申报前最终核对清单\n\n- [ ] 权利人、开发方式和权属链已经书面核实，主体证明有效。\n- [ ] 全称/简称/版本、完成日期、发表状态和首次发表信息在全部文件一致。\n- [ ] 最终源码已冻结并保存可追溯快照；按同一版本重新统计程序量与哈希。\n- [ ] 源程序鉴别稿逐页核对真实代码、连续边界、页序、A4、页码和行数；当前 DOCX 尚未导出 PDF 实测分页。\n- [ ] 操作说明书已补入目标版本真实截图，步骤、菜单、按钮及结算状态均实操核对。\n- [ ] 文档鉴别材料逐页核对 A4、页数、正文行数、图注及无残留占位符。\n- [ ] 附齐身份证明/证照、合同/任务书/许可/继受文件（如适用）。\n- [ ] 在中国版权保护中心当前登记系统核对字段、附件格式、签章及上传要求，并使用系统生成的官方申请材料。\n- [ ] 保留最终上传件、签章件、受理回执和补正往来。\n\n当前状态：材料编辑稿已生成；因为权属和日期事实待申请人提供、说明书缺真实运行截图、DOCX未作 PDF 导出分页复核，暂不可标记为可提交。\n''',encoding='utf-8')
print(json.dumps({'output':str(OUT),'files':len(files),'nonblank_lines':len(entries),'source_pages':60,'source_sample_lines':len(selected)},ensure_ascii=False))


