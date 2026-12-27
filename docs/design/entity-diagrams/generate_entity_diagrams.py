# -*- coding: utf-8 -*-
"""生成《票夹-电子发票共享平台》数据库课程设计报告 3.1 节的 17 张系统实体属性图。

每张图按范文格式绘制：矩形表示实体，椭圆表示属性，直线连接；
带下划线的属性为实体的标识属性（主键）。属性清单直接取自报告 3.1 节正文，
保证图片与文字一致。用法：python generate_entity_diagrams.py
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass, field
from typing import List, Tuple

from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# 基础参数（单位：英寸 / 磅）
# ---------------------------------------------------------------------------
OUT_DPI = 300          # 输出图片分辨率
SS = 2                 # 超采样倍数，用于抗锯齿
PX = OUT_DPI * SS / 72  # 1 磅对应的绘制像素数

FONT_PATH = r"C:\Windows\Fonts\simsun.ttc"   # 宋体，与范文一致
ATTR_PT = 9.0          # 属性文字字号
ENTITY_PT = 10.0       # 实体名称字号
LINE_PT = 0.9          # 线条粗细

ELLIPSE_H = 0.36       # 属性椭圆高度
ELLIPSE_PAD = 0.24     # 属性椭圆在文字宽度两侧的留白
ELLIPSE_MIN_W = 0.64
RECT_H = 0.50          # 实体矩形高度
RECT_PAD = 0.54        # 实体矩形在文字宽度两侧的留白
RECT_MIN_W = 1.15

MARGIN = 0.08          # 画布四周留白
GAP_V = 0.34           # 上下属性行与矩形之间的竖直间距
GAP_H = 0.40           # 左右属性列与矩形之间的水平间距
GAP_X = 0.12           # 同一行相邻椭圆的水平间距
ROW_PITCH_GAP = 0.10   # 左右属性列相邻椭圆的竖直间距
MAX_W = 5.45           # 最大宽度（正文宽度 6.06in，文档现有插图宽 5.55in）

# ---------------------------------------------------------------------------
# 17 个实体的属性清单（取自报告 3.1 节，顺序与正文一致；key=True 为标识属性）
# ---------------------------------------------------------------------------
ENTITIES = [
    dict(no=1, cn="普通用户", table="login_user", attrs=[
        ("用户ID", True), ("用户名", False), ("密码", False),
        ("显示姓名", False), ("账号状态", False), ("创建时间", False)]),
    dict(no=2, cn="管理员", table="admin_user", attrs=[
        ("管理员ID", True), ("用户名", False), ("密码", False),
        ("显示姓名", False), ("账号状态", False), ("创建时间", False)]),
    dict(no=3, cn="账号申请", table="account_application", attrs=[
        ("申请ID", True), ("申请人", False), ("审核人", False), ("状态", False),
        ("申请理由", False), ("提交时间", False), ("审批时间", False), ("审批说明", False)]),
    dict(no=4, cn="站内通知", table="notification", attrs=[
        ("消息ID", True), ("接收人", False), ("消息类型", False), ("内容", False),
        ("关联申请", False), ("是否已读", False), ("创建时间", False)]),
    dict(no=5, cn="登录尝试", table="login_attempt", attrs=[
        ("记录ID", True), ("用户名", False), ("IP地址", False),
        ("是否成功", False), ("尝试时间", False)]),
    dict(no=6, cn="收票邮箱", table="user_mailbox", attrs=[
        ("用户ID", True), ("版本标识", False), ("邮箱地址", False),
        ("加密授权码", False), ("更新时间", False)]),
    dict(no=7, cn="发票分类", table="invoice_category", attrs=[
        ("分类ID", True), ("所属用户", False), ("分类名称", False), ("匹配规则", False)]),
    dict(no=8, cn="文件夹", table="invoice_folder", attrs=[
        ("文件夹ID", True), ("所属用户", False), ("文件夹名称", False), ("图标", False)]),
    dict(no=9, cn="报销单", table="invoice_claim", attrs=[
        ("报销单ID", True), ("所属用户", False), ("名称", False),
        ("创建时间", False), ("更新时间", False)]),
    dict(no=10, cn="个人发票", table="user_invoice", attrs=[
        ("记录ID", True), ("所属用户", False), ("原文件名", False), ("存储文件名", False),
        ("文件类型", False), ("文件大小", False), ("开票日期", False), ("金额", False),
        ("销售方", False), ("购买方", False), ("商品名称", False), ("分类", False),
        ("上传时间", False), ("发票号码", False), ("发票类型", False), ("标题", False),
        ("销售方税号", False), ("不含税金额", False), ("税额", False), ("开票人", False),
        ("商品明细", False), ("备注", False), ("文件夹", False), ("报销单", False),
        ("关联时间", False), ("顺序号", False), ("删除时间", False),
        ("来源共享发票", False), ("共享发起人", False)]),
    dict(no=11, cn="发票附件", table="invoice_attachment", attrs=[
        ("附件ID", True), ("所属发票", False), ("原文件名", False),
        ("存储文件名", False), ("上传时间", False)]),
    dict(no=12, cn="共享发票", table="shared_invoice", attrs=[
        ("共享发票ID", True), ("原文件名", False), ("存储文件名", False), ("文件类型", False),
        ("开票日期", False), ("金额", False), ("销售方", False), ("购买方", False),
        ("商品名称", False), ("分类", False), ("上传人", False), ("上传时间", False),
        ("发布者", False), ("共享范围", False), ("原发票ID", False), ("发票号码", False),
        ("发票明细", False), ("审核状态", False), ("审核原因", False), ("兑换人", False),
        ("兑换时间", False), ("审核管理员", False), ("审核时间", False)]),
    dict(no=13, cn="共享接收人", table="shared_invoice_recipient", attrs=[
        ("共享发票ID", True), ("用户ID", True)]),
    dict(no=14, cn="积分账户", table="point_account", attrs=[
        ("用户ID", True), ("当前余额", False), ("更新时间", False)]),
    dict(no=15, cn="积分流水", table="point_ledger", attrs=[
        ("流水ID", True), ("用户ID", False), ("变动值", False), ("变动后余额", False),
        ("流水类型", False), ("关联业务ID", False), ("备注", False), ("创建时间", False)]),
    dict(no=16, cn="发票查验记录", table="invoice_verification_record", attrs=[
        ("记录ID", True), ("所属用户", False), ("发票号码", False), ("发票代码", False),
        ("开票日期", False), ("金额", False), ("校验码", False), ("查验结果", False),
        ("问题列表", False), ("创建时间", False)]),
    dict(no=17, cn="管理员审计日志", table="admin_audit_log", attrs=[
        ("日志ID", True), ("操作人ID", False), ("操作人名称", False), ("操作类型", False),
        ("操作对象", False), ("操作说明", False), ("操作时间", False)]),
]


@dataclass
class AttrBox:
    """一个属性椭圆。"""
    text: str
    key: bool
    w: float
    h: float = ELLIPSE_H
    cx: float = 0.0
    cy: float = 0.0

    @property
    def left(self) -> float:
        return self.cx - self.w / 2

    @property
    def right(self) -> float:
        return self.cx + self.w / 2

    @property
    def top(self) -> float:
        return self.cy - self.h / 2

    @property
    def bottom(self) -> float:
        return self.cy + self.h / 2


@dataclass
class Layout:
    """一张实体图的完整几何布局（单位英寸）。"""
    canvas_w: float
    canvas_h: float
    rect: Tuple[float, float, float, float]  # x0, y0, x1, y1
    attrs: List[AttrBox] = field(default_factory=list)
    style: str = "fan"  # fan：椭圆朝向矩形中心引线；columns：左右两列水平引线汇入矩形边/角


def text_width_in(text: str, pt: float) -> float:
    """按宋体字形测量文字宽度（英寸）。"""
    font = ImageFont.truetype(FONT_PATH, int(round(pt * PX)))
    return font.getlength(text) / PX / 72.0


def make_attr(text: str, key: bool) -> AttrBox:
    w = max(ELLIPSE_MIN_W, text_width_in(text, ATTR_PT) + ELLIPSE_PAD)
    return AttrBox(text=text, key=key, w=w)


def arrange_row(attrs: List[AttrBox], gap: float, center_x: float, cy: float) -> float:
    """把一组椭圆横向居中排成一行，返回总宽度。"""
    total = sum(a.w for a in attrs) + gap * (len(attrs) - 1)
    x = center_x - total / 2
    for a in attrs:
        a.cx = x + a.w / 2
        a.cy = cy
        x += a.w + gap
    return total


def row_width(attrs: List[AttrBox], gap: float) -> float:
    return sum(a.w for a in attrs) + gap * (len(attrs) - 1)


def row_gap_for(capacity: int) -> float:
    """在最大宽度内尽量放下最多椭圆，返回可用的水平间距。"""
    return GAP_X


def max_per_row(attrs: List[AttrBox], max_w: float) -> int:
    """在给定宽度内一行最多能放几个最宽的椭圆。"""
    widest = max(a.w for a in attrs)
    n = 1
    while (n + 1) * widest + n * GAP_X <= max_w:
        n += 1
    return n


def build_layout(entity: dict) -> Layout:
    attrs = [make_attr(t, k) for t, k in entity["attrs"]]
    n = len(attrs)
    rect_w = max(RECT_MIN_W, text_width_in(entity["cn"], ENTITY_PT) + RECT_PAD)
    rect_h = RECT_H

    # ---- 情况 A：不超过 5 个属性，单行弧形排在矩形上方（同范文 3.3/3.5/3.6）----
    if n <= 5:
        gap = GAP_X
        content_w = max(row_width(attrs, gap), rect_w)
        canvas_w = content_w + 2 * MARGIN
        cx = canvas_w / 2
        top_cy = MARGIN + ELLIPSE_H / 2
        arrange_row(attrs, gap, cx, top_cy)
        rect_y0 = MARGIN + ELLIPSE_H + GAP_V
        rect = (cx - rect_w / 2, rect_y0, cx + rect_w / 2, rect_y0 + rect_h)
        canvas_h = rect[3] + MARGIN
        return Layout(canvas_w, canvas_h, rect, attrs)

    # ---- 情况 B：6～12 个属性，上下两行（同范文 3.2/3.4 的上下分布）----
    if n <= 12:
        top_n = (n + 1) // 2
        top, bottom = attrs[:top_n], attrs[top_n:]
        gap = GAP_X
        # 若最大一行仍超出可用宽度，缩小行内间距
        limit = MAX_W - 2 * MARGIN
        widest_row = max(row_width(top, gap), row_width(bottom, gap))
        while widest_row > limit and gap > 0.05:
            gap -= 0.01
            widest_row = max(row_width(top, gap), row_width(bottom, gap))
        content_w = max(widest_row, rect_w)
        canvas_w = content_w + 2 * MARGIN
        cx = canvas_w / 2
        top_cy = MARGIN + ELLIPSE_H / 2
        arrange_row(top, gap, cx, top_cy)
        rect_y0 = MARGIN + ELLIPSE_H + GAP_V
        rect_y1 = rect_y0 + rect_h
        bottom_cy = rect_y1 + GAP_V + ELLIPSE_H / 2
        arrange_row(bottom, gap, cx, bottom_cy)
        rect = (cx - rect_w / 2, rect_y0, cx + rect_w / 2, rect_y1)
        canvas_h = bottom_cy + ELLIPSE_H / 2 + MARGIN
        return Layout(canvas_w, canvas_h, rect, attrs)

    # ---- 情况 C：超过 12 个属性，左右两列竖排，矩形居中 ----
    # 连接线从椭圆靠矩形一侧的端点水平引出，超出矩形高度时汇入矩形上下角，
    # 全程走两列与矩形之间的空白通道，不穿过其他椭圆。
    k_left = (n + 1) // 2
    left, right = attrs[:k_left], attrs[k_left:]
    pitch = ELLIPSE_H + ROW_PITCH_GAP
    left_h = (len(left) - 1) * pitch + ELLIPSE_H
    right_h = (len(right) - 1) * pitch + ELLIPSE_H
    body_h = max(left_h, right_h, rect_h)

    left_w = max(a.w for a in left)
    right_w = max(a.w for a in right)
    canvas_w = left_w + GAP_H + rect_w + GAP_H + right_w + 2 * MARGIN
    canvas_h = body_h + 2 * MARGIN

    cx = canvas_w / 2
    rect_cy = canvas_h / 2
    rect = (cx - rect_w / 2, rect_cy - rect_h / 2, cx + rect_w / 2, rect_cy + rect_h / 2)

    def place_column(col: List[AttrBox], center_x: float) -> None:
        h = (len(col) - 1) * pitch + ELLIPSE_H
        y = canvas_h / 2 - h / 2 + ELLIPSE_H / 2
        for a in col:
            a.cx = center_x
            a.cy = y
            y += pitch

    place_column(left, MARGIN + left_w / 2)
    place_column(right, canvas_w - MARGIN - right_w / 2)

    return Layout(canvas_w, canvas_h, rect, attrs, style="columns")


# ---------------------------------------------------------------------------
# 绘制
# ---------------------------------------------------------------------------
def to_px(v: float) -> float:
    return v * OUT_DPI * SS


def ellipse_edge_point(cx: float, cy: float, a: float, b: float, tx: float, ty: float) -> Tuple[float, float]:
    """椭圆中心指向 (tx, ty) 方向与椭圆边界的交点。"""
    dx, dy = tx - cx, ty - cy
    denom = math.sqrt((dx / a) ** 2 + (dy / b) ** 2)
    return cx + dx / denom, cy + dy / denom


def rect_edge_point(x0: float, y0: float, x1: float, y1: float, fx: float, fy: float) -> Tuple[float, float]:
    """矩形内部一点指向外部一点 (fx, fy) 方向与矩形边界的交点（从矩形中心出发）。"""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    dx, dy = fx - cx, fy - cy
    if dx == 0 and dy == 0:
        return cx, cy
    tx = ((x1 - x0) / 2) / abs(dx) if dx else float("inf")
    ty = ((y1 - y0) / 2) / abs(dy) if dy else float("inf")
    t = min(tx, ty)
    return cx + dx * t, cy + dy * t


def render(entity: dict, out_path: str) -> Tuple[int, int, float, float]:
    layout = build_layout(entity)
    W = int(round(layout.canvas_w * OUT_DPI * SS))
    H = int(round(layout.canvas_h * OUT_DPI * SS))
    img = Image.new("RGB", (W, H), "white")
    draw = ImageDraw.Draw(img)
    line_w = max(1, int(round(LINE_PT * PX)))

    font_attr = ImageFont.truetype(FONT_PATH, int(round(ATTR_PT * PX)))
    font_ent = ImageFont.truetype(FONT_PATH, int(round(ENTITY_PT * PX)))

    x0, y0, x1, y1 = layout.rect
    rcx, rcy = (x0 + x1) / 2, (y0 + y1) / 2

    # 1) 连接线：属性椭圆 → 实体矩形
    for a in layout.attrs:
        if layout.style == "columns":
            # 两列布局：从椭圆靠矩形一侧的端点水平引出，高度超出矩形时汇入矩形角点
            if a.cx < rcx:
                sx, sy = a.right, a.cy
                ex, ey = x0, min(max(a.cy, y0), y1)
            else:
                sx, sy = a.left, a.cy
                ex, ey = x1, min(max(a.cy, y0), y1)
        else:
            sx, sy = ellipse_edge_point(a.cx, a.cy, a.w / 2, a.h / 2, rcx, rcy)
            ex, ey = rect_edge_point(x0, y0, x1, y1, a.cx, a.cy)
        draw.line([(to_px(sx), to_px(sy)), (to_px(ex), to_px(ey))], fill="black", width=line_w)

    # 2) 实体矩形与名称
    draw.rectangle([to_px(x0), to_px(y0), to_px(x1), to_px(y1)], outline="black", width=line_w)
    draw.text((to_px(rcx), to_px(rcy)), entity["cn"], font=font_ent, fill="black", anchor="mm")

    # 3) 属性椭圆、文字及标识属性下划线
    for a in layout.attrs:
        draw.ellipse([to_px(a.left), to_px(a.top), to_px(a.right), to_px(a.bottom)],
                     outline="black", width=line_w)
        cxp, cyp = to_px(a.cx), to_px(a.cy)
        draw.text((cxp, cyp), a.text, font=font_attr, fill="black", anchor="mm")
        if a.key:
            l, t, r, b = draw.textbbox((cxp, cyp), a.text, font=font_attr, anchor="mm")
            uy = b + int(round(0.6 * PX))  # 下划线位于文字基线下方
            draw.line([(l - int(round(1.0 * PX)), uy), (r + int(round(1.0 * PX)), uy)],
                      fill="black", width=max(1, int(round(0.8 * PX))))

    # 4) 超采样降采样，得到平滑边缘
    final = img.resize((W // SS, H // SS), Image.LANCZOS)
    final.save(out_path, "PNG", dpi=(OUT_DPI, OUT_DPI))
    return layout.canvas_w, layout.canvas_h, final.width / OUT_DPI, final.height / OUT_DPI


def main() -> None:
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "png")
    os.makedirs(out_dir, exist_ok=True)
    for e in ENTITIES:
        fname = f"fig_3_{e['no']:02d}_{e['table']}.png"
        out_path = os.path.join(out_dir, fname)
        w_in, h_in, pw, ph = render(e, out_path)
        print(f"{fname}: {w_in:.2f}in x {h_in:.2f}in  ({ph and pw:.2f})")


if __name__ == "__main__":
    main()