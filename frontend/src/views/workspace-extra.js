for (const id of ["selectPendingInvoices", "selectPendingInvoices2"]) {
  document.getElementById(id)?.addEventListener("click", () => {
    document.querySelector('[data-scope="unlinked"]')?.click();
    document.querySelector("#workspace")?.scrollTo({ top: 0 });
  });
}

// 报销单页：新建按钮聚焦名称输入框，回车直接创建。
(() => {
  const nameInput = document.getElementById("reimburseName");
  document.getElementById("rbNewClaim")?.addEventListener("click", () => {
    nameInput?.scrollIntoView({ block: "center" });
    nameInput?.focus();
  });
  nameInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      document.getElementById("makeReimburse")?.click();
    }
  });
})();

// 报销单页工具栏：排序、筛选、搜索（本地筛选当前已渲染的报销单）。
(() => {
  const output = document.getElementById("reimburseOutput");
  const search = document.getElementById("claimSearch");
  const searchBtn = document.getElementById("claimSearchBtn");
  const sortBtn = document.getElementById("claimSort");
  const filterBtn = document.getElementById("claimFilter");
  const filterMenu = document.getElementById("claimFilterMenu");
  if (!output) return;

  let sortMode = "date";
  let filterMode = "all";
  let applying = false;

  const observer = new MutationObserver(() => applyClaimView());

  function applyClaimView() {
    if (applying) return;
    applying = true;
    observer.disconnect();
    try {
      const cards = Array.from(output.querySelectorAll(".claim-card"));
      if (!cards.length) return;
      const sorted = cards.slice().sort((a, b) => {
        if (sortMode === "amount") {
          return Number(b.dataset.claimAmount || 0) - Number(a.dataset.claimAmount || 0);
        }
        return String(b.dataset.claimCreated || "").localeCompare(String(a.dataset.claimCreated || ""));
      });
      const query = (search?.value || "").trim().toLowerCase();
      let visible = 0;
      for (const card of sorted) {
        const amount = Number(card.dataset.claimAmount || 0);
        const count = Number(card.dataset.claimCount || 0);
        const filterOk =
          filterMode === "all" ||
          (filterMode === "large" && amount >= 100) ||
          (filterMode === "multi" && count > 1);
        const searchOk = !query || card.textContent.toLowerCase().includes(query);
        const show = filterOk && searchOk;
        card.hidden = !show;
        card.style.display = show ? "" : "none";
        if (show) visible += 1;
        output.appendChild(card);
      }
      let noMatch = document.getElementById("claimNoMatch");
      if (!noMatch) {
        noMatch = document.createElement("div");
        noMatch.id = "claimNoMatch";
        noMatch.className = "rb-no-match";
        noMatch.textContent = "没有符合条件的报销单";
        output.appendChild(noMatch);
      }
      noMatch.hidden = visible > 0;
    } finally {
      observer.observe(output, { childList: true });
      applying = false;
    }
  }

  search?.addEventListener("input", applyClaimView);
  searchBtn?.addEventListener("click", () => search?.focus());
  sortBtn?.addEventListener("click", () => {
    sortMode = sortMode === "date" ? "amount" : "date";
    sortBtn.setAttribute("aria-pressed", String(sortMode === "amount"));
    sortBtn.title =
      sortMode === "amount"
        ? "当前按金额从高到低，点击按创建时间排序"
        : "当前按创建时间排序，点击按金额从高到低";
    applyClaimView();
  });
  filterBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    const open = filterMenu?.classList.toggle("open");
    filterBtn.setAttribute("aria-expanded", String(Boolean(open)));
  });
  filterMenu?.addEventListener("click", (event) => {
    const option = event.target.closest?.("[data-claim-filter]");
    if (!option) return;
    filterMode = option.dataset.claimFilter;
    filterMenu.querySelectorAll("[data-claim-filter]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button === option));
    });
    filterBtn.classList.toggle("active", filterMode !== "all");
    filterMenu.classList.remove("open");
    filterBtn.setAttribute("aria-expanded", "false");
    applyClaimView();
  });
  document.addEventListener("click", (event) => {
    if (!filterMenu?.classList.contains("open")) return;
    if (event.target.closest?.("#claimFilter") || event.target.closest?.("#claimFilterMenu")) return;
    filterMenu.classList.remove("open");
    filterBtn?.setAttribute("aria-expanded", "false");
  });

  observer.observe(output, { childList: true });
  applyClaimView();
})();