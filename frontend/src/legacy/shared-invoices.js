(() => {
  const $ = (selector) => document.querySelector(selector);
  const list = $("#sharedInvoiceList");
  const count = $("#sharedInvoiceCount");
  const emptyState = $("#sharedInvoiceEmpty");
  const errorState = $("#sharedInvoiceError");
  const prompt = $("#sharedInvoicePrompt");
  const content = $("#sharedInvoiceContent");
  let invoices = [];
  let selectedId = null;

  if (!list) return;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
    );
  }

  function renderDetail() {
    const invoice = invoices.find((item) => item.id === selectedId);
    prompt.hidden = Boolean(invoice);
    content.hidden = !invoice;
    list.querySelectorAll("[data-invoice-id]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.invoiceId === selectedId);
      button.setAttribute("aria-pressed", String(button.dataset.invoiceId === selectedId));
    });
    if (!invoice) return;

    $("#sharedInvoiceTitle").textContent = invoice.name;
    const preview = $("#sharedInvoicePreview");
    const fileUrl = escapeHtml(invoice.file_url);
    if (invoice.mime_type?.startsWith("image/")) {
      preview.innerHTML = `<img src="${fileUrl}" alt="${escapeHtml(invoice.name)}">`;
    } else if (invoice.mime_type === "application/pdf") {
      preview.innerHTML = `<iframe src="${fileUrl}" title="${escapeHtml(invoice.name)}"></iframe>`;
    } else {
      preview.innerHTML = `<a class="shared-file-download" href="${fileUrl}" target="_blank" rel="noopener">当前浏览器无法预览此文件，点击打开</a>`;
    }

    const fields = [
      ["开票日期", String(invoice.date || "").replaceAll("-", "/")],
      ["发票金额（元）", Number(invoice.amount || 0).toFixed(2)],
      ["销售方", invoice.seller],
      ["购买方", invoice.buyer],
      ["货物/服务", invoice.goods],
      ["分类", invoice.category],
    ];
    $("#sharedInvoiceFields").innerHTML = fields
      .map(
        ([label, value]) =>
          `<div class="shared-invoice-field"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "—")}</dd></div>`,
      )
      .join("");
    $("#sharedInvoiceUploader").textContent = `由 ${invoice.uploaded_by} 上传 · ${invoice.uploaded_at}`;
  }

  function renderList() {
    count.textContent = String(invoices.length).padStart(2, "0");
    emptyState.hidden = invoices.length > 0;
    list.innerHTML = invoices
      .map(
        (invoice) => `
          <button class="shared-invoice-card" type="button" data-invoice-id="${escapeHtml(invoice.id)}" aria-pressed="false">
            <span class="shared-invoice-icon" aria-hidden="true">票</span>
            <span class="shared-invoice-summary">
              <strong>${escapeHtml(invoice.name)}</strong>
              <small>${escapeHtml(invoice.date)} · ${escapeHtml(invoice.seller)}</small>
            </span>
            <span class="shared-invoice-amount">¥${Number(invoice.amount || 0).toFixed(2)}</span>
          </button>`,
      )
      .join("");

    if (!invoices.some((invoice) => invoice.id === selectedId)) {
      selectedId = invoices[0]?.id || null;
    }
    renderDetail();
  }

  async function loadInvoices() {
    errorState.hidden = true;
    list.setAttribute("aria-busy", "true");
    try {
      const response = await fetch("/api/invoices", { credentials: "same-origin" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "共享发票加载失败");
      invoices = payload.invoices || [];
      renderList();
    } catch (error) {
      invoices = [];
      renderList();
      errorState.textContent = error instanceof Error ? error.message : "共享发票加载失败，请重试";
      errorState.hidden = false;
    } finally {
      list.removeAttribute("aria-busy");
    }
  }

  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-invoice-id]");
    if (!button) return;
    selectedId = button.dataset.invoiceId;
    renderDetail();
  });
  $("#sharedInvoiceRefresh").addEventListener("click", loadInvoices);
  document.addEventListener("shared-invoices:open", loadInvoices);
  document.addEventListener("shared-invoices:uploaded", loadInvoices);

  if (location.hash === "#projectShare") loadInvoices();
})();
