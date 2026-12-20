for (const id of ["selectPendingInvoices", "selectPendingInvoices2"]) {
  document.getElementById(id)?.addEventListener("click", () => {
    document.querySelector('[data-scope="unlinked"]')?.click();
    document.querySelector("#workspace")?.scrollTo({top: 0});
  });
}
