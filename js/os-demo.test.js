const test = require("node:test");
const assert = require("node:assert/strict");
const demo = require("./os-demo.js");

test("sample book balances stay inside the demo ledger", () => {
  const book = demo.createDemo(demo.memoryStorage());
  assert.equal(book.balanceOf("c-kai"), 5000);
  assert.equal(book.balanceOf("c-ren"), 3000);
  assert.equal(book.balanceOf("c-mio"), 500);
  assert.equal(book.balanceOf("c-jules"), 1000);
  assert.equal(book.outstanding(), 9500);
  assert.equal(book.lifetime("c-kai").issued, 7000);
  assert.equal(book.lifetime("c-kai").redeemed, 2000);
});

test("offers use the cash and credit percentages", () => {
  const quote = demo.quoteOffer(10000, { cashPct: 50, creditPct: 70 });
  assert.equal(quote.cashCents, 5000);
  assert.equal(quote.creditCents, 7000);
  assert.equal(quote.mixedCashCents, 5000);
  assert.equal(quote.mixedCreditCents, 2000);
});

test("a trade posts credit without dropping the balance below zero on redeem", () => {
  const book = demo.createDemo(demo.memoryStorage());
  const traded = book.postTrade({
    customerId: "c-jules",
    payout: "credit",
    items: [{ name: "Zoro", set: "OP-01", number: "025", printing: "Regular", language: "EN", condition: "LP", qty: 1, marketCents: 2000 }]
  });
  assert.equal(traded.error, undefined);
  assert.equal(traded.txn.creditDelta, 1400);
  assert.equal(traded.txn.previousCents, 1000);
  assert.equal(traded.txn.resultingCents, 2400);
  assert.equal(traded.txn.ref.startsWith("TG-DEMO-"), true);
  const tooMuch = book.postCredit({ customerId: "c-jules", direction: "redeem", amountCents: 999999, reason: "Singles" });
  assert.equal(tooMuch.error, "That is more than the demo balance.");
  assert.equal(book.balanceOf("c-jules"), 2400);
});

test("a date window and an adjustment stay on the demo ledger", () => {
  const book = demo.createDemo(demo.memoryStorage());
  const start = Date.UTC(2026, 11, 16, 0, 0, 0);
  const end = Date.UTC(2026, 11, 16, 23, 59, 59, 999);
  assert.equal(book.filterTxns({ from: start, to: end }).length, 6);
  assert.equal(book.filterTxns({ from: end + 1 }).length, 0);
  const adj = book.postCredit({ customerId: "c-kai", direction: "issue", amountCents: 100, reason: "Adjustment" });
  assert.equal(adj.txn.type, "adjust");
  assert.equal(book.filterTxns({ type: "adjust" }).some((row) => row.ref === adj.txn.ref), true);
  assert.equal(book.balanceOf("c-kai"), 5100);
});

test("search finds a reference and ignores other types", () => {
  const book = demo.createDemo(demo.memoryStorage());
  const hits = book.filterTxns({ q: "TG-DEMO-1003", type: "prize" });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].customerId, "c-ren");
  assert.equal(book.filterTxns({ q: "TG-DEMO-1003", type: "redeem" }).length, 0);
});

test("the demo receipt pdf does not claim the live book", () => {
  const book = demo.createDemo(demo.memoryStorage());
  const row = book.state.txns[0];
  const lines = book.receiptLines(row);
  assert.equal(lines[1], "Demo receipt  |  not the live book");
  assert.ok(lines.some((line) => line.startsWith("Previous balance:")));
  assert.ok(lines.some((line) => line.startsWith("Resulting balance:")));
  const pdf = demo.buildPdf(lines);
  assert.equal(pdf.startsWith("%PDF-1.4"), true);
  assert.equal(pdf.includes("TG-DEMO-1001"), true);
  assert.equal(pdf.includes("data:image"), false);
  assert.equal(JSON.stringify(book.state).includes("data:image"), false);
});
