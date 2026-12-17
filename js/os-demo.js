/* Toxic Slabs retail OS prototype.
   Isolated demonstration ledger. It does not read or write the tournament
   credit book, Railway, or 2gether.

   Future 2gether seams (do not implement until engineering approval):
   - customers -> CRM contacts
   - txns / balances -> one ledger, replacing both this demo and PUT /api/book
   - market values -> approved catalog or price source
   - photos -> approved object storage (never a third-party upload from this file)
   - employee -> staff identity
   - prize batch -> the desk Award action, once there is a single ledger
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GauntletDemo = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STORAGE_KEY = "gauntlet-os-demo-v1";

  function memoryStorage() {
    const data = new Map();
    return {
      getItem(key) { return data.has(key) ? data.get(key) : null; },
      setItem(key, value) { data.set(key, String(value)); },
      removeItem(key) { data.delete(key); }
    };
  }

  function clampPct(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function cents(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.round(n));
  }

  function money(centsValue) {
    const neg = centsValue < 0;
    const text = "$" + (Math.abs(centsValue) / 100).toFixed(2);
    return neg ? "-" + text : text;
  }

  function quoteOffer(marketCents, settings) {
    const market = cents(marketCents);
    const cashPct = clampPct(settings && settings.cashPct);
    const creditPct = clampPct(settings && settings.creditPct);
    const cashOffer = Math.round(market * cashPct / 100);
    const creditOffer = Math.round(market * creditPct / 100);
    const mixedCash = Math.min(cashOffer, creditOffer);
    const mixedCredit = Math.max(0, creditOffer - mixedCash);
    return {
      marketCents: market,
      cashPct,
      creditPct,
      cashCents: cashOffer,
      creditCents: creditOffer,
      mixedCashCents: mixedCash,
      mixedCreditCents: mixedCredit
    };
  }

  function sumMarket(items) {
    return (items || []).reduce((sum, item) => sum + cents(item.marketCents) * Math.max(1, cents(item.qty) || 1), 0);
  }

  function seed() {
    const now = Date.UTC(2026, 11, 16, 18, 0, 0);
    const customers = [
      { id: "c-kai", name: "Sample Kai", phone: "555-010-1001", email: "kai.sample@example.com", sample: true, participation: [{ event: "Sample Wednesday", record: "2-1", place: 4, note: "Sample row. Not the live event." }] },
      { id: "c-ren", name: "Sample Ren", phone: "555-010-1002", email: "ren.sample@example.com", sample: true, participation: [{ event: "Sample Wednesday", record: "3-0", place: 1, note: "Sample row. Not the live event." }] },
      { id: "c-mio", name: "Sample Mio", phone: "555-010-1003", email: "mio.sample@example.com", sample: true, participation: [] },
      { id: "c-jules", name: "Sample Jules", phone: "555-010-1004", email: "jules.sample@example.com", sample: true, participation: [{ event: "Sample Thursday", record: "1-2", place: 6, note: "Sample row. Not the live event." }] }
    ];
    const txns = [
      txn({ id: "t1", ref: "TG-DEMO-1001", at: now, type: "trade-in", customerId: "c-kai", employee: "Counter", payout: "credit", marketCents: 10000, cashCents: 0, creditDelta: 7000, reason: "Trade-in", note: "Sample lot", items: [item("Nami", "OP-01", "016", "Alternate art", "EN", "NM", 1, 10000)] }),
      txn({ id: "t2", ref: "TG-DEMO-1002", at: now + 3600000, type: "redeem", customerId: "c-kai", employee: "Counter", payout: "credit", marketCents: 0, cashCents: 0, creditDelta: -2000, reason: "Singles", note: "Sample redeem", items: [] }),
      txn({ id: "t3", ref: "TG-DEMO-1003", at: now + 7200000, type: "prize", customerId: "c-ren", employee: "Counter", payout: "credit", marketCents: 0, cashCents: 0, creditDelta: 3000, reason: "Tournament prize", note: "Sample 2nd place", items: [] }),
      txn({ id: "t4", ref: "TG-DEMO-1004", at: now + 10800000, type: "trade-in", customerId: "c-mio", employee: "Counter", payout: "cash", marketCents: 4000, cashCents: 2000, creditDelta: 0, reason: "Trade-in", note: "Sample cash", items: [item("Bulk collection", "", "", "", "EN", "MP", 40, 100)] }),
      txn({ id: "t5", ref: "TG-DEMO-1005", at: now + 14400000, type: "adjust", customerId: "c-mio", employee: "Counter", payout: "credit", marketCents: 0, cashCents: 0, creditDelta: 500, reason: "Goodwill", note: "Sample adjustment", items: [] }),
      txn({ id: "t6", ref: "TG-DEMO-1006", at: now + 18000000, type: "issue", customerId: "c-jules", employee: "Counter", payout: "credit", marketCents: 0, cashCents: 0, creditDelta: 1000, reason: "Prize correction", note: "Sample issue", items: [] })
    ];
    stampBalances(txns);
    return {
      version: 1,
      settings: { cashPct: 50, creditPct: 70, employee: "Counter" },
      customers,
      txns,
      seq: 1006
    };
  }

  function item(name, setName, number, printing, language, condition, qty, marketEach) {
    return {
      name, set: setName, number, printing, language, condition,
      qty: qty, marketCents: marketEach
    };
  }

  function txn(row) {
    return Object.assign({
      items: [], note: "", reason: "", payout: "credit",
      marketCents: 0, cashCents: 0, creditDelta: 0,
      previousCents: 0, resultingCents: 0
    }, row);
  }

  function stampBalances(txns) {
    const bal = {};
    txns.slice().sort((a, b) => a.at - b.at).forEach((row) => {
      const prev = bal[row.customerId] || 0;
      row.previousCents = prev;
      row.resultingCents = prev + row.creditDelta;
      bal[row.customerId] = row.resultingCents;
    });
  }

  function createDemo(storage) {
    const store = storage || memoryStorage();
    let state = read();

    function read() {
      try {
        const raw = store.getItem(STORAGE_KEY);
        if (!raw) return seed();
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.customers) || !Array.isArray(parsed.txns)) return seed();
        return parsed;
      } catch (err) {
        return seed();
      }
    }

    function save() {
      store.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function balanceOf(customerId) {
      return state.txns.reduce((sum, row) => row.customerId === customerId ? sum + row.creditDelta : sum, 0);
    }

    function lifetime(customerId) {
      let issued = 0;
      let redeemed = 0;
      state.txns.forEach((row) => {
        if (row.customerId !== customerId) return;
        if (row.creditDelta > 0) issued += row.creditDelta;
        if (row.type === "redeem" && row.creditDelta < 0) redeemed += -row.creditDelta;
      });
      return { issued, redeemed, balance: balanceOf(customerId) };
    }

    function nextRef() {
      state.seq += 1;
      return "TG-DEMO-" + state.seq;
    }

    function addCustomer(input) {
      const name = String(input.name || "").trim().replace(/\s+/g, " ");
      if (!name) return { error: "Type a name." };
      const row = {
        id: "c-" + Math.random().toString(36).slice(2, 8),
        name,
        phone: String(input.phone || "").trim(),
        email: String(input.email || "").trim(),
        sample: true,
        participation: []
      };
      state.customers.push(row);
      save();
      return { customer: row };
    }

    function post(row) {
      if (!state.customers.some((person) => person.id === row.customerId)) return { error: "Choose a customer." };
      const previous = balanceOf(row.customerId);
      const delta = row.creditDelta;
      if (previous + delta < 0) return { error: "That is more than the demo balance." };
      const saved = txn(Object.assign({}, row, {
        id: "t-" + Math.random().toString(36).slice(2, 8),
        ref: nextRef(),
        at: row.at || Date.now(),
        previousCents: previous,
        resultingCents: previous + delta
      }));
      state.txns.push(saved);
      save();
      return { txn: saved };
    }

    function postTrade(input) {
      const items = (input.items || []).map((raw) => ({
        name: String(raw.name || "").trim(),
        set: String(raw.set || "").trim(),
        number: String(raw.number || "").trim(),
        printing: String(raw.printing || "").trim(),
        language: String(raw.language || "").trim(),
        condition: String(raw.condition || "").trim(),
        qty: Math.max(1, cents(raw.qty) || 1),
        marketCents: cents(raw.marketCents)
      })).filter((raw) => raw.name);
      if (!input.customerId) return { error: "Choose a customer." };
      if (!items.length) return { error: "Add a card or a bulk lot." };
      const payout = input.payout === "cash" || input.payout === "mixed" ? input.payout : "credit";
      const quote = quoteOffer(sumMarket(items), state.settings);
      let cashCents = 0;
      let creditDelta = 0;
      if (payout === "cash") cashCents = quote.cashCents;
      else if (payout === "credit") creditDelta = quote.creditCents;
      else {
        cashCents = quote.mixedCashCents;
        creditDelta = quote.mixedCreditCents;
      }
      return post({
        type: "trade-in",
        customerId: input.customerId,
        employee: state.settings.employee || "Counter",
        payout,
        marketCents: quote.marketCents,
        cashCents,
        creditDelta,
        reason: "Trade-in",
        note: String(input.note || "").trim(),
        items
      });
    }

    function postCredit(input) {
      const amount = cents(input.amountCents);
      if (!input.customerId) return { error: "Choose a customer." };
      if (!amount) return { error: "Enter an amount." };
      const issue = input.direction !== "redeem";
      const type = issue ? (String(input.reason || "").trim() === "Adjustment" ? "adjust" : "issue") : "redeem";
      return post({
        type,
        customerId: input.customerId,
        employee: state.settings.employee || "Counter",
        payout: "credit",
        cashCents: 0,
        creditDelta: issue ? amount : -amount,
        reason: String(input.reason || (issue ? "Adjustment" : "Redeem")).trim(),
        note: String(input.note || "").trim(),
        items: []
      });
    }

    function postPrize(input) {
      const amount = cents(input.amountCents);
      if (!input.customerId || !amount) return { error: "A prize needs a customer and an amount." };
      return post({
        type: "prize",
        customerId: input.customerId,
        employee: state.settings.employee || "Counter",
        payout: "credit",
        creditDelta: amount,
        reason: "Tournament prize",
        note: String(input.note || "").trim(),
        items: []
      });
    }

    function updateSettings(next) {
      state.settings = {
        cashPct: clampPct(next.cashPct != null ? next.cashPct : state.settings.cashPct),
        creditPct: clampPct(next.creditPct != null ? next.creditPct : state.settings.creditPct),
        employee: String(next.employee != null ? next.employee : state.settings.employee || "Counter").trim() || "Counter"
      };
      save();
      return state.settings;
    }

    function filterTxns(query) {
      const q = String(query && query.q || "").trim().toLowerCase();
      const type = query && query.type || "all";
      const from = query && query.from ? Number(query.from) : null;
      const to = query && query.to ? Number(query.to) : null;
      return state.txns.filter((row) => {
        if (type && type !== "all" && row.type !== type) return false;
        if (from != null && Number.isFinite(from) && row.at < from) return false;
        if (to != null && Number.isFinite(to) && row.at > to) return false;
        if (!q) return true;
        const customer = state.customers.find((person) => person.id === row.customerId);
        const hay = [row.ref, customer && customer.name, customer && customer.phone, customer && customer.email].join(" ").toLowerCase();
        return hay.includes(q);
      }).sort((a, b) => b.at - a.at);
    }

    function outstanding() {
      return state.customers.reduce((sum, person) => {
        const bal = balanceOf(person.id);
        return bal > 0 ? sum + bal : sum;
      }, 0);
    }

    function reset() {
      state = seed();
      save();
      return state;
    }

    function receiptLines(row) {
      const customer = state.customers.find((person) => person.id === row.customerId) || { name: "Customer" };
      const when = new Date(row.at);
      const lines = [
        "TOXIC SLABS",
        "Demo receipt  |  not the live book",
        row.ref,
        when.toLocaleString(),
        "Employee: " + (row.employee || "Counter"),
        "Customer: " + customer.name,
        customer.phone ? "Phone: " + customer.phone : "",
        customer.email ? "Email: " + customer.email : "",
        "Type: " + row.type + "  |  " + (row.payout || ""),
        "Reason: " + (row.reason || ""),
        row.note ? "Note: " + row.note : ""
      ];
      (row.items || []).forEach((card) => {
        lines.push(card.qty + " x " + card.name + " " + [card.set, card.number, card.printing, card.language, card.condition].filter(Boolean).join(" ") + "  " + money(card.marketCents) + " ea");
      });
      lines.push("Market: " + money(row.marketCents || 0));
      lines.push("Cash: " + money(row.cashCents || 0));
      lines.push("Credit change: " + money(row.creditDelta || 0));
      lines.push("Previous balance: " + money(row.previousCents || 0));
      lines.push("Resulting balance: " + money(row.resultingCents || 0));
      lines.push("Prototype photos are not saved on this receipt file.");
      return lines.filter((line) => line !== "");
    }

    save();
    return {
      get state() { return state; },
      balanceOf,
      lifetime,
      outstanding,
      addCustomer,
      postTrade,
      postCredit,
      postPrize,
      updateSettings,
      filterTxns,
      reset,
      receiptLines,
      customer(id) { return state.customers.find((person) => person.id === id) || null; }
    };
  }

  function buildPdf(lines) {
    const safe = (lines || []).map((line) => String(line).replace(/[^\x20-\x7E]/g, "?"));
    const commands = ["BT", "/F1 9 Tf", "48 760 Td", "12 TL"];
    const shown = safe.slice(0, 52);
    shown.forEach((line, index) => {
      const text = line.slice(0, 95).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
      commands.push("(" + text + ") Tj");
      if (index < shown.length - 1) commands.push("T*");
    });
    commands.push("ET");
    const stream = commands.join("\n");
    const objects = [
      "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
      "2 0 obj<< /Type /Pages /Count 1 /Kids [3 0 R] >>endobj\n",
      "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n",
      "4 0 obj<< /Length " + stream.length + " >>stream\n" + stream + "\nendstream\nendobj\n",
      "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n"
    ];
    let body = "%PDF-1.4\n";
    const xref = [0];
    objects.forEach((obj) => {
      xref.push(body.length);
      body += obj;
    });
    const xrefPos = body.length;
    body += "xref\n0 " + xref.length + "\n";
    body += "0000000000 65535 f \n";
    for (let i = 1; i < xref.length; i += 1) {
      body += String(xref[i]).padStart(10, "0") + " 00000 n \n";
    }
    body += "trailer<< /Size " + xref.length + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF";
    return body;
  }

  return {
    STORAGE_KEY,
    memoryStorage,
    createDemo,
    quoteOffer,
    sumMarket,
    money,
    cents,
    clampPct,
    buildPdf,
    seed
  };
});
