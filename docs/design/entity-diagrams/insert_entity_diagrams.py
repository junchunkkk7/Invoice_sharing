# -*- coding: utf-8 -*-
"""把 17 张系统实体属性图插入《票夹-电子发票共享平台-数据库课程设计作品.docx》3.1 节。

做法：
1. 在 3.1 节每个实体段落（（1）普通用户…（17）管理员审计日志）后面插入
   “居中图片段落 + 题注段落”，格式克隆自文档 3.2 节已有插图和题注；
2. 原 3.2 节的三张 E-R 图题注与正文引用（图3.1～图3.3）顺延为 图3.18～图3.20，
   其余文字保持原样不动。

用法：python insert_entity_diagrams.py <源docx> <输出docx>
"""
from __future__ import annotations

import copy
import os
import re
import shutil
import sys

import docx
from docx.oxml.ns import qn
from docx.shared import Inches
from docx.text.paragraph import Paragraph

HERE = os.path.dirname(os.path.abspath(__file__))
PNG_DIR = os.path.join(HERE, "png")

sys.path.insert(0, HERE)
from generate_entity_diagrams import ENTITIES  # noqa: E402


def find_para(doc, prefix: str) -> Paragraph:
    for p in doc.paragraphs:
        if p.text.strip().startswith(prefix):
            return p
    raise LookupError(prefix)


def main() -> None:
    src, dst = sys.argv[1], sys.argv[2]
    if os.path.abspath(src) != os.path.abspath(dst):
        shutil.copyfile(src, dst)
    doc = docx.Document(dst)

    # 取 3.2 节第一张 E-R 图的插图段落与题注段落作为格式模板
    er_caption = find_para(doc, "图3.1 用户与发票业务E-R图")
    cap_template = copy.deepcopy(er_caption._p)
    pic_template = copy.deepcopy(er_caption._p.getprevious())

    # 清理题注模板：只保留第一个 run（连同其字体格式），去掉其余 run 和文字
    cap_runs = cap_template.findall(qn("w:r"))
    for r in cap_runs[1:]:
        cap_template.remove(r)
    for t in cap_runs[0].findall(qn("w:t")):
        cap_runs[0].remove(t)

    # 清理插图模板：只保留 pPr，去掉原图画内容
    for child in list(pic_template):
        if child.tag != qn("w:pPr"):
            pic_template.remove(child)

    for e in ENTITIES:
        no = e["no"]
        prefix = f"（{no}）{e['cn']}（{e['table']}）："
        anchor = find_para(doc, prefix)

        png = os.path.join(PNG_DIR, f"fig_3_{no:02d}_{e['table']}.png")
        from PIL import Image
        with Image.open(png) as im:
            w_in = im.width / im.info.get("dpi", (300, 300))[0]
        w_in = min(w_in, 5.55)

        # 插图段落
        pic_p_el = copy.deepcopy(pic_template)
        anchor._p.addnext(pic_p_el)
        pic_par = Paragraph(pic_p_el, anchor._parent)
        pic_par.add_run().add_picture(png, width=Inches(w_in))

        # 题注段落（每次从模板深拷贝，避免题注文字在模板间累积）
        cap_p_el = copy.deepcopy(cap_template)
        pic_p_el.addnext(cap_p_el)
        cap_text = f"图3.{no} {e['cn']}实体图"
        from docx.oxml import OxmlElement
        t = OxmlElement("w:t")
        t.set(qn("xml:space"), "preserve")
        t.text = cap_text
        cap_p_el.find(qn("w:r")).append(t)

    # 原 3.2 节图号顺延：图3.1→图3.18、图3.2→图3.19、图3.3→图3.20
    mapping = {"3.1": "3.18", "3.2": "3.19", "3.3": "3.20"}
    changed = []
    for p in doc.paragraphs:
        text = p.text.strip()
        is_caption = bool(re.match(r"^图3\.[123]\s", text))
        is_ref = "所示" in text and re.search(r"图3\.[123]", text) is not None
        if not (is_caption or is_ref):
            continue  # 跳过“3.1 系统实体”等章节标题
        for r in p.runs:
            key = r.text.strip()
            if key in mapping and r.text in (key, key + " "):
                old = r.text
                r.text = old.replace(key, mapping[key])
                changed.append((old, r.text))
    print("renumbered:", changed)

    doc.save(dst)
    print("saved:", dst)


if __name__ == "__main__":
    main()