/* Retail OS shell. Demo ledger only. The tournament iframe is the existing desk. */
(function () {
  const Demo = window.GauntletDemo;
  const book = Demo.createDemo(window.localStorage);
  const photoBin = new Map();
  const NAV = [
    ["overview", "Overview"],
    ["desk", "Tournament Desk"],
    ["trade", "Trade-In Desk"],
    ["credit", "Store Credit"],
    ["customers", "Customers"],
    ["transactions", "Transactions"],
    ["reports", "Reports"],
    ["settings", "Settings"]
  ];
  const ISSUE_REASONS = ["Prize correction", "Goodwill", "Adjustment", "Other"];
  const REDEEM_REASONS = ["Singles", "Sealed", "Supplies", "Event entry", "Other"];
  const PRIZES = [
    { place: 1, customerId: "c-ren", amount: "50.00" },
    { place: 2, customerId: "c-kai", amount: "30.00" },
    { place: 3, customerId: "c-mio", amount: "20.00" },
    { place: 4, customerId: "c-jules", amount: "10.00" }
  ];

  const ui = {
    route: routeFromHash(),
    notice: "",
    q: "",
    txnQ: "",
    txnFrom: "",
    txnTo: "",
    tone: "",
    type: "all",
    txnId: "",
    customerId: "c-kai",
    creditDir: "issue",
    tradeStep: "build",
    tradeCustomer: "c-kai",
    tradePayout: "credit",
    tradeNote: "",
    tradeItems: [],
    tradePhotos: [],
    prizes: PRIZES.map((row) => Object.assign({}, row))
  };

  const root = document.getElementById("os");
  document.querySelector("body > .banner")?.remove();

  function routeFromHash() {
    const name = (location.hash || "#overview").slice(1);
    return NAV.some((item) => item[0] === name) ? name : "overview";
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function dollars(raw) {
    const n = Number(String(raw ?? "").replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(n)) return 0;
    return Demo.cents(Math.round(n * 100));
  }

  function when(at) {
    return new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function customerName(id) {
    const person = book.customer(id);
    return person ? person.name : "Unknown";
  }

  function paint(focusId) {
    const current = focusId && document.getElementById(focusId);
    const caret = current ? current.selectionStart : null;
    root.innerHTML = shell();
    const next = focusId && document.getElementById(focusId);
    if (next) {
      next.focus();
      if (caret != null && next.setSelectionRange) next.setSelectionRange(caret, caret);
    }
  }

  function shell() {
    const title = NAV.find((item) => item[0] === ui.route)[1];
    return `
      <div class="os">
        <nav class="nav" aria-label="Retail OS">
          <div class="brand">
            <img src="/img/logo.jpg" alt="Toxic Slabs" />
            <div><span>Preview</span><strong>Toxic Slabs</strong></div>
          </div>
          ${NAV.map((item) => `<button type="button" data-go="${item[0]}" class="${item[0] === ui.route ? "on" : ""}">${item[1]}</button>`).join("")}
          <p class="foot">Demo data stays in this browser. 2gether is not connected.</p>
        </nav>
        <main class="main">
          <div class="top">
            <h1>${esc(title)}</h1>
            <span class="pill">Not the live credit book</span>
          </div>
          ${ui.notice ? `<p class="notice ${ui.tone === "bad" ? "bad" : "ok"}" role="status">${esc(ui.notice)}</p>` : ""}
          ${view()}
          ${receiptDialog()}
        </main>
      </div>`;
  }

  function view() {
    if (ui.route === "overview") return overview();
    if (ui.route === "desk") return desk();
    if (ui.route === "trade") return trade();
    if (ui.route === "credit") return credit();
    if (ui.route === "customers") return customers();
    if (ui.route === "transactions") return transactions();
    if (ui.route === "reports") return reports();
    return settings();
  }

  function overview() {
    const latest = book.filterTxns({}).slice(0, 6);
    return `
      <p class="banner">Pilot preview for Toxic Slabs. Tournament pairings still use the existing desk. Money on this page is sample data and is not posted to the shop server.</p>
      <section class="stats">
        ${stat(Demo.money(book.outstanding()), "Demo credit outstanding")}
        ${stat(String(book.state.customers.length), "Demo customers")}
        ${stat(String(book.state.txns.filter((row) => row.type === "trade-in").length), "Trade-ins in the demo")}
        ${stat(book.state.settings.creditPct + "% / " + book.state.settings.cashPct + "%", "Credit / cash offers")}
      </section>
      <section class="panel">
        <h2>Latest demo activity</h2>
        ${txnTable(latest)}
      </section>`;
  }

  function stat(value, label) {
    return `<article class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></article>`;
  }

  function desk() {
    return `
      <p class="banner">The frame is the current tournament desk. Late arrival opens in a compact window inside that frame. The prize table on the right writes the demo ledger only.</p>
      <div class="split">
        <iframe class="desk-frame" title="Tournament desk" src="/desk?embed=1"></iframe>
        <aside class="panel">
          <h2>Bulk prize preview</h2>
          <p class="muted">Sample standings. Simulate does not tap Award on the live book.</p>
          ${ui.prizes.map((row, index) => `
            <div class="row" style="margin-top:8px">
              <span>${row.place}</span>
              <select data-prize-who="${index}" aria-label="Place ${row.place} customer">
                ${book.state.customers.map((person) => `<option value="${esc(person.id)}" ${person.id === row.customerId ? "selected" : ""}>${esc(person.name)}</option>`).join("")}
              </select>
              <input data-prize-amt="${index}" value="${esc(row.amount)}" inputmode="decimal" aria-label="Place ${row.place} dollars" style="max-width:88px" />
            </div>`).join("")}
          <div class="actions" style="margin-top:10px">
            <button type="button" class="go" id="postPrizes">Simulate prizes</button>
          </div>
        </aside>
      </div>`;
  }

  function trade() {
    const items = ui.tradeItems;
    const market = Demo.sumMarket(items);
    const quote = Demo.quoteOffer(market, book.state.settings);
    const payout = ui.tradePayout;
    const cash = payout === "cash" ? quote.cashCents : payout === "mixed" ? quote.mixedCashCents : 0;
    const credit = payout === "credit" ? quote.creditCents : payout === "mixed" ? quote.mixedCreditCents : 0;
    const previous = book.balanceOf(ui.tradeCustomer);
    if (ui.tradeStep === "review") {
      return `
        <section class="panel">
          <h2>Review demo trade</h2>
          <p>${esc(customerName(ui.tradeCustomer))} · ${esc(payout)} · market ${esc(Demo.money(market))}</p>
          <p>Cash ${esc(Demo.money(cash))} · store credit ${esc(Demo.money(credit))}</p>
          <p>Balance ${esc(Demo.money(previous))} → ${esc(Demo.money(previous + credit))}</p>
          ${itemTable(items)}
          <p class="muted">${ui.tradePhotos.length} photo preview${ui.tradePhotos.length === 1 ? "" : "s"} stay in this tab only. ${esc(ui.tradeNote || "")}</p>
          <div class="actions">
            <button type="button" class="ghost" id="tradeBack">Back</button>
            <button type="button" class="go" id="tradeDone">Complete demo transaction</button>
          </div>
        </section>`;
    }
    return `
      <div class="two">
        <section class="panel">
          <h2>Customer</h2>
          <div class="field">
            <label for="tradeWho">Existing sample</label>
            <select id="tradeWho">${customerOptions(ui.tradeCustomer)}</select>
          </div>
          <div class="field" style="margin-top:8px">
            <label for="newName">Or create a sample customer</label>
            <input id="newName" placeholder="Name" autocomplete="off" />
          </div>
          <div class="grid" style="margin-top:8px">
            <div class="field"><label for="newPhone">Phone</label><input id="newPhone" autocomplete="off" /></div>
            <div class="field"><label for="newEmail">Email</label><input id="newEmail" autocomplete="off" /></div>
          </div>
          <button type="button" class="ghost" id="addCustomer" style="margin-top:8px">Create sample customer</button>
          <p class="muted" style="margin-top:8px">Balance ${esc(Demo.money(previous))}</p>
        </section>
        <section class="panel">
          <h2>Cards</h2>
          <div class="grid">
            ${labeled("cardName", "Card or lot", "text")}
            ${labeled("cardSet", "Set", "text")}
            ${labeled("cardNo", "Number", "text")}
            ${labeled("cardPrint", "Printing", "text")}
            <div class="field"><label for="cardLang">Language</label><select id="cardLang"><option>EN</option><option>JP</option></select></div>
            <div class="field"><label for="cardCond">Condition</label><select id="cardCond"><option>NM</option><option>LP</option><option>MP</option><option>HP</option><option>DMG</option></select></div>
            ${labeled("cardQty", "Qty", "numeric")}
            ${labeled("cardMarket", "Market each", "decimal")}
          </div>
          <div class="actions" style="margin-top:8px">
            <button type="button" class="go" id="addCard">Add card</button>
            <button type="button" class="ghost" id="addBulk">Add bulk lot</button>
          </div>
          ${itemTable(items, true)}
          <div class="field" style="margin-top:8px">
            <label for="tradeNote">Note</label>
            <textarea id="tradeNote">${esc(ui.tradeNote || "")}</textarea>
          </div>
          <h2 style="margin-top:12px">Photos</h2>
          <p class="banner">Prototype photos are previews in this tab. They are not saved and they are not uploaded.</p>
          <div class="row">
            <select id="photoLabel" aria-label="Photo kind"><option>Front</option><option>Back</option><option>Condition</option></select>
            <input id="photoCam" type="file" accept="image/*" capture="environment" />
            <input id="photoFile" type="file" accept="image/*" multiple />
          </div>
          <div class="photos">${ui.tradePhotos.map((photo) => photoFig(photo, true)).join("")}</div>
        </section>
      </div>
      <section class="panel" style="margin-top:10px">
        <h2>Offer</h2>
        <div class="row">
          <div class="field"><label for="cashPct">Cash %</label><input id="cashPct" inputmode="numeric" value="${esc(book.state.settings.cashPct)}" /></div>
          <div class="field"><label for="creditPct">Store credit %</label><input id="creditPct" inputmode="numeric" value="${esc(book.state.settings.creditPct)}" /></div>
          <button type="button" class="ghost" id="savePct">Update percents</button>
        </div>
        <p>Market ${esc(Demo.money(quote.marketCents))} · cash offer ${esc(Demo.money(quote.cashCents))} · credit offer ${esc(Demo.money(quote.creditCents))}</p>
        <p class="muted">Mixed pays the cash offer in cash and the rest of the credit offer as store credit (${esc(Demo.money(quote.mixedCashCents))} cash + ${esc(Demo.money(quote.mixedCreditCents))} credit).</p>
        <div class="actions chips">
          ${["credit", "cash", "mixed"].map((key) => `<button type="button" class="ghost ${payout === key ? "on" : ""}" data-payout="${key}">${key}</button>`).join("")}
          <button type="button" class="go" id="tradeReview">Review</button>
        </div>
        <p>This payout: cash ${esc(Demo.money(cash))} · credit ${esc(Demo.money(credit))} · balance ${esc(Demo.money(previous))} → ${esc(Demo.money(previous + credit))}</p>
      </section>`;
  }

  function labeled(id, label, mode) {
    return `<div class="field"><label for="${id}">${label}</label><input id="${id}" inputmode="${mode === "text" ? "text" : mode}" autocomplete="off" /></div>`;
  }

  function itemTable(items, removable) {
    if (!items.length) return `<p class="muted">No cards yet.</p>`;
    return `<table><thead><tr><th>Card</th><th>Set</th><th>#</th><th>Print</th><th>Lang</th><th>Cond</th><th>Qty</th><th>Each</th>${removable ? "<th></th>" : ""}</tr></thead><tbody>
      ${items.map((card, index) => `<tr>
        <td>${esc(card.name)}</td><td>${esc(card.set)}</td><td>${esc(card.number)}</td><td>${esc(card.printing)}</td>
        <td>${esc(card.language)}</td><td>${esc(card.condition)}</td><td>${esc(card.qty)}</td><td>${esc(Demo.money(card.marketCents))}</td>
        ${removable ? `<td><button type="button" class="bad" data-drop-item="${index}">Remove</button></td>` : ""}
      </tr>`).join("")}
    </tbody></table>`;
  }

  function photoFig(photo, removable) {
    const remove = removable ? ` <button type="button" class="bad" data-drop-photo="${esc(photo.id)}">Remove</button>` : "";
    return `<figure><img src="${esc(photo.url)}" alt="${esc(photo.label)}" /><figcaption>${esc(photo.label)}${remove}</figcaption></figure>`;
  }

  function credit() {
    const person = book.customer(ui.customerId) || book.state.customers[0];
    const life = book.lifetime(person.id);
    const reasons = ui.creditDir === "redeem" ? REDEEM_REASONS : ISSUE_REASONS;
    const history = book.filterTxns({}).filter((row) => row.customerId === person.id).slice(0, 8);
    return `
      <div class="two">
        <section class="panel">
          <h2>Customers</h2>
          <input id="findCustomer" placeholder="Search name" value="${esc(ui.q)}" autocomplete="off" />
          ${peopleTable(ui.q, ui.customerId)}
        </section>
        <section class="panel">
          <h2>${esc(person.name)}</h2>
          <p class="muted">Available store credit</p>
          <p class="balance">${esc(Demo.money(life.balance))}</p>
          <div class="actions" style="margin:8px 0">
            <button type="button" class="ghost ${ui.creditDir === "issue" ? "on" : ""}" data-dir="issue">Issue</button>
            <button type="button" class="ghost ${ui.creditDir === "redeem" ? "on" : ""}" data-dir="redeem">Redeem</button>
          </div>
          <div class="actions chips">
            ${[5, 10, 20, 50].map((n) => `<button type="button" class="ghost" data-preset="${n}">$${n}</button>`).join("")}
          </div>
          <div class="grid" style="margin-top:8px">
            <div class="field"><label for="creditAmt">Custom amount</label><input id="creditAmt" inputmode="decimal" placeholder="0.00" /></div>
            <div class="field"><label for="creditReason">Reason</label><select id="creditReason">${reasons.map((reason) => `<option>${esc(reason)}</option>`).join("")}</select></div>
            <div class="field wide"><label for="creditNote">Note</label><input id="creditNote" autocomplete="off" /></div>
          </div>
          <p id="creditPreview" class="muted">Previous ${esc(Demo.money(life.balance))} → resulting ${esc(Demo.money(life.balance))}</p>
          <button type="button" class="go" id="postCredit">${ui.creditDir === "redeem" ? "Redeem demo credit" : "Issue demo credit"}</button>
          <h2 style="margin-top:14px">History</h2>
          ${txnTable(history)}
        </section>
      </div>`;
  }

  function customers() {
    const person = book.customer(ui.customerId);
    const life = person ? book.lifetime(person.id) : null;
    const rows = person ? book.filterTxns({}).filter((row) => row.customerId === person.id) : [];
    return `
      <section class="panel">
        <input id="findCustomer" placeholder="Search name, phone, or email" value="${esc(ui.q)}" autocomplete="off" />
        ${peopleTable(ui.q, ui.customerId)}
      </section>
      ${person ? `<section class="panel" style="margin-top:10px">
        <h2>${esc(person.name)} ${person.sample ? "· sample" : ""}</h2>
        <div class="stats">
          ${stat(Demo.money(life.balance), "Available")}
          ${stat(Demo.money(life.issued), "Lifetime issued")}
          ${stat(Demo.money(life.redeemed), "Lifetime redeemed")}
          ${stat(String((person.participation || []).length), "Sample events")}
        </div>
        <p class="muted">${esc(person.phone || "No phone")} · ${esc(person.email || "No email")}</p>
        <h2>Trade-ins</h2>
        ${txnTable(rows.filter((row) => row.type === "trade-in"))}
        <h2>Purchases and redemptions</h2>
        ${txnTable(rows.filter((row) => row.type === "redeem"))}
        <h2>Tournament prizes</h2>
        ${txnTable(rows.filter((row) => row.type === "prize"))}
        <h2>Photos from this tab</h2>
        ${customerPhotos(person.id)}
        <h2>Sample tournament rows</h2>
        ${(person.participation || []).length ? `<ul>${person.participation.map((row) => `<li>${esc(row.event)} · ${esc(row.record)} · place ${esc(row.place)} · ${esc(row.note)}</li>`).join("")}</ul>` : `<p class="muted">None on this sample profile.</p>`}
        <p class="muted">Live pairings are not copied here.</p>
      </section>` : ""}`;
  }

  function peopleTable(query, selected) {
    const q = String(query || "").trim().toLowerCase();
    const rows = book.state.customers.filter((person) => {
      if (!q) return true;
      return [person.name, person.phone, person.email].join(" ").toLowerCase().includes(q);
    });
    if (!rows.length) return `<p class="muted">No sample customer matches.</p>`;
    return `<table><thead><tr><th>Name</th><th>Balance</th><th>Issued</th><th>Redeemed</th></tr></thead><tbody>
      ${rows.map((person) => {
        const life = book.lifetime(person.id);
        return `<tr class="pick ${person.id === selected ? "on" : ""}" data-who="${esc(person.id)}">
          <td>${esc(person.name)}</td><td>${esc(Demo.money(life.balance))}</td><td>${esc(Demo.money(life.issued))}</td><td>${esc(Demo.money(life.redeemed))}</td>
        </tr>`;
      }).join("")}
    </tbody></table>`;
  }

  function dayStart(iso) {
    if (!iso) return null;
    const n = new Date(iso + "T00:00:00").getTime();
    return Number.isFinite(n) ? n : null;
  }

  function dayEnd(iso) {
    if (!iso) return null;
    const n = new Date(iso + "T23:59:59.999").getTime();
    return Number.isFinite(n) ? n : null;
  }

  function transactions() {
    const rows = book.filterTxns({
      q: ui.txnQ,
      type: ui.type,
      from: dayStart(ui.txnFrom),
      to: dayEnd(ui.txnTo)
    });
    return `
      <section class="panel">
        <div class="row">
          <input id="findTxn" placeholder="Customer, phone, or TG-DEMO reference" value="${esc(ui.txnQ)}" autocomplete="off" />
          <input id="txnFrom" type="date" aria-label="From date" value="${esc(ui.txnFrom)}" />
          <input id="txnTo" type="date" aria-label="To date" value="${esc(ui.txnTo)}" />
          <select id="txnType" aria-label="Transaction type">
            ${["all", "trade-in", "redeem", "prize", "issue", "adjust"].map((type) => `<option value="${type}" ${ui.type === type ? "selected" : ""}>${type}</option>`).join("")}
          </select>
        </div>
        ${txnTable(rows)}
      </section>`;
  }

  function customerPhotos(customerId) {
    const shots = [];
    book.state.txns.forEach((row) => {
      if (row.customerId !== customerId) return;
      (photoBin.get(row.id) || []).forEach((photo) => shots.push(photo));
    });
    if (!shots.length) return `<p class="muted">None in this tab. Prototype photos are not permanently saved.</p>`;
    return `<div class="photos">${shots.map((photo) => photoFig(photo, false)).join("")}</div>`;
  }

  function reports() {
    const rows = book.state.txns;
    const sum = (pred, field) => rows.filter(pred).reduce((total, row) => total + (row[field] || 0), 0);
    return `
      <p class="banner">Reports use the demo ledger in this browser. They do not include the live tournament book.</p>
      <section class="stats">
        ${stat(Demo.money(book.outstanding()), "Outstanding")}
        ${stat(Demo.money(sum((row) => row.creditDelta > 0, "creditDelta")), "Credit issued")}
        ${stat(Demo.money(sum((row) => row.type === "redeem", "creditDelta") * -1), "Redeemed")}
        ${stat(Demo.money(sum((row) => row.type === "trade-in", "cashCents")), "Trade cash")}
      </section>
      <section class="panel">${txnTable(rows.slice().sort((a, b) => b.at - a.at))}</section>`;
  }

  function settings() {
    const s = book.state.settings;
    return `
      <section class="panel">
        <h2>Counter defaults</h2>
        <div class="grid">
          <div class="field"><label for="setCash">Cash offer %</label><input id="setCash" value="${esc(s.cashPct)}" inputmode="numeric" /></div>
          <div class="field"><label for="setCredit">Credit offer %</label><input id="setCredit" value="${esc(s.creditPct)}" inputmode="numeric" /></div>
          <div class="field wide"><label for="setEmployee">Employee on demo receipts</label><input id="setEmployee" value="${esc(s.employee)}" /></div>
        </div>
        <div class="actions" style="margin-top:8px">
          <button type="button" class="go" id="saveSettings">Save demo settings</button>
          <button type="button" class="bad" id="resetDemo">Reset sample data</button>
        </div>
      </section>
      <section class="panel" style="margin-top:10px">
        <h2>Where 2gether would connect later</h2>
        <p class="muted">Nothing on this list is wired. Engineering approval comes first. Do not add a second ledger.</p>
        <ul>
          <li>Customers replace these sample people with CRM contacts.</li>
          <li>Store credit becomes one ledger. Retire this demo and the desk <code>PUT /api/book</code> together.</li>
          <li>Market value comes from an approved catalog or price source. Staff type it here.</li>
          <li>Photos go to approved storage. This tab keeps previews in memory and drops them on refresh.</li>
          <li>The employee name becomes a staff login.</li>
          <li>Bulk prizes call the same Award action as the desk, after that single ledger exists.</li>
        </ul>
      </section>`;
  }

  function txnTable(rows) {
    if (!rows.length) return `<p class="muted">No demo transactions.</p>`;
    return `<table><thead><tr><th>When</th><th>Ref</th><th>Customer</th><th>Type</th><th>Credit</th><th></th></tr></thead><tbody>
      ${rows.map((row) => `<tr>
        <td>${esc(when(row.at))}</td>
        <td>${esc(row.ref)}</td>
        <td>${esc(customerName(row.customerId))}</td>
        <td>${esc(row.type)}</td>
        <td>${esc(Demo.money(row.creditDelta))}</td>
        <td><button type="button" class="ghost" data-receipt="${esc(row.id)}">Receipt</button></td>
      </tr>`).join("")}
    </tbody></table>`;
  }

  function receiptDialog() {
    if (!ui.txnId) return "";
    const row = book.state.txns.find((item) => item.id === ui.txnId);
    if (!row) return "";
    const person = book.customer(row.customerId) || { name: "Customer", phone: "", email: "" };
    const photos = photoBin.get(row.id) || [];
    return `<dialog open class="receipt">
      <h3>TOXIC SLABS</h3>
      <p class="muted">Demo receipt · ${esc(row.ref)} · not saved to the shop server</p>
      <dl>
        <dt>When</dt><dd>${esc(when(row.at))}</dd>
        <dt>Employee</dt><dd>${esc(row.employee || "")}</dd>
        <dt>Customer</dt><dd>${esc(person.name)}</dd>
        <dt>Phone</dt><dd>${esc(person.phone || "—")}</dd>
        <dt>Email</dt><dd>${esc(person.email || "—")}</dd>
        <dt>Type</dt><dd>${esc(row.type)} · ${esc(row.payout || "")}</dd>
        <dt>Reason</dt><dd>${esc(row.reason || "—")}</dd>
        <dt>Note</dt><dd>${esc(row.note || "—")}</dd>
        <dt>Market</dt><dd>${esc(Demo.money(row.marketCents || 0))}</dd>
        <dt>Cash</dt><dd>${esc(Demo.money(row.cashCents || 0))}</dd>
        <dt>Previous</dt><dd>${esc(Demo.money(row.previousCents || 0))}</dd>
        <dt>Resulting</dt><dd>${esc(Demo.money(row.resultingCents || 0))}</dd>
      </dl>
      ${(row.items || []).length ? itemTable(row.items) : ""}
      ${photos.length ? `<div class="photos">${photos.map((photo) => photoFig(photo, false)).join("")}</div>` : `<p class="muted">No photos kept. Prototype photos are not permanently saved.</p>`}
      <div class="actions no-print">
        <button type="button" class="ghost" id="printReceipt">Print</button>
        <button type="button" class="ghost" id="pdfReceipt">Download PDF</button>
        <button type="button" class="go" id="closeReceipt">Close</button>
      </div>
    </dialog>`;
  }

  function customerOptions(selected) {
    return book.state.customers.map((person) => `<option value="${esc(person.id)}" ${person.id === selected ? "selected" : ""}>${esc(person.name)}</option>`).join("");
  }

  function readCard(bulk) {
    const name = bulk ? "Bulk collection" : value("cardName");
    const qty = Math.max(1, Demo.cents(value("cardQty")) || 1);
    const market = dollars(value("cardMarket"));
    if (!name || !market) return null;
    return {
      name,
      set: bulk ? "" : value("cardSet"),
      number: bulk ? "" : value("cardNo"),
      printing: bulk ? "Bulk" : value("cardPrint"),
      language: value("cardLang") || "EN",
      condition: value("cardCond") || "NM",
      qty,
      marketCents: market
    };
  }

  function value(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }

  function addPhotos(files, label) {
    Array.from(files || []).forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      ui.tradePhotos.push({
        id: "p-" + Math.random().toString(36).slice(2, 8),
        label: label || "Front",
        name: file.name,
        url: URL.createObjectURL(file)
      });
    });
  }

  function fail(message) {
    ui.notice = message;
    ui.tone = "bad";
    paint();
  }

  function say(message) {
    ui.notice = message;
    ui.tone = "ok";
    paint();
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    const row = event.target.closest("tr[data-who]");
    if (row && !button) {
      ui.customerId = row.dataset.who;
      ui.tradeCustomer = row.dataset.who;
      ui.notice = "";
      paint();
      return;
    }
    if (!button) return;
    if (button.dataset.go) {
      ui.route = button.dataset.go;
      ui.notice = "";
      location.hash = ui.route;
      paint();
      return;
    }
    if (button.dataset.who) {
      ui.customerId = button.dataset.who;
      paint();
      return;
    }
    if (button.dataset.payout) {
      ui.tradePayout = button.dataset.payout;
      ui.notice = "";
      paint();
      return;
    }
    if (button.dataset.dir) {
      ui.creditDir = button.dataset.dir;
      paint();
      return;
    }
    if (button.dataset.preset) {
      const box = document.getElementById("creditAmt");
      if (box) box.value = button.dataset.preset + ".00";
      previewCredit();
      return;
    }
    if (button.dataset.dropItem != null) {
      ui.tradeItems.splice(Number(button.dataset.dropItem), 1);
      paint();
      return;
    }
    if (button.dataset.dropPhoto) {
      const photo = ui.tradePhotos.find((item) => item.id === button.dataset.dropPhoto);
      if (photo) URL.revokeObjectURL(photo.url);
      ui.tradePhotos = ui.tradePhotos.filter((item) => item.id !== button.dataset.dropPhoto);
      paint();
      return;
    }
    if (button.dataset.receipt) {
      ui.txnId = button.dataset.receipt;
      paint();
      return;
    }
    if (button.id === "closeReceipt") {
      ui.txnId = "";
      paint();
      return;
    }
    if (button.id === "printReceipt") {
      window.print();
      return;
    }
    if (button.id === "pdfReceipt") {
      const row = book.state.txns.find((item) => item.id === ui.txnId);
      if (!row) return;
      const pdf = Demo.buildPdf(book.receiptLines(row));
      const blob = new Blob([pdf], { type: "application/pdf" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = row.ref + ".pdf";
      link.click();
      return;
    }
    if (button.id === "addCustomer") {
      const made = book.addCustomer({ name: value("newName"), phone: value("newPhone"), email: value("newEmail") });
      if (made.error) return fail(made.error);
      ui.tradeCustomer = made.customer.id;
      ui.customerId = made.customer.id;
      say("Sample customer added in this browser only.");
      return;
    }
    if (button.id === "addCard" || button.id === "addBulk") {
      const card = readCard(button.id === "addBulk");
      if (!card) return fail("Add a name and a market value.");
      ui.tradeItems.push(card);
      ui.notice = "";
      paint();
      return;
    }
    if (button.id === "savePct") {
      book.updateSettings({ cashPct: value("cashPct"), creditPct: value("creditPct") });
      ui.notice = "";
      paint();
      return;
    }
    if (button.id === "tradeReview") {
      if (!ui.tradeItems.length) return fail("Add a card or a bulk lot.");
      ui.tradeCustomer = value("tradeWho") || ui.tradeCustomer;
      ui.tradeNote = value("tradeNote");
      ui.tradeStep = "review";
      ui.notice = "";
      paint();
      return;
    }
    if (button.id === "tradeBack") {
      ui.tradeStep = "build";
      paint();
      return;
    }
    if (button.id === "tradeDone") {
      book.updateSettings({ cashPct: book.state.settings.cashPct, creditPct: book.state.settings.creditPct });
      const result = book.postTrade({
        customerId: ui.tradeCustomer,
        payout: ui.tradePayout,
        items: ui.tradeItems,
        note: ui.tradeNote
      });
      if (result.error) return fail(result.error);
      if (ui.tradePhotos.length) photoBin.set(result.txn.id, ui.tradePhotos.slice());
      ui.tradeItems = [];
      ui.tradePhotos = [];
      ui.tradeStep = "build";
      ui.txnId = result.txn.id;
      say("Demo trade saved in this browser. The live credit book was not changed.");
      return;
    }
    if (button.id === "postCredit") {
      const result = book.postCredit({
        customerId: ui.customerId,
        direction: ui.creditDir,
        amountCents: dollars(value("creditAmt")),
        reason: value("creditReason"),
        note: value("creditNote")
      });
      if (result.error) return fail(result.error);
      ui.txnId = result.txn.id;
      say("Demo credit saved in this browser. The live credit book was not changed.");
      return;
    }
    if (button.id === "postPrizes") {
      if (!window.confirm("Post these prizes to the demo ledger only? The live book is not changed.")) return;
      const made = [];
      ui.prizes.forEach((row, index) => {
        const who = document.querySelector(`[data-prize-who="${index}"]`);
        const amt = document.querySelector(`[data-prize-amt="${index}"]`);
        row.customerId = who ? who.value : row.customerId;
        row.amount = amt ? amt.value : row.amount;
        const result = book.postPrize({
          customerId: row.customerId,
          amountCents: dollars(row.amount),
          note: "Demo place " + row.place
        });
        if (result.txn) made.push(result.txn.ref);
      });
      if (!made.length) return fail("Enter a prize amount.");
      say("Demo prizes " + made.join(", ") + ". Live Award was not used.");
      return;
    }
    if (button.id === "saveSettings") {
      book.updateSettings({ cashPct: value("setCash"), creditPct: value("setCredit"), employee: value("setEmployee") });
      say("Demo settings saved in this browser.");
      return;
    }
    if (button.id === "resetDemo") {
      if (!window.confirm("Reset the sample customers and demo transactions in this browser?")) return;
      book.reset();
      photoBin.clear();
      ui.tradeItems = [];
      ui.tradePhotos = [];
      ui.txnId = "";
      say("Sample data restored. The live book was not changed.");
    }
  });

  root.addEventListener("change", (event) => {
    const target = event.target;
    if (target.id === "tradeWho") ui.tradeCustomer = target.value;
    if (target.id === "txnType" || target.id === "txnFrom" || target.id === "txnTo") {
      if (target.id === "txnType") ui.type = target.value;
      if (target.id === "txnFrom") ui.txnFrom = target.value;
      if (target.id === "txnTo") ui.txnTo = target.value;
      paint("findTxn");
    }
    if (target.id === "photoCam" || target.id === "photoFile") {
      addPhotos(target.files, value("photoLabel"));
      say("Photo preview only. It is not uploaded.");
    }
  });

  root.addEventListener("input", (event) => {
    const target = event.target;
    if (target.id === "findCustomer") {
      ui.q = target.value;
      paint("findCustomer");
    }
    if (target.id === "findTxn") {
      ui.txnQ = target.value;
      paint("findTxn");
    }
    if (target.id === "creditAmt") previewCredit();
  });

  function previewCredit() {
    const el = document.getElementById("creditPreview");
    if (!el) return;
    const life = book.lifetime(ui.customerId);
    const amount = dollars(value("creditAmt"));
    const delta = ui.creditDir === "redeem" ? -amount : amount;
    const next = life.balance + delta;
    el.textContent = next < 0
      ? "That is more than the demo balance."
      : "Previous " + Demo.money(life.balance) + " → resulting " + Demo.money(next);
  }

  window.addEventListener("hashchange", () => {
    ui.route = routeFromHash();
    ui.notice = "";
    paint();
  });

  paint();
})();
