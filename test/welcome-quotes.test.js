const test = require("node:test");
const assert = require("node:assert/strict");
const Q = require("../welcome-quotes.js");

/* عبارة اليوم في شاشة الترحيب: مكتبة ثابتة، يوم الرياض، بلا تكرار داخل الدورة. */

test("المكتبة 365 عبارة مختلفة، قصيرة، بلا نسبة إلى أشخاص", () => {
  assert.equal(Q.LIST.length, 365);
  assert.equal(new Set(Q.LIST).size, 365, "لا عبارة مكرّرة");
  for (const s of Q.LIST) {
    assert.ok(typeof s === "string" && s.trim() === s && s.length > 0);
    assert.ok(s.length <= 60, `عبارة أطول من اللازم: ${s}`);
    assert.ok(!/[—–]\s*\S|قال|يقول/.test(s), `عبارة منسوبة: ${s}`);
  }
});

test("دورة كاملة من 365 يومًا متتاليًا تمرّ على كل العبارات مرّة واحدة", () => {
  const start = Date.UTC(2026, 11, 13, 9);
  const seen = new Set();
  for (let d = 0; d < 365; d++) seen.add(Q.forDate(start + d * 864e5));
  assert.equal(seen.size, 365);
  /* اليوم 366 يعيد بداية الدورة بالترتيب نفسه. */
  assert.equal(Q.forDate(start + 365 * 864e5), Q.forDate(start));
});

test("العبارة تتبدّل عند منتصف الليل بتوقيت الرياض لا UTC ولا توقيت الجهاز", () => {
  /* 21:00Z = 00:00 في الرياض */
  const before = Q.forDate(new Date("2026-12-13T20:59:59Z"));
  const after = Q.forDate(new Date("2026-12-13T21:00:00Z"));
  assert.notEqual(before, after);
  /* طوال يوم الرياض الواحد العبارة ثابتة — دخول وخروج متكرّر لا يغيّرها. */
  assert.equal(Q.forDate(new Date("2026-12-13T21:00:00Z")), Q.forDate(new Date("2026-12-14T20:59:59Z")));
  assert.equal(Q.forDate(new Date("2026-12-14T03:00:00Z")), Q.forDate(new Date("2026-12-14T18:30:00Z")));
});

test("يوم الارتكاز يبدأ بالعبارة الأولى، والتواريخ السابقة له لا تكسر الفهرس", () => {
  assert.equal(Q.indexFor(new Date("2025-12-31T21:00:00Z")), 0);
  const i = Q.indexFor(new Date("2020-06-01T12:00:00Z"));
  assert.ok(i >= 0 && i < 365);
});

test("لحظة غير صالحة تعود إلى ساعة الجهاز بدل أن ترمي", () => {
  assert.equal(Q.forDate(new Date("x")), Q.forDate(Date.now()));
  assert.equal(Q.forDate(undefined), Q.forDate(Date.now()));
});
