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

test("وقت الخادم: ترويسة Date تحدّد اليوم بتوقيت الرياض، وغيابها يعود إلى الجهاز", () => {
  const ms = Q.fromServerDate("Sun, 13 Dec 2026 21:30:00 GMT");   /* 00:30 الرياض، 14 ديسمبر */
  assert.equal(ms, Date.UTC(2026, 11, 13, 21, 30));
  assert.equal(Q.forDate(ms), Q.forDate(new Date("2026-12-14T09:00:00Z")));
  assert.notEqual(Q.forDate(ms), Q.forDate(new Date("2026-12-13T09:00:00Z")));
  for (const bad of [null, undefined, "", "  ", "not a date", 42]) assert.ok(Number.isNaN(Q.fromServerDate(bad)));
  assert.equal(Q.forDate(Q.fromServerDate(null)), Q.forDate(Date.now()));
});

test("ساعة الرياض للتحية من مصدر الوقت نفسه", () => {
  assert.equal(Q.riyadhHour(Date.UTC(2026, 11, 13, 0, 59)), 3);
  assert.equal(Q.riyadhHour(Date.UTC(2026, 11, 13, 9, 0)), 12);
  assert.equal(Q.riyadhHour(Date.UTC(2026, 11, 13, 21, 0)), 0);
});

/* الربط بشاشة الترحيب الفعلية. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ROOT = path.join(__dirname, "..");

test("app-shell يحمّل المكتبة قبل welcome.js ويمرّر ترويسة Date من ردّ الخادم", () => {
  const html = fs.readFileSync(path.join(ROOT, "app-shell.html"), "utf8");
  const qi = html.indexOf('src="/welcome-quotes.js');
  const wi = html.indexOf('src="/welcome.js');
  assert.ok(qi > 0 && wi > qi, "welcome-quotes.js قبل welcome.js");
  assert.match(html, /Welcome\.show\(j\.user,\s*r\.headers\.get\("Date"\)\)/);
  assert.match(html, /id="welcomeQuote"/);
  /* السطر الترحيبي باقٍ أسفل العبارة. */
  assert.ok(html.indexOf('id="welcomeQuoteRow"') < html.indexOf('class="welcome-sub"'));
});

test("التحية بتوقيت الرياض لا بتوقيت الجهاز", () => {
  const ctx = {
    WelcomeQuotes: Q,
    document: {
      readyState: "complete",
      documentElement: { classList: { contains: () => false, remove() {} } },
      getElementById: () => null,
    },
    sessionStorage: { getItem: () => null, removeItem() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "welcome.js"), "utf8") + "\nthis.W = Welcome;", ctx);
  assert.equal(ctx.W.greetingFor(Date.UTC(2026, 11, 13, 1, 0)), "صباح الخير");   /* 04:00 الرياض */
  assert.equal(ctx.W.greetingFor(Date.UTC(2026, 11, 13, 0, 59)), "مساء الخير");  /* 03:59 الرياض */
  assert.equal(ctx.W.greetingFor(Date.UTC(2026, 11, 13, 8, 59)), "صباح الخير");  /* 11:59 الرياض */
  assert.equal(ctx.W.greetingFor(Date.UTC(2026, 11, 13, 9, 0)), "مساء الخير");   /* 12:00 الرياض */
});
