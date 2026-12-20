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
let invoices = [], trash = [], folders = [], claims = [], selected = new Set();
let uploadFiles = [], currentReview = null, activeFolder = "", activeScope = "all";
let importHistory = readArray("wangye-history", []);
function persist() {
  try {
    localStorage.setItem("wangye-history", JSON.stringify(importHistory));
  } catch {
    toast("本次导入历史未能保存在浏览器中");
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
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  let f = files[i],
    url =
      f.type.startsWith("image/") && URL.createObjectURL
        ? URL.createObjectURL(f)
        : "";
  currentReview = { file: f, url };
  const review = currentReview;
  const start = $("#startReview");
  if (start) {
    start.disabled = true;
    start.textContent = "正在识别…";
  }
  let recognition = null;
  let recognitionError = "";
  try {
    if (!window.invoiceApi) throw new Error("OCR 接口尚未初始化，请刷新页面重试");
    recognition = await window.invoiceApi.recognize(f);
  } catch (error) {
    recognitionError = error instanceof Error ? error.message : "OCR 识别失败";
  }
  const recognizedFields = recognition?.fields || {};
  const { categories: available } = await window.invoiceApi.categories().catch(() => ({ categories: [] }));
  if (currentReview !== review) return;
  const searchable = [recognizedFields.seller, recognizedFields.goods, recognizedFields.title]
    .filter(Boolean).join(" ").toLowerCase();
  const matched = available.find(({ rule }) => rule.toLowerCase().split(/[,，、\n]/)
    .some(keyword => keyword.trim() && searchable.includes(keyword.trim())));
  const selectedCategory = matched?.name || recognizedFields.category || "其他";
  const categories = [...new Set([...available.map(({ name }) => name), "其他", selectedCategory])];
  const categoryOptions = categories
    .map(
      (category) =>
        `<option ${category === selectedCategory ? "selected" : ""}>${esc(category)}</option>`,
    )
    .join("");
  const metadata = [
    ["invoice_number", "发票号码", 32], ["title", "发票标题", 120],
    ["seller_tax_id", "销售方纳税人识别号", 32], ["issuer", "开票人", 60],
    ["pre_tax_amount", "税前金额", 16], ["tax_amount", "税额合计", 16],
  ].map(([key, label, limit]) =>
    `<label>${label}<input name="${key}" maxlength="${limit}" value="${esc(recognizedFields[key] || "")}"></label>`
  ).join("");
  const kinds = ["", "专票", "普票"].map((kind) =>
    `<option value="${kind}" ${kind === recognizedFields.invoice_type ? "selected" : ""}>${kind || "未识别"}</option>`
  ).join("");
  const rawText = recognition?.raw_text
    ? esc(recognition.raw_text)
    : esc(recognitionError || "没有识别到文字；可以手动填写发票信息。");
  openModal(
    `<h2>核对发票信息 <small style="color:#9aa1a4;font-size:13px">${i + 1}/${files.length}</small></h2><div class="steps"><span class="step">1 上传文件</span><span class="step current">2 OCR 识别与校对</span><span class="step">3 保存到发票夹</span></div>${recognition ? `<p class="upload-hint">OCR 已识别 ${recognition.line_count} 行文字，平均置信度 ${(recognition.average_confidence * 100).toFixed(0)}%。请核对后保存。</p>` : `<p class="field-error" role="status">${esc(recognitionError)}。你仍可手动填写字段。</p>`}<div class="review-layout"><div class="preview">${url ? `<img src="${url}" alt="发票预览">` : '<div class="preview-placeholder">▧<br><small>图片预览暂不可用</small></div>'}</div><form class="review-form" id="reviewForm"><label>开票日期<input name="date" type="date" value="${esc(recognizedFields.invoice_date || "")}" required></label><label>发票金额（元）<input name="amount" type="number" step="0.01" value="${esc(recognizedFields.amount || "")}" min="0.01" max="999999999.99" required></label><label>销售方<input name="seller" value="${esc(recognizedFields.seller || "")}" maxlength="120" required></label><label>购买方<input name="buyer" value="${esc(recognizedFields.buyer || "")}" maxlength="120"></label><label>货物/服务<input name="goods" value="${esc(recognizedFields.goods || "")}" maxlength="160"></label><label>分类<select name="category">${categoryOptions}</select></label><label>发票类型<select name="invoice_type">${kinds}</select></label><details><summary>更多票面信息</summary>${metadata}</details></form></div><details style="margin-top:14px;color:#929ba0"><summary>查看 OCR 原始识别文字</summary><pre style="white-space:pre-wrap;max-height:220px;overflow:auto">${rawText}</pre></details><div class="modal-actions"><button class="secondary" id="cancelReview">取消</button><button class="primary orange-btn" id="saveReview">确认保存到个人发票夹</button></div>`,
  );
  $("#reviewForm").onsubmit = (event) => event.preventDefault();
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
      $("#saveReview").disabled = true;
      const response = await window.invoiceApi.save(f, {
        ...Object.fromEntries(form.entries()),
        items: recognizedFields.items || [],
        invoice_date: String(form.get("date") || ""),
        amount: String(form.get("amount") || ""),
        seller,
        buyer: String(form.get("buyer") || "").trim(),
        goods: String(form.get("goods") || "").trim(),
        category: String(form.get("category") || "其他"),
      });
      savedInvoice = response.invoice;
    } catch (error) {
      if ($("#saveReview")) $("#saveReview").disabled = false;
      toast(error instanceof Error ? error.message : "发票保存失败，请稍后重试");
      return;
    }
    if (currentReview !== review) return loadUserInvoices();
    invoices.unshift(savedInvoice);
    render();
    if (i + 1 < files.length) {
      $("#saveReview").textContent = "正在识别下一张…";
      processFile(i + 1, files);
    }
    else {
      importHistory.push({
        date: new Date().toLocaleString("zh-CN"),
        count: files.length,
        files: files.map((v) => v.name),
      });
      persist();
      closeModal();
      await loadUserInvoices();
      toast("发票已保存到你的个人发票夹");
    }
  };
}
// 工作台页面与独立路径一一对应：/index 以及 /index/<page>。
const workspacePages = {
  all_invoice: "all_invoice",
  reimburse: "reimburse",
  projectshare: "projectShare",
  verify: "verify",
  mail: "mail",
  trash: "trash",
  imports: "imports",
  personal: "personal",
  home: "home",
};
function workspacePath(id = "all_invoice") {
  const pageId = !id || id === "workspace" ? "all_invoice" : id;
  return pageId === "all_invoice" ? "/index" : `/index/${pageId}`;
}
function pageFromPath(pathname = location.pathname) {
  const segment = (pathname.split("/")[2] || "").toLowerCase();
  return workspacePages[segment] || "all_invoice";
}
function showPage(id = "all_invoice") {
  let pageId = !id || id === "workspace" ? "all_invoice" : id;
  const pageView = pageId === "all_invoice" ? null : document.getElementById(pageId);
  if (pageId !== "all_invoice" && !pageView?.classList.contains("page-view")) {
    pageId = "all_invoice";
  }

  $(".workspace").style.display = pageId === "all_invoice" ? "block" : "none";
  $$(".sidebar .nav-item").forEach((link) => {
    const active = link.dataset.scope
      ? pageId === "all_invoice" && link.dataset.scope === activeScope &&
        (activeScope !== "folder" || link.dataset.folder === activeFolder)
      : link.getAttribute("href") === workspacePath(pageId);
    link.classList.toggle("active", active);
  });
  $$(".page-view").forEach((page) =>
    page.classList.toggle("visible", page.id === pageId),
  );
  return pageId;
}

function showPageById(id) {
  const pageId = showPage(id);
  if (pageId === "projectShare") {
    document.dispatchEvent(new Event("shared-invoices:open"));
  }
}

function navigateToPage(id = "all_invoice") {
  const pageId = !id || id === "workspace" ? "all_invoice" : id;
  const path = workspacePath(pageId);
  if (location.pathname === path) {
    showPageById(pageId);
    return;
  }
  if (typeof window.workspaceNavigate === "function") {
    window.workspaceNavigate(path);
    return;
  }
  // 未经 Vue Router 独立运行时，直接用 History API 更新地址。
  window.history.pushState({ page: pageId }, "", path);
  syncPageFromLocation();
}

function syncPageFromLocation() {
  showPageById(pageFromPath());
}

// Vue Router 路由变化（含前进/后退）后由 WorkspaceView 调用。
window.__workspaceRouteChanged = (page) => {
  showPageById(typeof page === "string" ? page : "all_invoice");
};
if (typeof window.workspaceNavigate !== "function") {
  window.addEventListener("popstate", syncPageFromLocation);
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
function renderTrash() {
  $("#trashList").innerHTML = trash.length
    ? trash.map((x) => `<div class="trash-row"><span>${esc(x.name)}　¥${Number(x.amount).toFixed(2)}</span><button data-restore="${esc(x.id)}">恢复</button></div>`).join("")
    : '<div class="placeholder-card">回收站为空</div>';
  $$("[data-restore]").forEach((button) => {
    button.onclick = async () => {
      button.disabled = true;
      try {
        await window.invoiceApi.restore(button.dataset.restore);
        await loadUserInvoices();
        toast("发票已恢复");
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    };
  });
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
      " 份报销单</span><span>已归档 " +
      linked.length +
      " 张发票</span></div>" +
      claims
        .map((c) => {
          const total = c.items.reduce((s, x) => s + Number(x.amount || 0), 0);
          return (
            '<article class="claim-card reimbursement-claim-card" data-claim-id="' +
            esc(c.id) +
            '" data-claim-amount="' +
            total.toFixed(2) +
            '" data-claim-count="' +
            c.items.length +
            '" data-claim-created="' +
            esc(c.created) +
            '"><div class="claim-header"><div class="claim-mark">▤</div><div class="claim-title"><h3>' +
            esc(c.name) +
            "</h3><small>" +
            esc(c.created) +
            ' 创建</small></div><div class="claim-card-total"><div><b>¥' +
            total.toFixed(2) +
            '</b><small>报销单金额</small></div></div><div class="claim-count"><b>' +
            String(c.items.length).padStart(2, "0") +
            ' <i>张</i></b><small><span class="claim-state">已归档</span></small></div><div class="claim-actions"><button type="button" class="claim-expand" aria-expanded="false">查看明细</button><button type="button" class="claim-export" data-claim-export="' +
            esc(c.id) +
            '">导出</button></div></div><div class="claim-items">' +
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
            "</div></article>"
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

$$("[data-action]").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.action === "upload") uploadModal();
      else toast("此原型只演示上传入口，不连接微信或手机");
    }),
);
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
$("#projectShareNav").onclick = (event) => {
  event.preventDefault();
  navigateToPage("projectShare");
};
$("#connectMail").onclick = () =>
  confirm("演示原型不会读取邮箱内容。确定查看模拟授权状态？") &&
  toast("演示状态：未连接邮箱");
syncPageFromLocation();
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
  selected.clear();
  $$("[data-scope]").forEach((a) =>
    a.classList.toggle(
      "active",
      a.dataset.scope === scope &&
        (scope !== "folder" || a.dataset.folder === id),
    ),
  );
  render();
};
async function createClaimFromSelection() {
  if (!selected.size) return toast("请先在发票列表勾选待报销发票");
  const name = $("#reimburseName").value.trim() || "报销单 " + new Date().toLocaleDateString("zh-CN");
  $("#makeReimburse").disabled = true;
  try {
    await window.invoiceApi.claim([...selected], name);
    selected.clear();
    $("#reimburseName").value = "";
    await loadUserInvoices();
    toast("已创建「" + name + "」");
  } catch (error) {
    toast(error.message);
  } finally {
    $("#makeReimburse").disabled = false;
  }
}

function render(error = "") {
  const linked = invoices.filter((x) => x.status === "linked");
  const groups = new Map();
  for (const item of linked) {
    if (!groups.has(item.claimId)) {
      groups.set(item.claimId, { id: item.claimId, name: item.claim_name, created: item.claimed_at, items: [] });
    }
    groups.get(item.claimId).items.push(item);
  }
  claims = [...groups.values()].sort((a, b) => b.created.localeCompare(a.created));
  $("#allCount").textContent = invoices.length;
  $("#unlinkedCount").textContent = invoices.length - linked.length;
  $("#linkedCount").textContent = linked.length;
  $("#claimCount").textContent = claims.length;
  window.invoiceLibrary.sync({
    invoices: [...invoices], folders, activeScope, activeFolder, error,
    upload: uploadModal, refresh: loadUserInvoices, toast,
    select: (ids) => { selected = new Set(ids); },
    claim: () => navigateToPage("reimburse"),
  });
  renderTrash();
  renderHistory();
  renderFolders();
  renderClaims();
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
  form.onsubmit = async (e) => {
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
    confirmButton.disabled = true;
    try {
      await window.invoiceApi.saveFolder(clean, selectedIcon, folder?.id);
      closeModal();
      await loadUserInvoices();
      toast(folder ? "文件夹已更新" : "文件夹已创建");
    } catch (error) {
      confirmButton.disabled = false;
      toast(error.message);
    }
  };
}
async function removeFolder(folder) {
  if (!confirm("删除此文件夹？其中的发票仍会保留在全部发票中。")) return;
  try {
    await window.invoiceApi.deleteFolder(folder.id);
    if (activeFolder === folder.id) {
      activeScope = "all";
      activeFolder = "";
      $('[data-scope="all"]').classList.add("active");
    }
    closeModal();
    await loadUserInvoices();
    toast("文件夹已删除");
  } catch (error) {
    toast(error.message);
  }
}
function renderFolders() {
  const host = $("#customFolders");
  if (!host) return;
  host.innerHTML = folders
    .map(
      (f) =>
        '<div class="folder-row"><a class="nav-item ' +
        (location.pathname === "/index" && activeScope === "folder" && activeFolder === f.id ? "active" : "") +
        '" href="/index" data-folder="' +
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
  const scopeLink = event.target.closest?.("[data-scope]");
  if (scopeLink) {
    event.preventDefault();
    navigateToPage("all_invoice");
    setScope(scopeLink.dataset.scope, scopeLink.dataset.folder || "");
    return;
  }
  // 工作台内部链接（/index、/index/<page>）交给前端路由，不整页刷新。
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const link = event.target.closest?.('a[href^="/index"]');
  if (!link || link.target === "_blank") return;
  event.preventDefault();
  navigateToPage(pageFromPath(link.getAttribute("href")));
});
$$(".nav-icon").forEach((el) => {
  el.innerHTML = invoiceIcon(el.dataset.navIcon || "folder");
});
$$(".nav-item").forEach((a) =>
  a.setAttribute("aria-label", a.textContent.replace(/\s+/g, " ").trim()),
);

let loadVersion = 0;
async function loadUserInvoices() {
  const version = ++loadVersion;
  try {
    const result = await window.invoiceApi.list({context: "1"});
    if (version !== loadVersion) return;
    invoices = result.invoices;
    folders = result.folders || [];
    trash = result.trash || [];
    render();
  } catch (error) {
    if (version === loadVersion) render(error.message || "无法加载个人发票");
  }
}

document.querySelector(".sidebar").addEventListener("click", (event) => {
  if (event.target.closest("a, [data-action]")) $(".sidebar").classList.remove("open");
  if (!event.target.closest("#addMenu")) $("#addDropdown").classList.remove("open");
});
loadUserInvoices();
