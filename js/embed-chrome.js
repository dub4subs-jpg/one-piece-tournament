/* Compact tournament chrome for the retail OS iframe only.
   Pairing, Accept, and the credit book are unchanged.
   Loaded on every desk page and does nothing unless ?embed=1. */
(function () {
  if (!/[?&]embed=1(?:&|$)/.test(location.search)) return;
  document.body.classList.add("desk-embed");
  const style = document.createElement("style");
  style.textContent = [
    "body.desk-embed .waves { display: none; }",
    "body.desk-embed .site-foot { display: none; }",
    "body.desk-embed .topbar { padding: 8px 12px; gap: 8px; }",
    "body.desk-embed .brand-logo { height: 40px; }",
    "body.desk-embed .brand h1 { font-size: 22px; }",
    "body.desk-embed main { width: min(1180px, calc(100% - 16px)); margin: 10px auto 16px; }",
    "body.desk-embed .toolbar { align-items: flex-end; margin-bottom: 8px; }",
    "body.desk-embed .toolbar .lede { display: none; }",
    "body.desk-embed .timer { font-size: 40px; line-height: 1; min-width: 92px; }",
    "body.desk-embed .match-grid { gap: 8px; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }",
    "body.desk-embed .match { border-radius: 10px; }",
    "body.desk-embed .seat { min-height: 40px; padding: 6px 10px; }",
    "body.desk-embed .tabs { margin-bottom: 8px; }",
    "body.desk-embed .standings-table th, body.desk-embed .standings-table td { padding: 5px 6px; }",
    "body.desk-embed .late-dialog { background: #141418; color: #f4f1ea; border: 1px solid #e2b657; border-radius: 12px; width: min(420px, calc(100vw - 24px)); }",
    "body.desk-embed .late-dialog::backdrop { background: rgba(0,0,0,.72); }",
    "body.desk-embed .late-dialog .panel { margin: 0; box-shadow: none; }"
  ].join("");
  document.head.appendChild(style);

  const app = document.getElementById("app");
  if (!app) return;

  function compactLate() {
    const input = document.getElementById("lateName");
    if (!input) return;
    const section = input.closest("section");
    if (!section || section.dataset.moved === "1") return;
    const old = document.getElementById("lateDialog");
    if (old) old.remove();
    const oldBtn = document.getElementById("openLate");
    if (oldBtn) oldBtn.remove();
    const dialog = document.createElement("dialog");
    dialog.id = "lateDialog";
    dialog.className = "late-dialog";
    const close = document.createElement("button");
    close.type = "button";
    close.id = "closeLate";
    close.className = "secondary";
    close.textContent = "Close";
    section.dataset.moved = "1";
    dialog.appendChild(close);
    dialog.appendChild(section);
    document.body.appendChild(dialog);
    const opener = document.createElement("button");
    opener.type = "button";
    opener.id = "openLate";
    opener.className = "secondary";
    opener.textContent = "Late player";
    const actions = document.querySelector(".toolbar .actions");
    if (actions) actions.prepend(opener);
    else document.querySelector(".toolbar")?.appendChild(opener);
  }

  document.body.addEventListener("click", (event) => {
    const button = event.target.closest && event.target.closest("button");
    if (!button) return;
    const dialog = document.getElementById("lateDialog");
    if (button.id === "openLate" && dialog && dialog.showModal) dialog.showModal();
    if (button.id === "closeLate" && dialog && dialog.close) dialog.close();
  });

  const watch = new MutationObserver(compactLate);
  watch.observe(app, { childList: true });
  compactLate();
})();
