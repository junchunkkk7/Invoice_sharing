const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const iconPaths = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload:
    '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  camera:
    '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  sort: '<path d="M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3"/>',
  filter: '<path d="M4 5h16l-6.5 7.5V19l-5-2v-4.5L4 5Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  invoices: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h5M9 12h7M9 16h7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  shield:
    '<path d="M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m9 12 2 2 4-5"/>',
  receipt:
    '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  history:
    '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  toolbox:
    '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v2h4v-2"/>',
  link: '<path d="M9 15 7 17a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 2 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0m-5-5h10"/>',
  report: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h4"/>',
};
function svgIcon(name) {
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${iconPaths[name] || iconPaths.invoices}</svg>`;
}
const seed = [
  {
    id: "demo-1",
    date: "2026-05-05",
    amount: 295,
    seller: "郑立萍（个人）",
    buyer: "广州粤色满园餐饮管理有限公司",
    goods: "餐饮服务*餐费",
    category: "餐饮费",
    name: "发票案例1.jpg",
    status: "unlinked",
    color: "#f6eee8",
  },
  {
    id: "demo-2",
    date: "2026-04-22",
    amount: 128.5,
    seller: "广州云帆科技有限公司",
    buyer: "林晓",
    goods: "信息技术服务*软件服务费",
    category: "办公用品",
    name: "电子发票_0422.png",
    status: "unlinked",
    color: "#eef1eb",
  },
];
const readArray = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value)
      ? value.filter(
          (item) => item && typeof item === "object" && !Array.isArray(item),
        )
      : fallback;
  } catch {
    return fallback;
  }
};
const createId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
let invoices = readArray("wangye-invoices", seed).map((x) =>
    x.folder === "default" ? { ...x, folder: "" } : x,
  ),
  trash = readArray("wangye-trash", []),
  importHistory = readArray("wangye-history", []),
  folders = readArray("wangye-folders", []),
  claims = readArray("wangye-claims", [])
    .filter((c) => Array.isArray(c.items))
    .map((c) => ({
      ...c,
      items: c.items.filter(
        (item) => item && typeof item === "object" && !Array.isArray(item),
      ),
    })),
  sortAsc = false,
  selected = new Set(),
  uploadFiles = [],
  currentReview = null,
  currentPage = 1;
function persist() {
  try {
    localStorage.setItem("wangye-invoices", JSON.stringify(invoices));
    localStorage.setItem("wangye-trash", JSON.stringify(trash));
    localStorage.setItem("wangye-history", JSON.stringify(importHistory));
    localStorage.setItem("wangye-folders", JSON.stringify(folders));
    localStorage.setItem("wangye-claims", JSON.stringify(claims));
    return true;
  } catch {
    toast("浏览器未允许本地保存；本次更改离开页面后可能丢失");
    return false;
  }
}
function toast(msg) {
  let el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}
function esc(s = "") {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function dateOK(d, mode) {
  if (mode === "all") return true;
  if (!d) return mode === "older";
  let delta = (Date.now() - new Date(d).getTime()) / 86400000;
  return mode === "recent" ? delta <= 183 : delta > 183;
}
let lastModalFocus = null;
function openModal(html) {
  lastModalFocus = document.activeElement;
  $("#modalContent").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
  requestAnimationFrame(() => $("#modalClose")?.focus());
}
function closeModal() {
  $("#modalBackdrop").classList.remove(
    "open",
    "folder-modal",
    "folder-compact",
  );
  $("#fileInput").value = "";
  uploadFiles = [];
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  currentReview = null;
  lastModalFocus?.focus?.();
}
function uploadModal() {
  openModal(
    `<h2>上传发票文件</h2><div class="upload-hint">支持 JPG、PNG、WEBP、BMP 图片；单个文件不超过 12 MB。图片会发送到 Flask 进行 OCR。</div><div class="dropzone" id="dropzone"><b>＋</b>点击选择图片，或将图片拖放到此处<br><small>可一次选择多张发票图片</small></div><div class="file-list" id="fileList"></div><div class="modal-actions"><button class="secondary" id="cancelUpload">取消</button><button class="primary orange-btn" id="startReview">开始 OCR 识别</button></div>`,
  );
  $("#dropzone").onclick = () => $("#fileInput").click();
  $("#fileInput").onchange = (e) => setFiles([...e.target.files]);
  $("#cancelUpload").onclick = closeModal;
  $("#startReview").onclick = beginReview;
  $("#dropzone").ondragover = (e) => e.preventDefault();
  $("#dropzone").ondrop = (e) => {
    e.preventDefault();
    setFiles([...e.dataTransfer.files]);
  };
}
function setFiles(files) {
  const maxBytes = 12 * 1024 * 1024,
    allowed = /\.(jpe?g|png|webp|bmp)$/i;
  const accepted = [],
    errors = [];
  files.forEach((f) => {
    if (f.size > maxBytes) errors.push(`${f.name} 超过 12 MB`);
    else if (!allowed.test(f.name)) errors.push(`${f.name} 格式不支持`);
    else accepted.push(f);
  });
  uploadFiles = accepted;
  $("#fileList").innerHTML =
    (accepted
      .map(
        (f) =>
          `<div class=\"file-item\"><span>${esc(f.name)}</span><span>${(f.size / 1024 / 1024).toFixed(2)} MB</span></div>`,
      )
      .join("") || "尚未选择有效文件") +
    (errors.length
      ? `<p class=\"field-error\" role=\"alert\">${errors.map(esc).join("；")}</p>`
      : "");
}
function beginReview() {
  if (!uploadFiles.length) {
    toast("请先选择发票文件");
    return;
  }
  let files = [...uploadFiles];
  processFile(0, files);
}
async function processFile(i, files) {
  if (i >= files.length) {
    importHistory.push({
      date: new Date().toLocaleString("zh-CN"),
      count: files.length,
      files: files.map((f) => f.name),
    });
    persist();
    render();
    toast(`已完成 ${files.length} 个文件的演示识别`);
    return;
  }
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  let f = files[i],
    url =
      f.type.startsWith("image/") && URL.createObjectURL
        ? URL.createObjectURL(f)
        : "";
  currentReview = { file: f, url };
  let recognition = null;
  let recognitionError = "";
  try {
    if (!window.invoiceApi) throw new Error("OCR 接口尚未初始化，请刷新页面重试");
    recognition = await window.invoiceApi.recognize(f);
  } catch (error) {
    recognitionError = error instanceof Error ? error.message : "OCR 识别失败";
  }
  const recognizedFields = recognition?.fields || {};
  const categories = ["餐饮费", "差旅费", "办公用品", "交通费", "其他"];
  const selectedCategory = categories.includes(recognizedFields.category)
    ? recognizedFields.category
    : "其他";
  const categoryOptions = categories
    .map(
      (category) =>
        `<option ${category === selectedCategory ? "selected" : ""}>${esc(category)}</option>`,
    )
    .join("");
  const rawText = recognition?.raw_text
    ? esc(recognition.raw_text)
    : esc(recognitionError || "没有识别到文字；可以手动填写发票信息。");
  openModal(
    `<h2>核对发票信息 <small style="color:#9aa1a4;font-size:13px">${i + 1}/${files.length}</small></h2><div class="steps"><span class="step">1 上传文件</span><span class="step current">2 OCR 识别与校对</span><span class="step">3 保存到发票夹</span></div>${recognition ? `<p class="upload-hint">OCR 已识别 ${recognition.line_count} 行文字，平均置信度 ${(recognition.average_confidence * 100).toFixed(0)}%。请核对后保存。</p>` : `<p class="field-error" role="status">${esc(recognitionError)}。你仍可手动填写字段。</p>`}<div class="review-layout"><div class="preview">${url ? `<img src="${url}" alt="发票预览">` : '<div class="preview-placeholder">▧<br><small>图片预览暂不可用</small></div>'}</div><form class="review-form" id="reviewForm"><label>开票日期<input name="date" type="date" value="${esc(recognizedFields.invoice_date || "")}" required></label><label>发票金额（元）<input name="amount" type="number" step="0.01" value="${esc(recognizedFields.amount || "")}" min="0.01" max="999999999.99" required></label><label>销售方<input name="seller" value="${esc(recognizedFields.seller || "")}" maxlength="120" required></label><label>购买方<input name="buyer" value="${esc(recognizedFields.buyer || "")}" maxlength="120"></label><label>货物/服务<input name="goods" value="${esc(recognizedFields.goods || "")}" maxlength="160"></label><label>分类<select name="category">${categoryOptions}</select></label></form></div><details style="margin-top:14px;color:#929ba0"><summary>查看 OCR 原始识别文字</summary><pre style="white-space:pre-wrap;max-height:220px;overflow:auto">${rawText}</pre></details><div class="modal-actions"><button class="secondary" id="cancelReview">取消</button><button class="primary orange-btn" id="saveReview">确认保存到个人发票夹</button></div>`,
  );
  $("#cancelReview").onclick = closeModal;
  $("#saveReview").onclick = async () => {
    let form = new FormData($("#reviewForm")),
      amount = Number(form.get("amount")),
      seller = String(form.get("seller") || "").trim();
    if (
      !form.get("date") ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 999999999.99 ||
      !seller
    ) {
      toast("请检查开票日期、金额和销售方信息");
      return;
    }
    let savedInvoice;
    try {
      if (!window.invoiceApi) throw new Error("发票保存接口尚未初始化，请刷新页面重试");
      const response = await window.invoiceApi.save(f, {
        invoice_date: String(form.get("date") || ""),
        amount: String(form.get("amount") || ""),
        seller,
        buyer: String(form.get("buyer") || "").trim(),
        goods: String(form.get("goods") || "").trim(),
        category: String(form.get("category") || "其他"),
      });
      savedInvoice = response.invoice;
    } catch (error) {
      toast(error instanceof Error ? error.message : "发票保存失败，请稍后重试");
      return;
    }
    let n = {
      ...savedInvoice,
      status: "unlinked",
      color: "#f4f1ec",
    };
    invoices.unshift(n);
    if (i + 1 < files.length) processFile(i + 1, files);
    else {
      importHistory.push({
        date: new Date().toLocaleString("zh-CN"),
        count: files.length,
        files: files.map((v) => v.name),
      });
      persist();
      closeModal();
      render();
      toast("发票已保存到你的个人发票夹");
    }
  };
}
function showPage(id = "all_invoice") {
  let pageId = !id || id === "workspace" ? "all_invoice" : id;
  const pageView = pageId === "all_invoice" ? null : document.getElementById(pageId);
  if (pageId !== "all_invoice" && !pageView?.classList.contains("page-view")) {
    pageId = "all_invoice";
  }

  $(".workspace").style.display = pageId === "all_invoice" ? "block" : "none";
  $$(".page-view").forEach((page) =>
    page.classList.toggle("visible", page.id === pageId),
  );
  return pageId;
}

function navigateToPage(id = "all_invoice") {
  const pageId = !id || id === "workspace" ? "all_invoice" : id;
  if (location.hash === `#${pageId}`) {
    showPage(pageId);
    if (pageId === "projectShare") {
      document.dispatchEvent(new Event("shared-invoices:open"));
    }
    return;
  }
  // Setting the hash creates a browser-history entry and lets direct links work.
  location.hash = pageId;
}

function syncPageFromHash() {
  let pageId = location.hash.slice(1);
  if (!pageId || pageId === "workspace") pageId = "all_invoice";
  if (
    pageId !== "all_invoice" &&
    !document.getElementById(pageId)?.classList.contains("page-view")
  ) {
    pageId = "all_invoice";
  }
  if (location.hash !== `#${pageId}`) {
    window.history.replaceState(null, "", `#${pageId}`);
  }

  showPage(pageId);
  if (pageId === "projectShare") {
    document.dispatchEvent(new Event("shared-invoices:open"));
  }
}
function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
function downloadText(name, text, type = "text/csv;charset=utf-8") {
  let a = document.createElement("a"),
    url = URL.createObjectURL(new Blob(["\ufeff" + text], { type }));
  a.href = url;
  a.download = String(name).replace(/[\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function archiveSelected() {
  let ids = [...selected].filter((id) =>
    invoices.some((x) => x.id === id && x.status !== "linked"),
  );
  if (!ids.length) {
    toast(
      "\u8bf7\u5148\u9009\u62e9\u672a\u5173\u8054\u62a5\u9500\u5355\u7684\u53d1\u7968",
    );
    return;
  }
  if (!folders.length) {
    toast("\u8bf7\u5148\u521b\u5efa\u6587\u4ef6\u5939");
    return;
  }
  let options = folders
    .map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`)
    .join("");
  openModal(
    `<h2>\u5f52\u6863\u5230\u6587\u4ef6\u5939</h2><p>\u6240\u9009 ${ids.length} \u5f20\u53d1\u7968\u4f1a\u79fb\u52a8\u5230\u76ee\u6807\u6587\u4ef6\u5939\u3002</p><label>\u76ee\u6807\u6587\u4ef6\u5939 <select id="archiveTarget"><option value="">\u9009\u62e9\u6587\u4ef6\u5939</option>${options}</select></label><div class="modal-actions"><button class="secondary" id="modalCancel">\u53d6\u6d88</button><button class="primary" id="archiveApply">\u786e\u8ba4\u5f52\u6863</button></div>`,
  );
  $("#modalCancel").onclick = closeModal;
  $("#archiveApply").onclick = () => {
    let target = $("#archiveTarget").value;
    if (!target) return;
    invoices.forEach((x) => {
      if (ids.includes(x.id)) x.folder = target;
    });
    activeFolder = target;
    persist();
    render();
    closeModal();
    toast(
      `\u5df2\u5c06 ${ids.length} \u5f20\u53d1\u7968\u5f52\u6863\u5230${folders.find((f) => f.id === target)?.name}`,
    );
  };
}
function renameDialog() {
  let ids = selected.size
    ? [...selected]
    : invoices.filter((x) => x.status !== "linked").map((x) => x.id);
  if (!ids.length) {
    toast("没有可重命名的发票");
    return;
  }
  openModal(
    `<h2>重命名下载发票原文件</h2><p>设置文件名字段与顺序，原记录名称也会同步更新。</p><label><input type="radio" name="renameMode" value="default" checked> 默认格式：开票日期-税后金额-销售方</label><label><input type="radio" name="renameMode" value="custom"> 自定义字段顺序</label><div class="export-fields">${[
      ["date", "开票日期"],
      ["amount", "税后金额"],
      ["seller", "销售方名称"],
      ["buyer", "购买方名称"],
      ["category", "分类"],
    ]
      .map(
        ([v, l]) =>
          `<label class="export-field"><input type="checkbox" value="${v}" ${["date", "amount", "seller"].includes(v) ? "checked" : ""}>${l}</label>`,
      )
      .join(
        "",
      )}</div><p id="renamePreview"></p><div class="modal-actions"><button class="secondary" id="modalCancel">取消</button><button class="primary" id="renameNow">应用并下载清单</button></div>`,
  );
  let update = () => {
    let fs = $$(".export-field input:checked").map((i) => i.value);
    $("#renamePreview").textContent =
      "预览：" +
      ids
        .slice(0, 2)
        .map((id) => {
          let x = invoices.find((v) => v.id === id);
          return (
            fs
              .map((f) =>
                f === "amount"
                  ? Number(x[f] || 0).toFixed(2)
                  : x[f] || "待补充",
              )
              .join("_") + (x.name.match(/\.[^.]+$/) || [".jpg"])[0]
          );
        })
        .join(";");
  };
  $$('input[name="renameMode"]').forEach((r) => (r.onchange = update));
  $$(".export-field input").forEach((c) => (c.onchange = update));
  update();
  $("#modalCancel").onclick = closeModal;
  $("#renameNow").onclick = () => {
    let fs = $$(".export-field input:checked").map((i) => i.value);
    if (!fs.length) {
      toast("请选择至少一个命名字段");
      return;
    }
    let rows = [["原文件名", "新文件名"]];
    ids.forEach((id) => {
      let x = invoices.find((v) => v.id === id);
      let base = fs
        .map((f) =>
          f === "amount" ? Number(x[f] || 0).toFixed(2) : x[f] || "待补充",
        )
        .join("_");
      let ext = (x.name.match(/\.[^.]+$/) || [".jpg"])[0];
      rows.push([x.name, base + ext]);
      x.name = base + ext;
    });
    persist();
    render();
    downloadText("发票重命名清单.csv", rows.map((r) => r.join(",")).join("\n"));
    closeModal();
    toast(`已更新 ${ids.length} 张发票的名称并下载清单`);
  };
}
let activeFolder = "";
function renderTrash() {
  $("#trashList").innerHTML = trash.length
    ? trash
        .map(
          (x) =>
            `<div class="trash-row"><span>${esc(x.name)}　¥${Number(x.amount).toFixed(2)}</span><span><button data-restore="${esc(x.id)}">恢复</button><button data-purge="${esc(x.id)}">永久删除</button></span></div>`,
        )
        .join("")
    : '<div class="placeholder-card">回收站为空</div>';
  $$("[data-restore]").forEach(
    (b) =>
      (b.onclick = () => {
        let i = trash.findIndex((x) => x.id === b.dataset.restore);
        invoices.push(trash.splice(i, 1)[0]);
        persist();
        renderTrash();
        render();
        toast("发票已恢复");
      }),
  );
  $$("[data-purge]").forEach(
    (b) =>
      (b.onclick = () => {
        trash = trash.filter((x) => x.id !== b.dataset.purge);
        persist();
        renderTrash();
        toast("已永久删除演示记录");
      }),
  );
}
function renderClaims() {
  if (!$("#reimburseOutput")) return;
  const pending = invoices.filter((x) => x.status !== "linked"),
    linked = invoices.filter((x) => x.status === "linked"),
    pendingAmount = pending.reduce((s, x) => s + Number(x.amount || 0), 0);
  $("#reimburseClaimTotal").textContent = String(claims.length).padStart(
    2,
    "0",
  );
  $("#reimbursePendingTotal").textContent = String(pending.length).padStart(
    2,
    "0",
  );
  $("#reimburseLinkedTotal").textContent = String(linked.length).padStart(
    2,
    "0",
  );
  $("#heroPendingCount").textContent = String(pending.length).padStart(2, "0");
  $("#reimburseAmount").textContent = "¥" + pendingAmount.toFixed(2);
  $("#reimburseRecordBadge").textContent = claims.length;
  $("#reimburseOutput").innerHTML = claims.length
    ? '<div class="claim-output-toolbar"><span>共 ' +
      claims.length +
      " 份本地报销单</span><span>已归档 " +
      linked.length +
      " 张发票</span></div>" +
      claims
        .map((c) => {
          const total = c.items.reduce((s, x) => s + Number(x.amount || 0), 0);
          return (
            '<article class="claim-card reimbursement-claim-card"><div class="claim-header"><div class="claim-mark">▤</div><div class="claim-title"><h3>' +
            esc(c.name) +
            "</h3><small>" +
            esc(c.created) +
            "　·　" +
            c.items.length +
            ' 张发票</small></div><span class="claim-state">已归档</span><button class="claim-export" data-claim-export="' +
            esc(c.id) +
            '">下载汇总表　↓</button></div><div class="claim-card-total"><div><small>报销单金额</small><b>¥' +
            total.toFixed(2) +
            "</b></div><div><small>关联发票</small><b>" +
            String(c.items.length).padStart(2, "0") +
            ' <i>张</i></b></div><button class="claim-expand" aria-expanded="false">查看发票明细　⌄</button></div><div class="claim-items">' +
            c.items
              .map(
                (x) =>
                  '<div class="claim-invoice-line"><i>▤</i><span><b>' +
                  esc(x.seller || x.name || "未命名发票") +
                  "</b><small>" +
                  esc(x.date || "待补日期") +
                  "　·　" +
                  esc(x.category || "未分类") +
                  '</small></span><span class="claim-goods">' +
                  esc(x.goods || "待补充内容") +
                  "</span><strong>¥" +
                  Number(x.amount || 0).toFixed(2) +
                  "</strong></div>",
              )
              .join("") +
            '</div><div class="claim-card-foot"><span>发票关联状态已更新</span><span>演示记录 · 仅保存在本浏览器</span></div></article>'
          );
        })
        .join("")
    : '<div class="claim-empty"><div class="claim-empty-art"><span>▤</span><i>✓</i></div><b>还没有报销单</b><small>先选择待报销发票，再建立报销归档记录。</small><button type="button" id="claimSelectEmpty">选择待报销发票　↗</button></div>';
  $$("[data-claim-export]").forEach(
    (b) =>
      (b.onclick = () => {
        let c = claims.find((x) => x.id === b.dataset.claimExport);
        downloadText(
          c.name + "-汇总.csv",
          [
            ["报销单名称", "日期", "金额", "销售方", "货物服务", "分类"],
            ...c.items.map((x) => [
              c.name,
              x.date,
              x.amount,
              x.seller,
              x.goods,
              x.category,
            ]),
          ]
            .map((row) => row.map(csvCell).join(","))
            .join("\r\n"),
        );
        toast("报销单汇总已下载");
      }),
  );
  $$(".claim-expand").forEach(
    (b) =>
      (b.onclick = () => {
        const card = b.closest(".reimbursement-claim-card"),
          open = card.classList.toggle("expanded");
        b.setAttribute("aria-expanded", String(open));
        b.innerHTML = open ? "收起发票明细　⌃" : "查看发票明细　⌄";
      }),
  );
  $("#claimSelectEmpty")?.addEventListener("click", () => {
    navigateToPage("all_invoice");
    setScope("unlinked");
  });
}
function renderHistory() {
  $("#historyList").innerHTML = importHistory.length
    ? importHistory
        .slice()
        .reverse()
        .map(
          (h) =>
            `<div class="history-row"><span>上传导入 · ${esc(h.date)}</span><b>${esc(h.count)} 个文件</b></div>`,
        )
        .join("")
    : "暂无导入记录";
}
$("#addMenu").onclick = () => $("#addDropdown").classList.toggle("open");
$("#emptyAdd").onclick = uploadModal;
$$("[data-action]").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.action === "upload") uploadModal();
      else toast("此原型只演示上传入口，不连接微信或手机");
    }),
);
$("#filterBtn").onclick = () => $("#filterPanel").classList.toggle("open");
$("#sortBtn").onclick = () => {
  sortAsc = !sortAsc;
  $("#sortHint").textContent = sortAsc
    ? "开票日期：旧到新"
    : "开票日期：新到旧";
  $("#sortBtn").setAttribute("aria-pressed", String(sortAsc));
  render();
};
$("#searchBtn").onclick = render;
$("#searchInput").oninput = render;
["dateFilter", "reimburseFilter", "minAmount", "maxAmount"].forEach(
  (id) => ($("#" + id).onchange = render),
);
$("#clearFilters").onclick = () => {
  $("#searchInput").value = "";
  $("#dateFilter").value = "all";
  $("#reimburseFilter").value = "all";
  $("#minAmount").value = "";
  $("#maxAmount").value = "";
  render();
};
$("#invoiceList").onclick = (e) => {
  let row = e.target.closest(".invoice-row");
  if (!row) return;
  let x = invoices.find((v) => v.id === row.dataset.id);
  if (e.target.type === "checkbox") {
    e.stopPropagation();
    e.target.checked ? selected.add(x.id) : selected.delete(x.id);
    return;
  }
  openModal(
    `<h2>发票详情</h2><div class="review-layout"><div class="preview"><div class="preview-placeholder">▤<br><small>${esc(x.name)}</small></div></div><div class="review-form"><p><b>金额</b>　¥${Number(x.amount).toFixed(2)}</p><p><b>开票日期</b>　${esc(x.date)}</p><p><b>销售方</b>　${esc(x.seller)}</p><p><b>购买方</b>　${esc(x.buyer)}</p><p><b>货物/服务</b>　${esc(x.goods)}</p><p><b>分类</b>　${esc(x.category)}</p><p><b>查验状态</b>　${esc(x.verification === "模拟查验" ? "模拟记录（非真实核验）" : "未查验")}</p><p><b>所在文件夹</b>　<span id="detailFolderName">${esc(x.folder ? folders.find((f) => f.id === x.folder)?.name || "未归档" : "未归档")}</span></p><div class="modal-actions"><button class="secondary" id="editInvoice">编辑信息</button><button class="secondary" id="deleteInvoice">移至回收站</button></div></div></div>`,
  );
  $("#editInvoice").onclick = () => editInvoice(x);
  $("#deleteInvoice").onclick = () => {
    invoices = invoices.filter((v) => v.id !== x.id);
    trash.push(x);
    persist();
    closeModal();
    render();
    toast("已移至回收站");
  };
};
function editInvoice(x) {
  openModal(
    `<h2>编辑发票信息</h2><form class="review-form" id="editForm"><label>开票日期<input name="date" type="date" required value="${esc(x.date)}"></label><label>金额<input name="amount" type="number" step="0.01" min="0.01" max="999999999.99" required value="${Number(x.amount || 0).toFixed(2)}"></label><label>销售方<input name="seller" value="${esc(x.seller)}"></label><label>购买方<input name="buyer" value="${esc(x.buyer)}"></label><label>货物/服务<input name="goods" value="${esc(x.goods)}"></label><label>分类<input name="category" value="${esc(x.category)}"></label></form><div class="modal-actions"><button class="secondary" id="modalCancel">取消</button><button class="primary" id="saveEdit">保存修改</button></div>`,
  );
  $("#modalCancel").onclick = closeModal;
  $("#saveEdit").onclick = () => {
    let f = new FormData($("#editForm")),
      amount = Number(f.get("amount")),
      seller = String(f.get("seller") || "").trim();
    if (
      !f.get("date") ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 999999999.99 ||
      !seller
    ) {
      toast("请检查开票日期、正数金额和销售方");
      return;
    }
    Object.assign(x, {
      date: f.get("date"),
      amount,
      seller,
      buyer: String(f.get("buyer") || "").trim(),
      goods: String(f.get("goods") || "").trim(),
      category: String(f.get("category") || "").trim(),
    });
    persist();
    render();
    closeModal();
    toast("发票信息已保存");
  };
}
$("#modalClose").onclick = closeModal;
$("#modalBackdrop").onclick = (e) => {
  if (e.target.id === "modalBackdrop") closeModal();
};
document.addEventListener("keydown", (e) => {
  if (!$("#modalBackdrop").classList.contains("open")) return;
  if (e.key === "Escape") {
    closeModal();
    return;
  }
  if (e.key === "Tab") {
    const items = [
      ...$("#modalBackdrop").querySelectorAll(
        'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[href],[tabindex]:not([tabindex=\"-1\"])',
      ),
    ].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0],
      last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
document.querySelectorAll("[data-back]").forEach(
  (button) => (button.onclick = () => navigateToPage("all_invoice")),
);
$("#newFolder").onclick = newFolder;
$("#projectShareNav").onclick = (event) => {
  event.preventDefault();
  navigateToPage("projectShare");
};
$("#connectMail").onclick = () =>
  confirm("演示原型不会读取邮箱内容。确定查看模拟授权状态？") &&
  toast("演示状态：未连接邮箱");
$("#verifyBtn").onclick = () => {
  $("#verifyResult").textContent =
    "模拟查验结果：待核实。此结果不代表税务机关真实查验。";
  $("#verifyResult").style.color = "#c77942";
};
$("#makeReimburse").onclick = () => {
  $("#reimburseOutput").innerHTML =
    `<div class="history-row">演示报销清单　${invoices.length} 张发票　合计 ¥${invoices.reduce((s, x) => s + Number(x.amount || 0), 0).toFixed(2)}</div>`;
  toast("已生成本地演示报销清单");
};
$("#accountMenu").onclick = () => toast("本地演示用户");
window.addEventListener("hashchange", syncPageFromHash);
syncPageFromHash();
$("#prevPage").onclick = () => {
  if (currentPage > 1) {
    currentPage--;
    render();
  }
};
$("#nextPage").onclick = () => {
  currentPage++;
  render();
};
$("#pageSize").onchange = () => {
  currentPage = 1;
  render();
};
$("#makeReimburse").onclick = () => {
  const items = invoices.filter(
    (x) => selected.has(x.id) && x.status !== "linked",
  );
  if (!items.length) {
    toast("请先在发票列表勾选未关联的发票");
    return;
  }
  const name =
    $("#reimburseName").value.trim() ||
    `报销单 ${new Date().toLocaleDateString("zh-CN")}`;
  if (name.length > 100) {
    toast("报销单名称不能超过 100 个字符");
    return;
  }
  const claim = {
    id: createId(),
    name,
    created: new Date().toLocaleString("zh-CN"),
    items: items.map((x) => ({ ...x })),
  };
  claims.push(claim);
  items.forEach((x) => {
    x.status = "linked";
    x.claimId = claim.id;
  });
  selected.clear();
  persist();
  render();
  toast(`已创建「${name}」，关联 ${items.length} 张发票`);
};
$("#verifyBtn").onclick = () => {
  const number = $("#verifyNumber").value.trim(),
    amount = $("#verifyAmount").value.trim();
  if (!number || !amount) {
    $("#verifyResult").textContent = "未完成模拟查验：请填写发票号码和金额。";
    $("#verifyResult").className = "verification-result pending";
    return;
  }
  const item = invoices.find((x) => x.number === number) || invoices[0];
  if (item) {
    item.verification = "模拟查验";
    item.verifyAt = new Date().toLocaleString("zh-CN");
    persist();
    render();
  }
  $("#verifyResult").textContent =
    "模拟结果：未连接税务平台，本结果不代表发票真伪。";
  $("#verifyResult").className = "verification-result pending";
};
$$("[data-action]").forEach((b) => {
  const key =
    b.dataset.action === "upload"
      ? "upload"
      : b.dataset.action === "wechat"
        ? "mail"
        : "camera";
  const t = b.textContent.trim().replace(/^[^\u4e00-\u9fa5]+/, "");
  b.innerHTML = `${svgIcon(key)}<span>${esc(t)}</span>`;
});
/* Impeccable layout pass: task hierarchy, explicit archive paths, and clear local states. */
let activeScope = "all";
const invoiceIcon = (name) => {
  const paths = {
    folder: '<path d="M3 6.5h7l2 2h9v10H3z"/><path d="M3 9h18"/>',
    all: '<path d="M4 5h16v14H4z"/><path d="M7 9h10M7 12h10M7 15h7"/>',
    claim: '<path d="M6 3.5h12v17l-6-3-6 3z"/><path d="M9 8h6M9 11h6"/>',
    pending: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    linked: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.5 2.5L16 9"/>',
    projectShare:
      '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="7" r="2.5"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0m1-7.5a4.5 4.5 0 0 1 7 3.5"/>',
    personalShare:
      '<circle cx="10" cy="8" r="3.5"/><path d="M3 20a7 7 0 0 1 14 0m1-11h4m-2-2 2 2-2 2"/>',
    tools: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 12h8M8 15h5"/>',
    verify:
      '<path d="M12 3 20 6v5c0 5-3.3 8-8 10-4.7-2-8-5-8-10V6z"/><path d="m8.5 11.5 2.3 2.3 4.7-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7"/>',
    history:
      '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8"/><path d="M4 4v4h4m4-1v5l3 2"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name] || paths.all}</svg>`;
};
const setScope = (scope, id = "") => {
  activeScope = scope;
  activeFolder = id;
  currentPage = 1;
  $$("[data-scope]").forEach((a) =>
    a.classList.toggle(
      "active",
      a.dataset.scope === scope &&
        (scope !== "folder" || a.dataset.folder === id),
    ),
  );
  render();
};
function updateSelectionActions() {
  const box = $("#selectionActions"),
    ids = [...selected].filter((id) =>
      invoices.some((x) => x.id === id && x.status !== "linked"),
    );
  if (!box) return;
  box.hidden = !ids.length;
  const shareIds = ids.filter((id) => {
    const invoice = invoices.find((item) => item.id === id);
    return invoice?.file_url && !invoice.is_shared;
  });
  box.innerHTML = ids.length
    ? `<span>${ids.length} 张待报销发票已选</span><button class=\"selection-primary\" id=\"selectionClaim\">创建报销单</button>${shareIds.length ? `<button class=\"selection-quiet\" id=\"selectionShare\">分享到共享（${shareIds.length}）</button>` : ""}<label class=\"move-folder-label\">归档到 <select id=\"moveFolderSelect\" aria-label=\"选择归档文件夹\"><option value=\"\">选择文件夹…</option>${folders.map((f) => `<option value=\"${esc(f.id)}\">${esc(f.name)}</option>`).join("")}</select></label>${folders.length ? "" : '<button class=\"selection-quiet\" id=\"selectionNewFolder\">新建文件夹</button>'}<button class=\"selection-quiet\" id=\"selectionClear\">取消选择</button>`
    : "";
  $("#selectionClaim")?.addEventListener("click", () => navigateToPage("reimburse"));
  $("#selectionShare")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    let sharedCount = 0;
    for (const id of shareIds) {
      try {
        await window.invoiceApi.share(id);
        const invoice = invoices.find((item) => item.id === id);
        if (invoice) invoice.is_shared = true;
        sharedCount += 1;
      } catch (error) {
        toast(error instanceof Error ? error.message : "发票共享失败");
      }
    }
    selected.clear();
    persist();
    render();
    if (sharedCount) {
      toast(`已将 ${sharedCount} 张发票分享到共享发票`);
      document.dispatchEvent(new Event("shared-invoices:uploaded"));
    }
  });
  $("#moveFolderSelect")?.addEventListener("change", (e) => {
    if (e.target.value) moveInvoices(ids, e.target.value);
  });
  $("#selectionNewFolder")?.addEventListener("click", newFolder);
  $("#selectionClear")?.addEventListener("click", () => {
    selected.clear();
    render();
  });
}
function moveInvoices(ids, folderId) {
  const f = folders.find((x) => x.id === folderId);
  if (!f) return;
  invoices.forEach((x) => {
    if (ids.includes(x.id) && x.status !== "linked") x.folder = folderId;
  });
  persist();
  selected.clear();
  toast(`\u5df2\u5f52\u6863\u5230\u300c${f.name}\u300d`);
  render();
}
function createClaimFromSelection() {
  const items = invoices.filter(
    (x) => selected.has(x.id) && x.status !== "linked",
  );
  if (!items.length) {
    toast("请先在发票列表勾选待报销发票");
    return;
  }
  const name =
    $("#reimburseName").value.trim() ||
    `报销单 ${new Date().toLocaleDateString("zh-CN")}`;
  if (name.length > 100) {
    toast("报销单名称不能超过 100 个字符");
    return;
  }
  const claim = {
    id: createId(),
    name,
    created: new Date().toLocaleString("zh-CN"),
    items: items.map((x) => ({ ...x })),
  };
  claims.push(claim);
  items.forEach((x) => {
    x.status = "linked";
    x.claimId = claim.id;
  });
  persist();
  selected.clear();
  $("#reimburseName").value = "";
  render();
  toast(`已创建「${name}」，关联 ${items.length} 张发票`);
}
function detailInvoice(x) {
  const folderId = x.folder || "";
  openModal(
    `<h2>\u53d1\u7968\u8be6\u60c5</h2><div class="detail-grid"><p><b>\u91d1\u989d</b><strong>\u00a5${Number(x.amount || 0).toFixed(2)}</strong></p><p><b>\u5f00\u7968\u65e5\u671f</b>${esc(x.date || "\u5f85\u8865\u5145")}</p><p><b>\u9500\u552e\u65b9</b>${esc(x.seller || "\u5f85\u8865\u5145")}</p><p><b>\u8d2d\u4e70\u65b9</b>${esc(x.buyer || "\u5f85\u8865\u5145")}</p><p><b>\u8d27\u7269 / \u670d\u52a1</b>${esc(x.goods || "\u5f85\u8865\u5145")}</p><p><b>\u5206\u7c7b</b>${esc(x.category || "\u5f85\u5206\u7c7b")}</p><p><b>\u6240\u5c5e\u6587\u4ef6\u5939</b><select id="detailFolder" ${x.status === "linked" ? "disabled" : ""}><option value="" ${folderId === "" ? "selected" : ""}>\u672a\u5f52\u6863</option>${folders.map((f) => `<option value="${esc(f.id)}" ${folderId === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></p><p><b>\u53d1\u7968\u72b6\u6001</b><span class="status-pill ${x.status === "linked" ? "status-done" : "status-pending"}">${x.status === "linked" ? "\u5df2\u5173\u8054\u62a5\u9500" : "\u5f85\u62a5\u9500"}</span>${x.claimId ? `<small>\u6240\u5c5e\u62a5\u9500\u5355\uff1a${esc(claims.find((c) => c.id === x.claimId)?.name || "\u62a5\u9500\u5355")}</small>` : ""}</p><p><b>\u67e5\u9a8c\u8bf4\u660e</b><span class="status-pill status-verify">\u4ec5\u6a21\u62df\uff0c\u4e0d\u4ee3\u8868\u771f\u5b9e\u67e5\u9a8c</span></p></div><div class="modal-actions">${!x.file_url && x.status !== "linked" ? '<button class="secondary" id="editInvoice">\u7f16\u8f91\u4fe1\u606f</button><button class="secondary" id="deleteInvoice">\u79fb\u81f3\u56de\u6536\u7ad9</button>' : ""}<button class="primary" id="detailDone">\u5b8c\u6210</button></div>`,
  );
  if (x.file_url) {
    const downloadLink = document.createElement("a");
    downloadLink.className = "secondary";
    downloadLink.href = x.file_url;
    downloadLink.textContent = "下载原始发票";
    $("#modalContent .modal-actions")?.prepend(downloadLink);
  }
  if (x.file_url && !x.is_shared) {
    const shareButton = document.createElement("button");
    shareButton.className = "selection-primary";
    shareButton.id = "detailShare";
    shareButton.textContent = "分享到共享";
    $("#modalContent .modal-actions")?.prepend(shareButton);
    shareButton.addEventListener("click", async () => {
      shareButton.disabled = true;
      try {
        await window.invoiceApi.share(x.id);
        x.is_shared = true;
        persist();
        closeModal();
        render();
        toast("已分享到共享发票");
        document.dispatchEvent(new Event("shared-invoices:uploaded"));
      } catch (error) {
        shareButton.disabled = false;
        toast(error instanceof Error ? error.message : "发票共享失败");
      }
    });
  }
  $("#detailFolder")?.addEventListener("change", (e) => {
    if (e.target.value) x.folder = e.target.value;
    else delete x.folder;
    persist();
    render();
    toast("\u6587\u4ef6\u5939\u5f52\u6863\u5df2\u66f4\u65b0");
  });
  $("#detailDone").onclick = closeModal;
  $("#editInvoice")?.addEventListener("click", () => editInvoice(x));
  $("#deleteInvoice")?.addEventListener("click", () => {
    if (x.status === "linked") {
      toast(
        "\u5df2\u5173\u8054\u62a5\u9500\u5355\u7684\u53d1\u7968\u4e0d\u80fd\u5220\u9664",
      );
      return;
    }
    invoices = invoices.filter((v) => v.id !== x.id);
    trash.push(x);
    persist();
    closeModal();
    render();
    toast("\u5df2\u79fb\u81f3\u56de\u6536\u7ad9");
  });
}
function render() {
  const q = $("#searchInput").value.trim().toLowerCase(),
    dateMode = $("#dateFilter").value,
    linkMode = $("#reimburseFilter").value,
    min = Number($("#minAmount").value) || 0,
    max = Number($("#maxAmount").value) || Infinity;
  let rows = invoices.filter((x) => {
    const inScope =
      activeScope === "all" ||
      (activeScope === "unlinked" && x.status !== "linked") ||
      (activeScope === "linked" && x.status === "linked") ||
      (activeScope === "folder" && x.folder === activeFolder);
    return (
      inScope &&
      `${x.seller} ${x.buyer} ${x.goods} ${x.category} ${x.name}`
        .toLowerCase()
        .includes(q) &&
      x.amount >= min &&
      x.amount <= max &&
      (linkMode === "all" ||
        (linkMode === "linked"
          ? x.status === "linked"
          : x.status !== "linked")) &&
      dateOK(x.date, dateMode)
    );
  });
  rows.sort((a, b) =>
    sortAsc
      ? (a.date || "").localeCompare(b.date || "")
      : (b.date || "").localeCompare(a.date || ""),
  );
  const scopeName =
    activeScope === "all"
      ? "全部发票"
      : activeScope === "unlinked"
        ? "待报销"
        : activeScope === "linked"
          ? "已关联"
          : activeScope === "folder"
            ? folders.find((f) => f.id === activeFolder)?.name || "自定义文件夹"
            : "全部发票";
  $("#listHeading").textContent = scopeName;
  $("#scopeFeedback").textContent =
    `当前视图：${scopeName} · ${rows.length} 张发票`;
  const pageSize = Number($("#pageSize").value || 10),
    pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * pageSize,
    visible = rows.slice(start, start + pageSize);
  $("#allCount").textContent = invoices.length;
  $("#unlinkedCount").textContent = invoices.filter(
    (x) => x.status !== "linked",
  ).length;
  $("#linkedCount").textContent = invoices.filter(
    (x) => x.status === "linked",
  ).length;
  $("#claimCount").textContent = claims.length;
  $("#summaryTotal").textContent = invoices.length;
  $("#summaryPending").textContent = invoices.filter(
    (x) => x.status !== "linked",
  ).length;
  $("#invoiceList").innerHTML = visible
    .map(
      (x) =>
        `<article class="invoice-row" data-id="${esc(x.id)}"><input type="checkbox" ${selected.has(x.id) ? "checked" : ""} ${x.status === "linked" ? 'disabled title="已关联报销单"' : ""} aria-label="选择发票：${esc(x.seller || x.name)}"><button type="button" class="invoice-row-details" aria-label="查看发票，${esc(x.seller || x.name)}，金额 ¥${Number(x.amount || 0).toFixed(2)}，${x.status === "linked" ? "已关联报销" : "待报销"}"><span class="money"><strong>¥${Number(x.amount || 0).toFixed(2)}</strong><small>${esc(x.date || "待补日期")}</small></span><span class="seller">${esc(x.seller || "待补充销方")}<small>${esc(x.buyer || "")}</small></span><span class="goods">${esc(x.goods || x.name)}</span><span class="category">${esc(x.category || "待分类")}</span><span class="invoice-row-status"><span class="status-pill ${x.status === "linked" ? "status-done" : "status-pending"}">${x.status === "linked" ? "已关联报销" : "待报销"}</span>${x.is_shared ? '<small class="shared-tag">已共享</small>' : ""}</span></button></article>`,
    )
    .join("");
  $("#pageSummary").textContent = rows.length
    ? `显示 ${start + 1}–${Math.min(start + pageSize, rows.length)} 条，共 ${rows.length} 条`
    : "共 0 条";
  $("#pageNumber").textContent = `${currentPage} / ${pageCount}`;
  $("#prevPage").disabled = currentPage <= 1;
  $("#nextPage").disabled = currentPage >= pageCount;
  $("#pagination").hidden = !rows.length;
  $("#emptyState").hidden = !!rows.length;
  $("#emptyState h3").textContent =
    q ||
    dateMode !== "all" ||
    linkMode !== "all" ||
    min ||
    max ||
    activeScope === "folder"
      ? "没有符合条件的发票"
      : "暂未添加发票";
  $("#emptyState p").textContent =
    q ||
    dateMode !== "all" ||
    linkMode !== "all" ||
    min ||
    max ||
    activeScope === "folder"
      ? "调整搜索或筛选条件后再试。"
      : "点击按钮将发票添加到发票库";
  $("#importNotice").hidden = !importHistory.length;
  $("#importNotice").innerHTML = importHistory.length
    ? `最近导入 ${importHistory.at(-1).count} 个文件　<b>✓ 已添加到本地演示发票库</b>`
    : "";
  renderTrash();
  renderHistory();
  renderFolders();
  renderClaims();
  updateSelectionActions();
}
const folderIcons = {
  folder: '<path d="M3 6h7l2.5 3H21v10H3z"/><path d="M3 9h18"/>',
  receipt:
    '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bag: '<rect x="4" y="8" width="16" height="13" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  stamp:
    '<path d="M10 4a2 2 0 1 1 4 0v5l2 3H8l2-3z"/><path d="M5 14h14v6H5zM3 22h18"/>',
  printer:
    '<path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3"/><path d="M7 14h10v7H7zM18 11h.01"/>',
  wrench:
    '<path d="M14 6a6 6 0 0 0-7.5 7.5L3 17a2.1 2.1 0 0 0 3 3l3.5-3.5A6 6 0 0 0 17 9l-4 4-3-3z"/>',
  plane:
    '<path d="m3 14 8-2V4a2 2 0 0 1 4 0v8l6 2v2l-6-1v4l2 2v1l-4-1-4 1v-1l2-2v-4l-8 1z"/>',
  coffee:
    '<path d="M4 9h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h2a2 2 0 0 1 0 5h-2M7 3v3m4-3v3m4-3v3"/>',
  phone:
    '<path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3a2 2 0 0 1-2 2C10 19 5 14 4 5a2 2 0 0 1 3-2z"/>',
  bed: '<path d="M3 20V5m0 11h18v4M3 12h5a3 3 0 0 1 3 3v1m0-4h6a4 4 0 0 1 4 4M7 12V8h4a3 3 0 0 1 3 3v1"/>',
  monitor:
    '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M8 21h8m-4-4v4"/>',
  gift: '<path d="M3 10h18v11H3zM2 7h20v3H2zM12 7v14"/><path d="M12 7H7a2 2 0 1 1 2-2c0 1 1 2 3 2zm0 0h5a2 2 0 1 0-2-2c0 1-1 2-3 2z"/>',
  bedside:
    '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/>',
  book: '<path d="M4 5a3 3 0 0 1 3-3h13v18H7a3 3 0 0 0-3 3z"/><path d="M4 5v18M8 6h8M8 10h8"/>',
  car: '<path d="m4 12 2-5h12l2 5 2 2v5h-2v-2H4v2H2v-5z"/><circle cx="6" cy="15" r="1"/><circle cx="18" cy="15" r="1"/><path d="M7 7l1-3h8l1 3"/>',
  heart:
    '<path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8z"/>',
};
const folderIcon = (name) =>
  '<svg class="folder-glyph folder-glyph-' +
  (folderIcons[name] ? name : "folder") +
  '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  (folderIcons[name] || folderIcons.folder) +
  "</svg>";
const folderIconOptions = [
  "folder",
  "receipt",
  "bag",
  "stamp",
  "printer",
  "wrench",
  "plane",
  "coffee",
  "phone",
  "bed",
  "monitor",
  "gift",
];
const folderIconLabels = {
  folder: "文件夹",
  receipt: "票据",
  bag: "手提包",
  stamp: "印章",
  printer: "打印机",
  wrench: "工具",
  plane: "差旅",
  coffee: "餐饮",
  phone: "通讯",
  bed: "住宿",
  monitor: "设备",
  gift: "礼品",
};
function openFolderDialog(folder = null) {
  let selectedIcon =
    folder?.icon && folderIcons[folder.icon] ? folder.icon : "folder";
  const title = folder ? "编辑文件夹" : "添加发票夹";
  const iconButtons = folderIconOptions
    .map(
      (name) =>
        '<button type="button" class="folder-icon-option ' +
        (selectedIcon === name ? "selected" : "") +
        '" data-folder-icon-choice="' +
        name +
        '" aria-label="' +
        name +
        '" aria-pressed="' +
        (selectedIcon === name) +
        '">' +
        folderIcon(name) +
        "</button>",
    )
    .join("");
  openModal(
    '<form class="folder-dialog" id="folderForm"><h2>' +
      title +
      '</h2><label class="folder-name-label" for="folderName">文件夹名称</label><input id="folderName" name="folderName" maxlength="60" required autocomplete="off" placeholder="请输入发票夹名称" value="' +
      esc(folder?.name || "") +
      '"><div class="folder-icon-label">文件夹图标</div><div class="folder-icon-grid" id="folderIconGrid" role="group" aria-label="选择文件夹图标">' +
      iconButtons +
      '</div><div class="modal-actions"><button type="button" class="secondary" id="folderCancel">取消</button><button type="submit" class="primary" id="folderConfirm" disabled>确认</button></div></form>',
  );
  $("#modalBackdrop").classList.add("folder-modal");
  $("#modalBackdrop").classList.remove("folder-compact");
  const nameInput = $("#folderName"),
    confirmButton = $("#folderConfirm"),
    form = $("#folderForm");
  const updateConfirm = () => {
    confirmButton.disabled = !nameInput.value.trim();
  };
  updateConfirm();
  nameInput.oninput = updateConfirm;
  requestAnimationFrame(() => nameInput.focus());
  $("#folderIconGrid").onclick = (e) => {
    const button = e.target.closest("[data-folder-icon-choice]");
    if (!button) return;
    selectedIcon = button.dataset.folderIconChoice;
    $$("[data-folder-icon-choice]").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
  };
  $("#folderCancel").onclick = closeModal;
  form.onsubmit = (e) => {
    e.preventDefault();
    const clean = nameInput.value.trim();
    if (!clean) {
      nameInput.focus();
      return;
    }
    if (
      folders.some(
        (item) =>
          item.id !== folder?.id &&
          item.name.toLocaleLowerCase() === clean.toLocaleLowerCase(),
      )
    ) {
      toast("已有同名文件夹，请换一个名称");
      nameInput.focus();
      return;
    }
    if (folder) {
      folder.name = clean;
      folder.icon = selectedIcon;
    } else {
      folders.push({ id: createId(), name: clean, icon: selectedIcon });
    }
    persist();
    closeModal();
    render();
    toast(folder ? "文件夹已更新" : "文件夹已创建");
  };
}
function removeFolder(folder) {
  if (
    !confirm(
      "\u5220\u9664\u6b64\u6587\u4ef6\u5939\uff1f\u5176\u4e2d\u53d1\u7968\u5c06\u4fdd\u7559\u5728\u5168\u90e8\u53d1\u7968\u4e2d\u3002",
    )
  )
    return;
  invoices.forEach((x) => {
    if (x.folder === folder.id) delete x.folder;
  });
  folders = folders.filter((x) => x.id !== folder.id);
  if (activeScope === "folder" && activeFolder === folder.id) {
    activeScope = "all";
    activeFolder = "";
  }
  persist();
  closeModal();
  render();
  toast(
    "\u6587\u4ef6\u5939\u5df2\u5220\u9664\uff0c\u53d1\u7968\u5df2\u4fdd\u7559\u5728\u5168\u90e8\u53d1\u7968\u4e2d",
  );
}
function renderFolders() {
  const host = $("#customFolders");
  if (!host) return;
  host.innerHTML = folders
    .map(
      (f) =>
        '<div class="folder-row"><a class="nav-item ' +
        (activeScope === "folder" && activeFolder === f.id ? "active" : "") +
        '" href="#all_invoice" data-folder="' +
        esc(f.id) +
        '" data-scope="folder"><i class="nav-icon" data-custom-icon="' +
        (folderIcons[f.icon] ? f.icon : "folder") +
        '" aria-hidden="true">' +
        folderIcon(f.icon) +
        "</i>" +
        esc(f.name) +
        '<span class="count">' +
        invoices.filter((x) => x.folder === f.id).length +
        '</span></a><button class="folder-menu" data-folder-menu="' +
        esc(f.id) +
        '" aria-label="' +
        esc(f.name) +
        '文件夹操作">•••</button></div>',
    )
    .join("");
  host.querySelectorAll("[data-folder]").forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        setScope("folder", a.dataset.folder);
      }),
  );
  host.querySelectorAll("[data-folder-menu]").forEach(
    (b) =>
      (b.onclick = () => {
        const folder = folders.find((x) => x.id === b.dataset.folderMenu);
        if (!folder) return;
        openModal(
          '<div class="folder-settings"><h2>' +
            esc(folder.name) +
            '</h2><p>管理这个文件夹及其中的发票。</p><div class="folder-settings-actions"><button type="button" class="secondary" id="renameFolder">重命名或更换图标</button><button type="button" class="secondary folder-delete" id="deleteFolder">删除文件夹</button></div></div>',
        );
        $("#modalBackdrop").classList.add("folder-modal", "folder-compact");
        $("#renameFolder").onclick = () => openFolderDialog(folder);
        $("#deleteFolder").onclick = () => removeFolder(folder);
      }),
  );
}
function newFolder() {
  openFolderDialog();
}
$("#headingAdd").onclick = uploadModal;
$("#filterBtn").onclick = () => {
  const open = $("#filterPanel").classList.toggle("open");
  $("#filterBtn").setAttribute("aria-expanded", String(open));
};
$("#invoiceList").onclick = (e) => {
  const row = e.target.closest(".invoice-row");
  if (!row) return;
  const x = invoices.find((v) => v.id === row.dataset.id);
  if (e.target.type === "checkbox") {
    e.stopPropagation();
    e.target.checked ? selected.add(x.id) : selected.delete(x.id);
    updateSelectionActions();
    return;
  }
  if (e.target.closest(".invoice-row-details")) detailInvoice(x);
};
$("#makeReimburse").onclick = createClaimFromSelection;
$("#verifyBtn").onclick = () => {
  const number = $("#verifyNumber").value.trim(),
    date = $("#verifyDate").value.trim(),
    result = $("#verifyResult");
  if (!number || !/^[0-9]{8}$/.test(date)) {
    result.textContent =
      "请填写发票号码和 8 位开票日期（YYYYMMDD）后查看模拟流程。";
    result.className = "verification-result-note is-warning";
    toast("请补充必填信息");
    return;
  }
  result.textContent = "本地模拟已提交：未连接税务平台，无法判断发票真伪。";
  result.className = "verification-result-note is-demo";
  toast("仅完成界面演示，没有执行真实查验");
};
$("#scanInvoice").onclick = () =>
  toast("本地演示未连接摄像头，扫码查验暂不可用");
$$("[data-scroll-to]").forEach(
  (button) =>
    (button.onclick = () =>
      $("#" + button.dataset.scrollTo)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })),
);
$("#verificationForm").onreset = () => {
  const result = $("#verifyResult");
  result.textContent = "填写发票号码和开票日期，可查看本地模拟交互结果。";
  result.className = "verification-result-note";
};
$("#newFolder").onclick = newFolder;
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("[data-scope]");
  if (!link) return;
  event.preventDefault();
  navigateToPage("all_invoice");
  setScope(link.dataset.scope, link.dataset.folder || "");
});
$("#sortBtn").setAttribute("aria-label", "切换开票日期排序");
$("#sortBtn").setAttribute("aria-pressed", String(sortAsc));
$("#searchBtn").setAttribute("aria-label", "搜索发票");
$$(".nav-icon").forEach((el) => {
  el.innerHTML = invoiceIcon(el.dataset.navIcon || "folder");
});
$$(".nav-item").forEach((a) =>
  a.setAttribute("aria-label", a.textContent.replace(/\s+/g, " ").trim()),
);

async function loadUserInvoices() {
  if (!window.invoiceApi) return;
  try {
    const result = await window.invoiceApi.list();
    const localById = new Map(invoices.map((invoice) => [String(invoice.id), invoice]));
    invoices = result.invoices.map((invoice) => {
      const localInvoice = localById.get(String(invoice.id));
      return {
        ...localInvoice,
        ...invoice,
        status: localInvoice?.status || invoice.status || "unlinked",
        color: localInvoice?.color || "#f4f1ec",
      };
    });
    persist();
    render();
  } catch (error) {
    invoices = [];
    selected.clear();
    render();
    toast(error instanceof Error ? error.message : "个人发票列表加载失败");
  }
}

render();
loadUserInvoices();
