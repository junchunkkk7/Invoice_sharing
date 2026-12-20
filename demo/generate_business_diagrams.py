import xml.etree.ElementTree as ET
from pathlib import Path

OUT = Path(__file__).parent / '发票平台业务图.drawio'
mxfile = ET.Element('mxfile', {'host':'app.diagrams.net','modified':'2026-11-19T00:00:00.000Z','agent':'Codex','version':'24.7.17','type':'device'})

def make_page(name, title, nodes, edges, page_id):
    diagram=ET.SubElement(mxfile,'diagram',{'id':page_id,'name':name})
    model=ET.SubElement(diagram,'mxGraphModel',{'dx':'1400','dy':'900','grid':'1','gridSize':'10','guides':'1','tooltips':'1','connect':'1','arrows':'1','fold':'1','page':'1','pageScale':'1','pageWidth':'1600','pageHeight':'1000','math':'0','shadow':'0'})
    root=ET.SubElement(model,'root'); ET.SubElement(root,'mxCell',{'id':'0'}); ET.SubElement(root,'mxCell',{'id':'1','parent':'0'})
    ET.SubElement(root,'mxCell',{'id':'title','value':title,'style':'text;html=1;align=left;verticalAlign=middle;fontSize=24;fontStyle=1;fontColor=#173B35;','vertex':'1','parent':'1'}).append(ET.Element('mxGeometry',{'x':'40','y':'24','width':'1450','height':'42','as':'geometry'}))
    for n in nodes:
        ident,label,x,y,w,h,kind=n
        palette={
          'actor':'rounded=1;whiteSpace=wrap;html=1;arcSize=14;fillColor=#FFF5E9;strokeColor=#D88B45;fontColor=#4B3D30;fontSize=14;spacing=10;',
          'process':'rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#F5F8F6;strokeColor=#9DB7AB;fontColor=#203C35;fontSize=14;spacing=10;',
          'main':'rounded=1;whiteSpace=wrap;html=1;arcSize=16;fillColor=#EAF4EE;strokeColor=#3A8069;fontColor=#173B35;fontSize=15;fontStyle=1;spacing=12;',
          'decision':'rhombus;whiteSpace=wrap;html=1;fillColor=#FFF6DB;strokeColor=#D1A54C;fontColor=#504320;fontSize=13;spacing=8;',
          'note':'shape=note;whiteSpace=wrap;html=1;backgroundOutline=1;fillColor=#FFF8E8;strokeColor=#D7B875;fontColor=#604E2D;fontSize=12;spacing=8;',
          'phase':'rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#F2F2F2;strokeColor=#A7A7A7;fontColor=#454545;fontSize=13;dashed=1;spacing=10;'}[kind]
        cell=ET.SubElement(root,'mxCell',{'id':ident,'value':label,'style':palette,'vertex':'1','parent':'1'})
        ET.SubElement(cell,'mxGeometry',{'x':str(x),'y':str(y),'width':str(w),'height':str(h),'as':'geometry'})
    for i,e in enumerate(edges):
        source,target,label,*rest=e; color=rest[0] if rest else '#638579'
        style=f'edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor={color};strokeWidth=2;endArrow=block;endFill=1;fontSize=12;fontColor=#52645E;labelBackgroundColor=#FFFFFF;'
        cell=ET.SubElement(root,'mxCell',{'id':f'e{i+1}','value':label,'style':style,'edge':'1','parent':'1','source':source,'target':target})
        ET.SubElement(cell,'mxGeometry',{'relative':'1','as':'geometry'})

make_page('总览','发票共享与资源管理平台｜业务总览（含 wangye 原型映射）',[
 ('employee','普通员工<br>收集 · 整理 · 申请 · 报销',60,150,210,80,'actor'),('owner','项目负责人<br>发布资源 · 审批申请',60,300,210,80,'actor'),('finance','财务审核员<br>报销审核 · 模拟核销',60,450,210,80,'actor'),('admin','系统管理员<br>用户 · 角色 · 项目 · 规则',60,600,210,80,'actor'),
 ('identity','身份与项目权限<br>登录 / 角色授权 / 项目隔离',360,230,210,90,'main'),
 ('resources','资源与需求管理<br>发布 / 浏览 / 筛选 / 需求',660,125,220,90,'main'),('apply','申请与项目审批<br>提交 → 审批 → 锁定 / 释放',660,285,220,100,'main'),('invoice','发票资料管理<br>录入 → 校验查重 → 可用 / 退回',660,475,220,100,'main'),('claim','报销与模拟核销<br>建单关联 → 审批 → 核销',1010,475,230,100,'main'),
 ('records','状态历史 · 申请记录 · 操作日志',1010,285,230,75,'process'),('extend','扩展管理（第二 / 三阶段）<br>积分（可选）· 调拨 · 统计 · 导入导出 · 脱敏',1010,140,300,90,'phase'),
 ('ui','浏览器页面层<br>Flask + Jinja2（候选架构）',360,720,220,75,'process'),('api','HTTP / REST API',660,720,180,75,'process'),('backend','Spring Boot 核心业务<br>权限 · 规则 · 状态流转',900,720,240,75,'process'),('db','MySQL',1210,720,160,75,'process'),
 ('prototype','wangye 当前原型：个人发票工作台<br>上传 / 校对 / 搜索筛选 / 文件夹 / 本地报销归档<br>项目共享、查验、邮箱等均为浏览器本地演示<br>无真实 OCR、税务查验、邮箱或后端连接',360,865,700,90,'note'),
], [('employee','identity','登录 / 访问'),('owner','identity','按项目授权'),('finance','identity','财务权限'),('admin','identity','维护基础数据'),('identity','resources','授权访问'),('resources','apply','可申请资源'),('apply','records','审批结果与状态'),('invoice','claim','可选发票关联'),('claim','records','核销记录'),('resources','extend','业务数据'),('ui','api','页面请求'),('api','backend','业务 API'),('backend','db','读写核心数据'),('prototype','resources','个人发票库映射','#C89251'),('prototype','claim','原型报销归档映射','#C89251')], 'overview')

make_page('第一阶段-资源申请审批','第一阶段｜资源发布、申请与审批闭环',[
 ('admin','管理员维护用户 / 角色 / 项目',60,100,230,75,'actor'),('owner','项目负责人',60,260,180,70,'actor'),('employee','普通员工',60,470,180,70,'actor'),
 ('publish','发布共享资源<br>录入必要字段',360,115,190,80,'process'),('need','发布资源需求<br>保存需求记录',360,255,190,80,'process'),('browse','浏览项目资源<br>按项目 / 类别 / 金额筛选',360,435,210,90,'process'),('available','资源可用？',680,455,130,85,'decision'),('submit','提交申请<br>校验项目权限与重复申请',900,455,220,90,'main'),('review','负责人审核<br>批准 / 驳回 + 意见',1200,455,220,90,'main'),('approved','批准：锁定资源<br>禁止其他有效申请',1200,270,220,85,'process'),('rejected','驳回 / 有效取消<br>释放资源',900,270,220,85,'process'),('history','查看本人申请记录<br>负责人查看项目记录',900,115,220,85,'process'),('rule','规则：已锁定 / 已核销不可再次申请；<br>无项目权限不得查看或操作。<br>取消权限、超时释放时限待确认。',360,650,620,85,'note'),('prototype','原型映射：发票列表搜索 / 筛选、个人文件夹和本地记录；<br>项目资源发布、授权审批后端尚不属于当前静态原型。',360,800,760,70,'note')
], [('admin','publish','基础信息'),('owner','publish','有权限发布'),('employee','need','可发布需求'),('employee','browse','查看资源'),('publish','browse','可见资源'),('need','browse','需求记录'),('browse','available','选择资源'),('available','submit','是'),('submit','review','待审批'),('review','approved','批准','#3A8069'),('review','rejected','驳回','#C26D58'),('approved','history','记录结果'),('rejected','history','记录结果'),('history','browse','查看状态'),('rule','submit','约束')], 'phase1')

make_page('第二阶段-发票报销','第二阶段｜模拟发票、查重、报销审批与核销',[
 ('user','员工 / 发票录入人',60,220,190,75,'actor'),('checker','财务审核员',60,540,190,75,'actor'),('entry','录入模拟发票<br>维护已确认字段',350,195,210,85,'main'),('validate','字段校验 + 唯一标识查重',650,195,220,85,'process'),('pass','校验通过？',950,205,145,85,'decision'),('available','合格：进入可用状态',1200,135,220,75,'process'),('return','不合格：说明原因<br>退回修正并留处理结果',1200,270,220,85,'process'),('create','选择一张或多张发票<br>创建报销单并关联',350,470,240,90,'main'),('review','审核报销单<br>通过 / 驳回 + 意见',700,490,220,90,'process'),('decision','审核通过？',1000,490,145,85,'decision'),('writeoff','通过：关联资源标记<br>模拟已核销',1240,435,220,85,'process'),('reject','驳回：按确认规则恢复<br>关联资源状态',1240,570,220,85,'process'),('optional','可选扩展：文件上传（格式待确认）、积分（待确认）、调拨记录、关键操作日志。<br>不接真实税务平台、不执行真实报销或资金结算。',350,710,850,80,'note'),('prototype','原型现状：上传与字段校对是本地模拟；报销单可创建本地关联记录，<br>查验页面只展示模拟提示，未接真实 OCR / 税务服务。',350,840,850,75,'note')
], [('user','entry','填写资料'),('entry','validate','提交校验'),('validate','pass','校验结果'),('pass','available','是'),('pass','return','否'),('available','create','选择发票'),('user','create','创建报销'),('create','review','待审核'),('checker','review','处理'),('review','decision','审核结论'),('decision','writeoff','通过','#3A8069'),('decision','reject','驳回','#C26D58'),('optional','review','扩展留痕')], 'phase2')

make_page('第三阶段-运营管理','第三阶段｜统计、数据交换、隐私与交付',[
 ('admin','管理员 / 授权用户',60,220,210,80,'actor'),('records','业务记录<br>资源 · 申请 · 发票 · 报销',370,220,250,90,'main'),('report','项目统计报表<br>发布 / 申请 / 使用 / 类别',740,110,250,90,'process'),('io','授权范围内导入 / 导出<br>Excel 能力按验收确定',740,265,270,90,'process'),('privacy','敏感信息脱敏<br>按角色与项目权限展示',740,420,270,90,'process'),('audit','关键操作审计<br>操作者 · 时间 · 对象 · 结果',370,440,250,90,'process'),('deploy','部署与验收材料<br>运行说明 · 演示数据 · 用户说明',1120,265,270,90,'main'),('optional','可选 / 待定：重复记录拦截统计、公告通知、文件导入导出范围。<br>性能指标、浏览器范围、部署环境由课程验收规模确认。',370,660,720,90,'note')
], [('admin','records','授权查询'),('records','report','汇总'),('records','io','受控交换'),('records','privacy','最小化展示'),('records','audit','关键操作留痕'),('report','deploy','验收展示'),('io','deploy','演示材料'),('privacy','deploy','隐私检查'),('optional','report','范围确认')], 'phase3')

make_page('原型-个人发票工作台','wangye 原型｜个人发票管理与报销归档流程（本地演示）',[
 ('add','添加发票<br>上传 / 文件入口',60,200,210,85,'main'),('review','字段校对<br>日期 · 金额 · 销方 · 购方 · 分类',350,200,260,90,'process'),('save','保存到本地发票库<br>浏览器 localStorage',720,200,250,90,'process'),('organize','搜索 / 筛选 / 排序<br>文件夹 / 批量分类',1090,200,260,90,'process'),('choose','选择待报销发票',1090,420,230,80,'process'),('claim','创建本地报销单<br>发票状态变为已关联',720,420,250,90,'main'),('archive','报销单记录<br>回看关联发票明细',350,420,250,90,'process'),('tools','工具箱 / CSV 导出<br>回收站 / 导入记录',60,540,250,90,'process'),('demo','模拟查验 · 邮箱授权展示<br>不连接真实外部服务',350,600,260,85,'phase'),('share','项目内共享 / 个人分享预览<br>仅本地演示数据',720,600,300,85,'phase'),('boundary','边界说明：无真实 OCR、税务查验、邮箱连接或平台后端同步；<br>项目角色权限、正式审批与模拟核销属于需求规划，不应从当前原型推断已实现。',60,780,1000,85,'note')
], [('add','review','识别结果待人工核对'),('review','save','确认保存'),('save','organize','查找与整理'),('organize','choose','筛选待报销'),('choose','claim','创建并关联'),('claim','archive','归档可回看'),('save','tools','维护数据'),('tools','demo','打开演示页'),('save','share','本地共享预览')], 'prototype')

ET.indent(mxfile, space='  ')
OUT.write_bytes(ET.tostring(mxfile, encoding='utf-8', xml_declaration=True))
print(OUT)
