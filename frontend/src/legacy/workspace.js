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
let invoices = [], folders = [], claims = [], selected = new Set();
let uploadQueue = [], uploadPhase = "empty", uploadTab = "files", uploadDedupe = false, uploadRecognitionToken = 0, uploadErrors = [];
let currentReview = null, activeFolder = "", activeScope = "all", reviewSavedItems = [];
let importHistory = readArray("wangye-history", []);
function persist() {
  try {
    localStorage.setItem("wangye-history", JSON.stringify(importHistory));
    window.dispatchEvent(new Event("import-history:changed"));
  } catch {
    toast("本次导入历史未能保存在浏览器中");
  }
}
window.addEventListener("import-history:clear", () => {
  importHistory = [];
  persist();
});
window.addEventListener("invoices:changed", () => {
  void loadUserInvoices();
});
window.addEventListener("workspace:toast", (event) => {
  toast(event.detail || "");
});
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
let uploadTrigger = null;
function normalizeUploadError(error) {
  const message = error instanceof Error ? error.message : "OCR 识别失败";
  return message.startsWith("OCR 暂支持 JPG")
    ? "当前连接的 Flask 服务仍在运行旧版，请重启服务后重试"
    : message;
}
function resetUploadSelection() {
  uploadRecognitionToken++;
  uploadQueue = [];
  uploadPhase = "empty";
  uploadTab = "files";
  uploadErrors = [];
  const input = $("#fileInput");
  if (input) input.value = "";
  renderUploadModal();
}
function renderUploadModal() {
  const modal = $("#uploadModal");
  if (!modal) return;
  modal.dataset.phase = uploadPhase;
  const total = uploadQueue.length;
  const successCount = uploadQueue.filter((item) => item.status === "success").length;
  const failedCount = uploadQueue.filter((item) => item.status === "error").length;
  const finishedCount = successCount + failedCount;
  const countBadge = $("#uploadCountBadge");
  if (countBadge) countBadge.textContent = String(total);
  const failBadge = $("#uploadFailBadge");
  if (failBadge) failBadge.textContent = String(failedCount);
  $$("#uploadFilesView .upload-tab").forEach((tab) => {
    const active = tab.dataset.uploadTab === uploadTab;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const list = $("#fileList");
  if (list) {
    const visible = uploadTab === "failed"
      ? uploadQueue.filter((item) => item.status === "error")
      : uploadQueue;
    if (!visible.length) {
      list.innerHTML = uploadTab === "failed" ? '<p class="upload-tab-empty">暂无失败文件</p>' : "";
    } else {
      list.innerHTML = visible.map((item) => {
        const index = uploadQueue.indexOf(item) + 1;
        const statusText = item.status === "waiting"
          ? "等待识别"
          : item.status === "recognizing"
            ? "正在识别…"
            : item.status === "success"
              ? "识别成功"
              : "识别失败";
        const statusClass = item.status === "recognizing"
          ? "is-recognizing"
          : item.status === "success"
            ? "is-success"
            : item.status === "error"
              ? "is-error"
              : "is-waiting";
        const remove = uploadPhase === "files"
          ? `<button class="file-remove" type="button" data-remove-file="${item.id}" aria-label="移除 ${esc(item.file.name)}">×</button>`
          : "";
        const errorTitle = item.status === "error" && item.error ? ` title="${esc(item.error)}"` : "";
        return `<div class="file-item" data-file-id="${item.id}"><span class="file-order">${index}.</span><span class="file-name" title="${esc(item.file.name)}">${esc(item.file.name)}</span><span class="file-status ${statusClass}"${errorTitle}>${statusText}</span>${remove}</div>`;
      }).join("");
    }
  }
  const summary = $("#uploadDoneSummary");
  if (summary) summary.hidden = uploadPhase !== "done";
  if (uploadPhase === "done") {
    const doneTotal = $("#uploadDoneTotal");
    const doneProgress = $("#uploadDoneProgress");
    const doneSuccess = $("#uploadDoneSuccess");
    const doneFail = $("#uploadDoneFail");
    if (doneTotal) doneTotal.textContent = String(total);
    if (doneProgress) doneProgress.textContent = `${finishedCount}/${total}`;
    if (doneSuccess) doneSuccess.textContent = String(successCount);
    if (doneFail) doneFail.textContent = String(failedCount);
  }
  const countText = $("#uploadFileCountText");
  if (countText) {
    countText.classList.toggle("is-busy", uploadPhase === "recognizing");
    countText.innerHTML = uploadPhase === "recognizing"
      ? `正在识别 <b>${finishedCount}/${total}</b>`
      : `文件上传完成 <b>${total}</b>`;
  }
  const addMore = $("#uploadAddMore");
  if (addMore) addMore.disabled = uploadPhase !== "files";
  const dedupe = $("#uploadDedupe");
  if (dedupe) dedupe.checked = uploadDedupe;
  const uploadError = $("#uploadError");
  if (uploadError) {
    uploadError.hidden = !uploadErrors.length;
    uploadError.textContent = uploadErrors.join("；");
  }
  const cancel = $("#cancelUpload");
  const start = $("#startReview");
  if (start) {
    if (uploadPhase === "empty") {
      start.disabled = true;
      start.textContent = "智能识别";
    } else if (uploadPhase === "files") {
      start.disabled = false;
      start.textContent = "智能识别";
    } else if (uploadPhase === "recognizing") {
      start.disabled = true;
      start.textContent = "正在识别…";
    } else {
      const allFailed = successCount === 0 && failedCount > 0;
      start.disabled = successCount === 0 && failedCount === 0;
      start.textContent = allFailed ? "重试识别" : "完成";
    }
  }
  if (cancel) cancel.hidden = uploadPhase === "done" && successCount > 0;
}
function openUploadModal() {
  uploadTrigger = document.activeElement;
  resetUploadSelection();
  $("#uploadModalBackdrop")?.classList.add("open");
  requestAnimationFrame(() => $("#dropzone")?.focus());
}
function closeUploadModal(restoreFocus = true, preserveReview = false) {
  const backdrop = $("#uploadModalBackdrop");
  if (!backdrop?.classList.contains("open")) {
    resetUploadSelection();
    return;
  }
  backdrop.classList.remove("open");
  if (!preserveReview) {
    if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
    currentReview = null;
  }
  resetUploadSelection();
  if (restoreFocus) uploadTrigger?.focus?.();
}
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
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  currentReview = null;
  resetUploadSelection();
  lastModalFocus?.focus?.();
}
function setFiles(files, append = false) {
  const maxBytes = 10 * 1024 * 1024,
    allowed = /\.(pdf|ofd|xml|png|jpe?g|tiff?|webp|bmp)$/i;
  const accepted = [],
    errors = [],
    duplicates = [];
  if (!append) {
    uploadQueue = [];
    uploadTab = "files";
  }
  const seen = new Set(uploadQueue.map((item) => item.file.name));
  files.forEach((f) => {
    if (f.size > maxBytes) errors.push(`${f.name} 超过 10 MB`);
    else if (!f.size) errors.push(`${f.name} 内容为空`);
    else if (!allowed.test(f.name)) errors.push(`${f.name} 格式不支持`);
    else if (uploadDedupe && (seen.has(f.name) || invoices.some((invoice) => invoice.name === f.name))) {
      duplicates.push(f.name);
    } else {
      if (uploadDedupe) seen.add(f.name);
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        status: "waiting",
        recognition: null,
        error: "",
      });
    }
  });
  uploadQueue = append ? [...uploadQueue, ...accepted] : accepted;
  uploadErrors = errors;
  uploadPhase = uploadQueue.length ? "files" : "empty";
  uploadTab = "files";
  renderUploadModal();
  if (duplicates.length) toast(`已自动去重 ${duplicates.length} 个重复文件`);
  else if (errors.length) toast(errors[0]);
}
async function startRecognition() {
  if (uploadPhase === "recognizing") return;
  if (!uploadQueue.length) {
    toast("请先选择发票文件");
    return;
  }
  uploadPhase = "recognizing";
  uploadErrors = [];
  renderUploadModal();
  const token = ++uploadRecognitionToken;
  for (const item of uploadQueue) {
    if (item.status === "success" && item.recognition) continue;
    item.status = "recognizing";
    item.error = "";
    renderUploadModal();
    try {
      if (!window.invoiceApi) throw new Error("OCR 接口尚未初始化，请刷新页面重试");
      const recognition = await window.invoiceApi.recognize(item.file);
      if (token !== uploadRecognitionToken) return;
      item.recognition = recognition;
      item.status = "success";
    } catch (error) {
      if (token !== uploadRecognitionToken) return;
      item.error = normalizeUploadError(error);
      item.status = "error";
    }
    renderUploadModal();
  }
  if (token !== uploadRecognitionToken) return;
  uploadPhase = "done";
  uploadTab = "files";
  renderUploadModal();
  if (uploadQueue.some((item) => item.status === "success")) {
    requestAnimationFrame(() => $("#startReview")?.focus());
  }
}
function finishUploadAndReview() {
  const ready = uploadQueue
    .filter((item) => item.status === "success" && item.recognition)
    .map((item) => ({ file: item.file, recognition: item.recognition }));
  if (!ready.length) {
    toast("没有识别成功的文件，请重试");
    return;
  }
  closeUploadModal(true, true);
  reviewSavedItems = [];
  openReviewItem(0, ready);
}
async function openReviewItem(i, items) {
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  const { file: f, recognition: cachedRecognition } = items[i];
  const isPdf = /\.pdf$/i.test(f.name);
  const url = URL.createObjectURL(isPdf ? new Blob([f], { type: "application/pdf" }) : f);
  currentReview = { file: f, url };
  const review = currentReview;
  let recognition = cachedRecognition || null;
  let recognitionError = "";
  let outdatedServer = false;
  if (!recognition) {
    try {
      if (!window.invoiceApi) throw new Error("OCR 接口尚未初始化，请刷新页面重试");
      recognition = await window.invoiceApi.recognize(f);
    } catch (error) {
      recognitionError = error instanceof Error ? error.message : "OCR 识别失败";
      outdatedServer = recognitionError.startsWith("OCR 暂支持 JPG");
      if (outdatedServer) recognitionError = "当前连接的 Flask 服务仍在运行旧版，请重启服务后重试";
    }
    if (currentReview !== review) return;
  }
  const recognizedFields = recognition?.fields || {};
  const { categories: available } = await window.invoiceApi?.categories()
    .catch(() => ({ categories: [] })) ?? { categories: [] };
  if (currentReview !== review) return;
  const download = `<a class="review-download" href="${url}" download="${esc(f.name)}">下载原件</a>`;
  const pdfHeader = isPdf ? await f.slice(0, 5).text().catch(() => "") : "";
  if (currentReview !== review) return;
  let preview;
  if (pdfHeader === "%PDF-") {
    preview = `<div class="review-document">
      <iframe class="review-pdf" src="${url}" title="PDF 发票原件"></iframe>
      ${download}
    </div>`;
  } else if (/\.(jpe?g|png|webp|bmp)$/i.test(f.name)) {
    preview = `<img src="${url}" alt="发票预览">`;
  } else {
    preview = `<div class="review-document">
      <p class="review-file-name">${esc(f.name)}</p>
      ${download}
    </div>`;
  }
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
  const recognitionSummary = recognition?.average_confidence == null
    ? "已从文件提取发票信息"
    : `OCR 已识别 ${recognition.line_count} 行文字，平均置信度 ${(recognition.average_confidence * 100).toFixed(0)}%`;
  const recognitionNotice = recognition
    ? `<p class="upload-hint">${recognitionSummary}。请核对后保存。</p>`
    : `<p class="field-error" role="status">${esc(recognitionError)}。${outdatedServer ? "" : "你仍可手动填写字段。"}</p>`;
  const action = outdatedServer
    ? '<button class="primary" id="retryRecognition" type="button">重新识别</button>'
    : '<button class="primary orange-btn" id="saveReview" type="button">确认保存到个人发票夹</button>';
  openModal(
    `<h2>核对发票信息 <small style="color:#9aa1a4;font-size:13px">${i + 1}/${items.length}</small></h2><div class="steps"><span class="step">1 上传文件</span><span class="step current">2 OCR 识别与校对</span><span class="step">3 保存到发票夹</span></div>${recognitionNotice}<div class="review-layout"><div class="preview">${preview}</div><form class="review-form" id="reviewForm"><label>开票日期<input name="date" type="date" value="${esc(recognizedFields.invoice_date || "")}" required></label><label>发票金额（元）<input name="amount" type="number" step="0.01" value="${esc(recognizedFields.amount || "")}" min="0.01" max="999999999.99" required></label><label>销售方<input name="seller" value="${esc(recognizedFields.seller || "")}" maxlength="120" required></label><label>购买方<input name="buyer" value="${esc(recognizedFields.buyer || "")}" maxlength="120"></label><label>货物/服务<input name="goods" value="${esc(recognizedFields.goods || "")}" maxlength="160"></label><label>分类<select name="category">${categoryOptions}</select></label><label>发票类型<select name="invoice_type">${kinds}</select></label><details><summary>更多票面信息</summary>${metadata}</details></form></div><details style="margin-top:14px;color:#929ba0"><summary>查看提取的原始文字</summary><pre style="white-space:pre-wrap;max-height:220px;overflow:auto">${rawText}</pre></details><div class="modal-actions"><button class="secondary" id="cancelReview">取消</button>${action}</div>`,
  );
  $("#reviewForm").onsubmit = (event) => event.preventDefault();
  $("#cancelReview").onclick = closeModal;
  if (outdatedServer) {
    $("#retryRecognition").onclick = (event) => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = "正在识别…";
      openReviewItem(i, items);
    };
    return;
  }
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
    const savedDate = String(form.get("date") || "");
    const savedBuyer = String(form.get("buyer") || "").trim();
    const savedGoods = String(form.get("goods") || "").trim();
    reviewSavedItems.push({
      id: savedInvoice?.id || "",
      name: f.name,
      seller: savedInvoice?.seller || seller,
      amount: Number(savedInvoice?.amount ?? amount),
      invoice_date: savedInvoice?.invoice_date || savedDate,
      buyer: savedInvoice?.buyer || savedBuyer,
      goods: savedInvoice?.goods || savedGoods,
      status: "success",
    });
    if (i + 1 < items.length) {
      if ($("#saveReview")) $("#saveReview").textContent = "正在打开下一张…";
      openReviewItem(i + 1, items);
    }
    else {
      importHistory.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date: new Date().toLocaleString("zh-CN"),
        createdAt: new Date().toISOString(),
        count: items.length,
        files: items.map((item) => item.file.name),
        items: reviewSavedItems.slice(),
      });
      reviewSavedItems = [];
      persist();
      closeModal();
      await loadUserInvoices();
      toast("发票已保存到你的个人发票夹");
    }
  };
}
// 工作台页面与独立路径一一对应：/index/all、/index/reimburse、/index/unlinked 等。
const workspacePages = {
  all: "all_invoice",
  all_invoice: "all_invoice",
  reimburse: "reimburse",
  unlinked: "unlinked",
  linked: "linked",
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
  return pageId === "all_invoice" ? "/index/all" : `/index/${pageId}`;
}
function pageFromPath(pathname = location.pathname) {
  const segment = (pathname.split("/")[2] || "").toLowerCase();
  return workspacePages[segment] || "all_invoice";
}
function showPage(id = "all_invoice") {
  let pageId = !id || id === "workspace" ? "all_invoice" : id;
  let isScopePage = pageId === "unlinked" || pageId === "linked";
  let isWorkspace = pageId === "all_invoice" || isScopePage;
  const pageView = isWorkspace ? null : document.getElementById(pageId);
  if (!isWorkspace && !pageView?.classList.contains("page-view")) {
    pageId = "all_invoice";
    isScopePage = false;
    isWorkspace = true;
  }

  $(".workspace").style.display = isWorkspace ? "block" : "none";
  $$(".sidebar .nav-item").forEach((link) => {
    const scope = link.dataset.scope;
    let active = false;
    if (scope === "all") active = pageId === "all_invoice" && activeScope === "all";
    else if (scope === "unlinked" || scope === "linked") active = pageId === scope;
    else if (scope === "folder") {
      active = pageId === "all_invoice" && activeScope === "folder" && link.dataset.folder === activeFolder;
    } else active = link.getAttribute("href") === workspacePath(pageId);
    link.classList.toggle("active", active);
  });
  $$(".page-view").forEach((page) =>
    page.classList.toggle("visible", page.id === pageId),
  );
  return pageId;
}

function showPageById(id) {
  const pageId = showPage(id);
  if (pageId === "unlinked" || pageId === "linked") {
    if (activeScope !== pageId || activeFolder) setScope(pageId);
  } else if (pageId === "all_invoice" && activeScope !== "all" && activeScope !== "folder") {
    setScope("all");
  }
  if (pageId === "projectShare") {
    document.dispatchEvent(new Event("shared-invoices:open"));
  }
  if (pageId === "reimburse") {
    const modal = $("#claimCreateModal");
    if (modal && !modal.hidden) {
      requestAnimationFrame(() => $("#reimburseName")?.focus());
    }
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
const CLAIM_PAGE_SIZE = 10;
let claimPage = 1;
const CLAIM_ARROW_LEFT =
  '<svg viewBox="64 64 896 896" aria-hidden="true" focusable="false"><path d="M724 218.3V141c0-6.7-7.7-10.4-12.9-6.3L260.3 486.8a31.86 31.86 0 000 50.3l450.8 352.1c5.3 4.1 12.9.4 12.9-6.3v-77.3c0-4.9-2.3-9.6-6.1-12.6l-360-281 360-281.1c3.8-3 6.1-7.7 6.1-12.6z"></path></svg>';
const CLAIM_ARROW_RIGHT =
  '<svg viewBox="64 64 896 896" aria-hidden="true" focusable="false"><path d="M765.7 486.8L314.9 134.7A7.97 7.97 0 00302 141v77.3c0 4.9 2.3 9.6 6.1 12.6l360 281.1-360 281.1c-3.9 3-6.1 7.7-6.1 12.6V883c0 6.7 7.7 10.4 12.9 6.3l450.8-352.1a31.96 31.96 0 000-50.4z"></path></svg>';
function parseClaimDay(value) {
  const match = String(value || "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}
function formatClaimDate(value) {
  const day = parseClaimDay(value);
  return day ? `${day.year}年${day.month}月${day.day}日` : "日期待补";
}
function formatShortClaimDate(value) {
  const day = parseClaimDay(value);
  return day ? `${String(day.year).slice(2)}年${day.month}月${day.day}日` : "";
}
function formatClaimGroup(value) {
  const day = parseClaimDay(value);
  return day ? `${String(day.year).slice(2)}年${day.month}月归档` : "未归档";
}
function claimItemRange(claim) {
  const dates = claim.items
    .map((item) => String(item.date || "").trim())
    .filter((date) => parseClaimDay(date))
    .sort();
  if (!dates.length) {
    const fallback = formatShortClaimDate(claim.created) || "日期待补";
    return `${fallback}-${fallback}`;
  }
  return `${formatShortClaimDate(dates[0])}-${formatShortClaimDate(dates[dates.length - 1])}`;
}
function defaultClaimName() {
  const now = new Date();
  return `报销单 ${now.getMonth() + 1}月${now.getDate()}日`;
}
function renderClaimPagination(total) {
  const pagination = $("#claimPagination");
  if (!pagination) return;
  const pageCount = Math.max(1, Math.ceil(total / CLAIM_PAGE_SIZE));
  if (claimPage > pageCount) claimPage = pageCount;
  if (claimPage < 1) claimPage = 1;
  const prevDisabled = total === 0 || claimPage <= 1;
  const nextDisabled = total === 0 || claimPage >= pageCount;
  let pages = "";
  if (total === 0) {
    pages =
      '<li class="rb-page-item is-disabled" title="1"><button type="button" disabled aria-label="第 1 页">1</button></li>';
  } else {
    for (let page = 1; page <= pageCount; page += 1) {
      const active = page === claimPage;
      pages +=
        `<li class="rb-page-item${active ? " is-active" : ""}" title="${page}"><button type="button" data-claim-page="${page}" aria-label="第 ${page} 页"${active ? ' aria-current="page"' : ""}>${page}</button></li>`;
    }
  }
  pagination.innerHTML =
    `<li class="rb-page-item rb-page-prev${prevDisabled ? " is-disabled" : ""}" title="上一页"><button type="button" class="rb-page-link" data-claim-page="${claimPage - 1}" aria-label="上一页"${prevDisabled ? " disabled" : ""}>${CLAIM_ARROW_LEFT}</button></li>` +
    pages +
    `<li class="rb-page-item rb-page-next${nextDisabled ? " is-disabled" : ""}" title="下一页"><button type="button" class="rb-page-link" data-claim-page="${claimPage + 1}" aria-label="下一页"${nextDisabled ? " disabled" : ""}>${CLAIM_ARROW_RIGHT}</button></li>`;
  pagination.querySelectorAll("[data-claim-page]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = Number(button.dataset.claimPage);
      if (!Number.isFinite(target)) return;
      claimPage = Math.min(Math.max(1, target), pageCount);
      renderClaims();
      $("#reimburseOutput")?.scrollTo({ top: 0 });
    });
  });
}
function claimRowHtml(claim) {
  const total = claim.items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const count = claim.items.length;
  const categories = [
    ...new Set(
      claim.items
        .map((item) => String(item.category || "").trim())
        .filter(Boolean),
    ),
  ];
  const categoryText = categories.length ? categories.join("、") : "未分类";
  const range = claimItemRange(claim);
  const detailRows = claim.items
    .map(
      (item) =>
        '<div class="claim-invoice-line"><span class="claim-invoice-main"><b>' +
        esc(item.seller || item.name || "未命名发票") +
        "</b><small>" +
        esc(formatClaimDate(item.date)) +
        " · " +
        esc(item.category || "未分类") +
        '</small></span><span class="claim-goods">' +
        esc(item.goods || "待补充内容") +
        "</span><strong>¥" +
        Number(item.amount || 0).toFixed(2) +
        "</strong></div>",
    )
    .join("");
  return (
    '<div class="claim-entry" data-claim-id="' +
    esc(claim.id) +
    '"><article class="claim-card reimbursement-claim-card" data-claim-id="' +
    esc(claim.id) +
    '" data-claim-amount="' +
    total.toFixed(2) +
    '" data-claim-count="' +
    count +
    '" data-claim-created="' +
    esc(claim.created) +
    '" role="row" tabindex="0" aria-expanded="false">' +
    '<div class="rb-cell rb-cell-amount claim-cell-amount" role="cell"><span class="claim-amount">¥' +
    total.toFixed(2) +
    '</span><span class="claim-date">' +
    esc(formatClaimDate(claim.created)) +
    "</span></div>" +
    '<div class="rb-cell rb-cell-name claim-cell-name" role="cell"><span class="claim-name">' +
    esc(claim.name || "未命名报销单") +
    '</span><span class="claim-meta">' +
    count +
    "个报销项目 " +
    esc(range) +
    "</span></div>" +
    '<div class="rb-cell rb-cell-project claim-cell-project" role="cell"><span class="claim-projects">' +
    esc(categoryText) +
    "</span></div>" +
    '<div class="rb-cell claim-cell-download" role="cell"><div class="claim-downloads"><button type="button" class="claim-download claim-download-excel" data-claim-download="excel" data-claim-id="' +
    esc(claim.id) +
    '" aria-label="导出 ' +
    esc(claim.name || "报销单") +
    ' Excel" title="导出 Excel"><span class="claim-dl-icon claim-dl-excel" aria-hidden="true"></span></button><button type="button" class="claim-download claim-download-pdf" data-claim-download="pdf" data-claim-id="' +
    esc(claim.id) +
    '" aria-label="下载 ' +
    esc(claim.name || "报销单") +
    ' PDF" title="下载 PDF"><span class="claim-dl-icon claim-dl-pdf" aria-hidden="true"></span></button></div></div>' +
    '</article><div class="claim-items" hidden><div class="claim-detail-head">发票明细 <span>' +
    count +
    " 张</span></div>" +
    detailRows +
    "</div></div>"
  );
}
async function downloadClaimFile(claimId, kind, button) {
  const claim = claims.find((item) => item.id === claimId);
  if (!claim) return;
  const ids = claim.items.map((item) => item.id);
  if (!ids.length) {
    toast("报销单没有可下载的发票");
    return;
  }
  if (!window.invoiceApi) {
    toast("下载接口尚未初始化");
    return;
  }
  button.disabled = true;
  try {
    if (kind === "excel") {
      await window.invoiceApi.exportExcel(ids);
      toast("Excel 已导出");
    } else {
      await window.invoiceApi.mergePdf(ids);
      toast("PDF 已合并下载");
    }
  } catch (error) {
    toast(error?.message || "下载失败");
  } finally {
    button.disabled = false;
  }
}
function bindClaimRows(output) {
  output.querySelectorAll(".claim-entry").forEach((entry) => {
    const card = entry.querySelector(".claim-card");
    const detail = entry.querySelector(".claim-items");
    if (!card) return;
    const toggle = (event) => {
      if (event.target.closest?.("button, a")) return;
      const open = !card.classList.contains("expanded");
      card.classList.toggle("expanded", open);
      card.setAttribute("aria-expanded", String(open));
      if (detail) detail.hidden = !open;
    };
    card.addEventListener("click", toggle);
    card.addEventListener("keydown", (event) => {
      if (event.target !== card) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle(event);
      }
    });
  });
  output.querySelectorAll("[data-claim-download]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      downloadClaimFile(
        button.dataset.claimId,
        button.dataset.claimDownload,
        button,
      );
    });
  });
}
function renderClaims() {
  const output = $("#reimburseOutput");
  if (!output) return;
  const empty = $("#reimburseEmpty");
  const root = $("#reimburse");
  const totalClaims = claims.length;
  const pageCount = Math.max(1, Math.ceil(totalClaims / CLAIM_PAGE_SIZE));
  if (claimPage > pageCount) claimPage = pageCount;
  if (claimPage < 1) claimPage = 1;
  renderClaimPagination(totalClaims);
  root?.classList.toggle("is-empty", totalClaims === 0);
  output.hidden = totalClaims === 0;
  if (empty) empty.hidden = totalClaims !== 0;
  if (!totalClaims) {
    output.innerHTML = "";
    return;
  }
  const pageClaims = claims.slice(
    (claimPage - 1) * CLAIM_PAGE_SIZE,
    claimPage * CLAIM_PAGE_SIZE,
  );
  const groups = [];
  for (const claim of pageClaims) {
    const label = formatClaimGroup(claim.created);
    let group = groups[groups.length - 1];
    if (!group || group.label !== label) {
      group = { label, claims: [] };
      groups.push(group);
    }
    group.claims.push(claim);
  }
  output.innerHTML = groups
    .map(
      (group) =>
        '<div class="claim-group" role="row"><div class="claim-group-label" role="cell"><span>' +
        esc(group.label) +
        "</span></div></div>" +
        group.claims.map(claimRowHtml).join(""),
    )
    .join("");
  bindClaimRows(output);
}
function openClaimCreateModal() {
  const modal = $("#claimCreateModal");
  if (!modal || !selected.size) return;
  const count = $("#claimCreateCount");
  if (count) count.textContent = String(selected.size);
  const input = $("#reimburseName");
  if (input) input.value = defaultClaimName();
  modal.hidden = false;
  requestAnimationFrame(() => {
    if (!modal.hidden) $("#reimburseName")?.focus();
  });
}
function closeClaimCreateModal() {
  const modal = $("#claimCreateModal");
  if (modal) modal.hidden = true;
}
$("#addMenu").onclick = () => $("#addDropdown").classList.toggle("open");

$$("[data-action]").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.action === "upload") openUploadModal();
      else toast("此原型只演示上传入口，不连接微信或手机");
    }),
);
const openUploadPicker = () => {
  if (uploadPhase === "recognizing" || uploadPhase === "done") return;
  $("#fileInput")?.click();
};
const uploadInput = $("#fileInput");
if (uploadInput) {
  uploadInput.onchange = (e) => {
    const picked = [...e.target.files];
    if (picked.length) setFiles(picked, uploadPhase !== "empty");
    uploadInput.value = "";
  };
}
const uploadDropzone = $("#dropzone");
if (uploadDropzone) {
  uploadDropzone.onclick = openUploadPicker;
  uploadDropzone.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openUploadPicker();
    }
  };
}
const uploadPanel = $("#uploadPanel");
if (uploadPanel) {
  const dropAllowed = () => uploadPhase === "empty" || uploadPhase === "files";
  uploadPanel.ondragover = (e) => {
    if (!dropAllowed()) return;
    e.preventDefault();
    uploadPanel.classList.add("dragging");
  };
  uploadPanel.ondragleave = (e) => {
    if (!uploadPanel.contains(e.relatedTarget)) uploadPanel.classList.remove("dragging");
  };
  uploadPanel.ondrop = (e) => {
    if (!dropAllowed()) return;
    e.preventDefault();
    uploadPanel.classList.remove("dragging");
    const dropped = [...e.dataTransfer.files];
    if (dropped.length) setFiles(dropped, uploadPhase !== "empty");
  };
}
const uploadAddMore = $("#uploadAddMore");
if (uploadAddMore) uploadAddMore.onclick = openUploadPicker;
const uploadDedupeInput = $("#uploadDedupe");
if (uploadDedupeInput) {
  uploadDedupeInput.onchange = (e) => {
    uploadDedupe = e.target.checked;
  };
}
$$("#uploadFilesView .upload-tab").forEach((tab) => {
  tab.onclick = () => {
    uploadTab = tab.dataset.uploadTab;
    renderUploadModal();
  };
});
$("#fileList")?.addEventListener("click", (e) => {
  const button = e.target.closest("[data-remove-file]");
  if (!button || uploadPhase !== "files") return;
  uploadQueue = uploadQueue.filter((item) => item.id !== button.dataset.removeFile);
  uploadErrors = [];
  uploadPhase = uploadQueue.length ? "files" : "empty";
  renderUploadModal();
});
const startReviewButton = $("#startReview");
if (startReviewButton) {
  startReviewButton.onclick = () => {
    if (uploadPhase === "done") {
      if (uploadQueue.some((item) => item.status === "success")) finishUploadAndReview();
      else startRecognition();
    } else if (uploadPhase === "files") {
      startRecognition();
    } else if (uploadPhase === "empty") {
      toast("请先选择发票文件");
    }
  };
}
const cancelUploadButton = $("#cancelUpload");
if (cancelUploadButton) cancelUploadButton.onclick = () => closeUploadModal();
const cancelUploadTopButton = $("#cancelUploadTop");
if (cancelUploadTopButton) cancelUploadTopButton.onclick = () => closeUploadModal();
const uploadModalBackdrop = $("#uploadModalBackdrop");
if (uploadModalBackdrop) {
  uploadModalBackdrop.onclick = (e) => {
    if (e.target.id === "uploadModalBackdrop") closeUploadModal();
  };
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#uploadModalBackdrop")?.classList.contains("open")) {
    closeUploadModal();
  }
});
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
    folder:
      '<path d="M3.4 7.5A2.1 2.1 0 0 1 5.5 5.4h3.6c.6 0 1.2.3 1.6.7l1.4 1.6h6.4a2.1 2.1 0 0 1 2.1 2.1v7.7a2.1 2.1 0 0 1-2.1 2.1H5.5a2.1 2.1 0 0 1-2.1-2.1z" fill="currentColor" fill-opacity=".14"/><path d="M3.4 10.4h17.2"/>',
    all:
      '<path d="M3.4 7.5A2.1 2.1 0 0 1 5.5 5.4h3.6c.6 0 1.2.3 1.6.7l1.4 1.6h6.4a2.1 2.1 0 0 1 2.1 2.1v7.7a2.1 2.1 0 0 1-2.1 2.1H5.5a2.1 2.1 0 0 1-2.1-2.1z" fill="currentColor" fill-opacity=".14"/><path d="M3.4 10.4h17.2"/>',
    claim:
      '<path d="M5.8 5.6A1.8 1.8 0 0 1 7.6 3.8h8.8a1.8 1.8 0 0 1 1.8 1.8v12.5l-2.1 1.5-2-1.5-2.1 1.5-2.1-1.5-2 1.5-2.1-1.5z" fill="currentColor" fill-opacity=".14"/><path d="M9 8.4h6M9 11.9h4.4"/>',
    pending:
      '<circle cx="12" cy="12" r="8.3" fill="currentColor" fill-opacity=".14"/><path d="M12 7.2v5l3.2 1.9"/>',
    linked:
      '<circle cx="12" cy="12" r="8.3" fill="currentColor" fill-opacity=".14"/><path d="m8.2 12.1 2.5 2.5 5.1-5.3"/>',
    projectShare:
      '<circle cx="9.2" cy="8.1" r="3.2" fill="currentColor" fill-opacity=".14"/><path d="M3.4 19.2c.5-3.1 2.8-5 5.8-5s5.3 1.9 5.8 5"/><path d="M15.4 5.2a2.9 2.9 0 0 1 0 5.7"/><path d="M17 14.2c2 .6 3.3 2.1 3.8 4.2"/>',
    personalShare:
      '<circle cx="9.6" cy="8.1" r="3.2" fill="currentColor" fill-opacity=".14"/><path d="M3.6 19.2c.5-3.1 2.8-5 6-5 1.4 0 2.7.3 3.7.9"/><path d="M15.8 15.2h4.4m-1.8-1.8 1.8 1.8-1.8 1.8"/>',
    tools:
      '<rect x="4" y="4.2" width="16" height="15.6" rx="2.6" fill="currentColor" fill-opacity=".14"/><path d="M8.2 9.2h7.6M8.2 12.4h7.6M8.2 15.6h4.6"/>',
    verify:
      '<path d="M12 3.1 19.2 5.8v5.4c0 4.7-2.9 7.9-7.2 9.7-4.3-1.8-7.2-5-7.2-9.7V5.8z" fill="currentColor" fill-opacity=".14"/><path d="m8.9 11.7 2.2 2.2 4.1-4.5"/>',
    mail:
      '<rect x="3" y="5.4" width="18" height="13.2" rx="2.6" fill="currentColor" fill-opacity=".14"/><path d="m4.8 8.5 6.2 4.5a1.7 1.7 0 0 0 2 0l6.2-4.5"/>',
    trash:
      '<path d="M4.6 7h14.8"/><path d="M9.6 7V5.4a1.4 1.4 0 0 1 1.4-1.4h2a1.4 1.4 0 0 1 1.4 1.4V7"/><path d="M6.6 7.2 7.3 18a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.7-10.8z" fill="currentColor" fill-opacity=".14"/><path d="M10.3 10.9v5M13.7 10.9v5"/>',
    history:
      '<circle cx="12" cy="12" r="7.9" fill="currentColor" fill-opacity=".12" stroke="none"/><path d="M4.1 12a7.9 7.9 0 1 0 2.3-5.6L4.1 8.6"/><path d="M4.1 4.8v3.8h3.8"/><path d="M12 7.8v4.4l3 1.8"/>',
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
  const input = $("#reimburseName");
  const name = (input?.value || "").trim() || defaultClaimName();
  $("#makeReimburse").disabled = true;
  try {
    await window.invoiceApi.claim([...selected], name);
    selected.clear();
    if (input) input.value = "";
    closeClaimCreateModal();
    claimPage = 1;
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
    upload: openUploadModal, refresh: loadUserInvoices, toast,
    select: (ids) => { selected = new Set(ids); },
    claim: () => {
      navigateToPage("reimburse");
      openClaimCreateModal();
    },
  });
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
        (pageFromPath() === "all_invoice" && activeScope === "folder" && activeFolder === f.id ? "active" : "") +
        '" href="/index/all" data-folder="' +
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
$("#reimburseName")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("#makeReimburse")?.click();
  }
});
$("#cancelClaimCreate")?.addEventListener("click", closeClaimCreateModal);
$("#claimCreateModal")?.addEventListener("click", (event) => {
  if (event.target.id === "claimCreateModal") closeClaimCreateModal();
});
document.addEventListener("keydown", (event) => {
  const modal = $("#claimCreateModal");
  if (event.key === "Escape" && modal && !modal.hidden) closeClaimCreateModal();
});
$("#newFolder").onclick = newFolder;
document.addEventListener("click", (event) => {
  const scopeLink = event.target.closest?.("[data-scope]");
  if (scopeLink) {
    event.preventDefault();
    const scope = scopeLink.dataset.scope;
    if (scope === "unlinked" || scope === "linked") {
      navigateToPage(scope);
      return;
    }
    navigateToPage("all_invoice");
    setScope(scope, scopeLink.dataset.folder || "");
    return;
  }
  // 工作台内部链接（/index/all、/index/<page>）交给前端路由，不整页刷新。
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
  const targetPage = pageFromPath(link.getAttribute("href"));
  navigateToPage(targetPage);
  if (targetPage === "all_invoice") setScope("all");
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
    render();
  } catch (error) {
    if (version === loadVersion) render(error.message || "无法加载个人发票");
  }
}

document.querySelector(".sidebar").addEventListener("click", (event) => {
  if (event.target.closest("a, [data-action]")) $(".sidebar").classList.remove("open");
  if (!event.target.closest("#addMenu")) $("#addDropdown").classList.remove("open");
});
syncPageFromLocation();
loadUserInvoices();
