const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

/* قسم «رحلات الموظفين» في الصفحة الرئيسية (home-travel.js).
   الجزء الأول منطق اللمحة باليوم ثابتًا. الجزء الثاني المتصفّح: الصفحة
   الرئيسية الحقيقية (app-shell.html بكل سكربتاتها) مع API مُحاكى — يُتخطّى
   بلا فشل إن لم يتوفّر Playwright. لقطات الشاشة فقط إن عُيِّن
   HOME_TRAVEL_SHOTS=<مجلد>. ⛔ كل الأسماء والأرقام مُختلَقة. */
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const T = require("../staff-travel-status.js");
const H = require("../home-travel.js");

const TODAY = "2026-10-28";
const d = (n, base) => {
  const [y, m, dd] = (base || TODAY).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
};
let seq = 0;
const trip = (staffId, s, e, extra, base) => ({ id: String(++seq), staffId, startDate: d(s, base), endDate: d(e, base),
  visaExpiryDate: d(e + 20, base), returnConfirmedAt: null, ...extra });
const PEOPLE = [
  { staffId: "1", key: "staff:1", source: "droua", number: "D-101", name: "سامي ناصر العمري", job: "مهندس", department: "المشاريع" },
  { staffId: "2", key: "ajeer:902", source: "ajeer", number: "902", name: "حمد علي الفارس", job: "سائق" },
  { staffId: "3", key: "staff:3", source: "droua", number: "D-103", name: "وليد صالح الراشد", job: "محاسب" },
  { staffId: "4", key: "staff:4", source: "droua", number: "D-104", name: "رائد فيصل الكناني" },
  { staffId: "5", key: "staff:5", source: "droua", number: "D-105", name: "زياد ماهر الحمدان" },
  { staffId: "6", key: "staff:6", source: "droua", number: "D-106", name: "نايف خالد الصقري" },
  { staffId: "7", key: "ajeer:907", source: "ajeer", number: "907", name: "مازن سعد الهلالي" },
  { staffId: "8", key: "staff:8", source: "droua", number: "D-108", name: "عادل منصور الجابر" },
];
/* كل حالة ممثَّلة، وأكثر من ست بطاقات مؤهّلة لاختبار الحدّ. */
function fixtureTrips(base) {
  return [
    trip("1", -3, 9, { destination: "القاهرة", visaType: "زيارة", visaNumber: "VX12345678", notes: "مهمة عمل" }, base), // مسافر
    trip("2", 4, 12, {}, base),                                    // قريب السفر
    trip("3", -12, -2, {}, base),                                  // بانتظار تأكيد العودة
    trip("4", 25, 40, {}, base),                                   // مجدولة
    trip("5", -20, -3, { returnConfirmedAt: "2026-10-01T00:00:00Z" }, base), // عاد حديثًا
    trip("6", -60, -30, { returnConfirmedAt: "2026-10-01T00:00:00Z" }, base), // عاد قديمًا — خارج اللمحة
    trip("7", -1, 2, { visaExpiryDate: d(1, base) }, base),        // مسافر، التأشيرة قبل العودة
    trip("8", 2, 6, {}, base),                                     // قريب السفر
  ];
}

/* ─── المنطق ─── */
test("النصّ الزمني لكل حالة", () => {
  const st = (t) => T.tripStatus(t, TODAY);
  assert.equal(H.timeText(st(trip("x", 6, 10))), "يسافر بعد 6 أيام");
  assert.equal(H.timeText(st(trip("x", 0, 10))), "متبقي 10 أيام");
  assert.equal(H.timeText(st(trip("x", 30, 40))), "يسافر بعد 30 يوم");
  assert.equal(H.timeText(st(trip("x", -3, 12))), "متبقي 12 يوم");
  assert.equal(H.timeText(st(trip("x", -3, 0))), "يعود اليوم");
  assert.equal(H.timeText(st(trip("x", -9, -4))), "انتهت الرحلة منذ 4 أيام");
  assert.equal(H.timeText(st(trip("x", -9, -2, { returnConfirmedAt: "z" }))), "عاد منذ يومين");
  assert.equal(H.timeText(null), "");
});

test("الترتيب: بانتظار التأكيد ← مسافر ← قريب ← مجدولة ← عائد حديثًا، والحدّ ست بطاقات", () => {
  const r = H.pick(fixtureTrips(), PEOPLE, TODAY);
  assert.deepEqual(r.shown.map((g) => g.status.key), ["overdue", "traveling", "traveling", "soon", "soon", "scheduled"]);
  assert.equal(r.shown.length, H.LIMIT);
  assert.equal(r.all.length, 8);
  assert.equal(r.more, 2, "الباقي يُشار إليه في زرّ الانتقال");
  assert.equal(r.active, 6);
  /* داخل الفئة: الأقرب تاريخًا أولًا (منطق groupByEmployee نفسه) */
  assert.deepEqual(r.shown.filter((g) => g.status.key === "soon").map((g) => g.id), ["8", "2"]);
});

test("العائد قديمًا لا يظهر في اللمحة، والعائد حديثًا يظهر إن بقي مكان", () => {
  const r = H.pick(fixtureTrips(), PEOPLE, TODAY, null, 20);
  const ids = r.shown.map((g) => g.id);
  assert.ok(ids.includes("5"), "عاد قبل 3 أيام");
  assert.ok(!ids.includes("6"), "عاد قبل 30 يومًا");
  assert.equal(r.shown[r.shown.length - 1].status.key, "returned");
});

test("لا تكرار لمنطق الحالات: الحالة والتسمية من StaffTravel نفسها", () => {
  const trips = fixtureTrips();
  const r = H.pick(trips, PEOPLE, TODAY);
  const groups = T.groupByEmployee(trips, PEOPLE, TODAY);
  for (const g of r.shown) {
    const ref = groups.find((x) => x.id === g.id);
    assert.equal(g.status.key, ref.status.key);
    assert.equal(g.status.label, ref.status.label);
  }
  const src = read("home-travel.js");
  assert.ok(!/RANK\s*=|\b(daysToStart|daysToEnd|daysSinceEnd|progress)\s*=(?!=)/.test(src), "لا حساب حالة محلّي");
});

test("عرض المزيد: الموجود فقط، ورقم التأشيرة مقنَّع", () => {
  const trips = fixtureTrips();
  const r = H.pick(trips, PEOPLE, TODAY, null, 20);
  const g1 = r.all.find((g) => g.id === "1");
  const det = H.details(g1, TODAY);
  const keys = det.rows.map(([k]) => k);
  assert.deepEqual(keys, ["انتهاء التأشيرة", "الوجهة", "نوع التأشيرة", "رقم التأشيرة", "رقم الموظف", "المهنة", "القسم"]);
  const visaNo = det.rows.find(([k]) => k === "رقم التأشيرة")[1];
  assert.ok(!visaNo.includes("VX12345678") && visaNo.includes("5678"), "مقنَّع: آخر أربعة فقط");
  assert.equal(det.notes, "مهمة عمل");
  assert.equal(det.warn, "");
  /* موظف بلا وجهة ولا نوع ولا ملاحظات: لا حقول مخترعة */
  const g4 = r.all.find((g) => g.id === "4");
  assert.deepEqual(H.details(g4, TODAY).rows.map(([k]) => k), ["انتهاء التأشيرة", "رقم الموظف"]);
  /* التأشيرة قبل العودة */
  assert.equal(H.details(r.all.find((g) => g.id === "7"), TODAY).warn, "التأشيرة تنتهي قبل موعد العودة");
  /* تأكيد العودة */
  assert.equal(H.returnState(r.all.find((g) => g.id === "3").primary, r.all.find((g) => g.id === "3").status), "غير مؤكَّدة");
  assert.match(H.returnState(r.all.find((g) => g.id === "5").primary, r.all.find((g) => g.id === "5").status), /^مؤكَّدة/);
});

test("الرئيسية: القسم تحت التذكيرات، مربوط بصلاحية staff_travel:view وبالطلب القائم", () => {
  const shell = read("app-shell.html");
  const rem = shell.indexOf('id="remindersSec"'), tr = shell.indexOf('id="travelSec"'), fin = shell.indexOf('id="finSec"');
  assert.ok(rem > 0 && tr > rem && tr < fin, "بين التذكيرات والتحليل المالي");
  assert.match(shell, /<section class="block wrap" id="travelSec" style="display:none">[\s\S]*?<h2>رحلات الموظفين<\/h2>/);
  assert.match(shell, /travelSec:"staff_travel"/);
  /* سكربت الحالات قبل اللمحة، وكلاهما قبل سكربت الصفحة */
  const a = shell.indexOf("/staff-travel-status.js"), b = shell.indexOf("/home-travel.js"), c = shell.indexOf("let DATA = [];");
  assert.ok(a > 0 && a < b && b < c);
  /* طلب واحد لـ/api/data/staff-travel يغذّي التذكيرات واللمحة */
  assert.equal((shell.match(/\/api\/data\/staff-travel"/g) || []).length, 1);
  assert.match(shell, /HomeTravel\.mount\(host,j,/);
  /* لا API ولا rewrite جديدة */
  assert.ok(!/home-travel/.test(read("vercel.json")));
  assert.ok(!/home-travel/.test(read("api/app.js")));
});

/* ─── المتصفّح ─── */
let chromium = null;
try { ({ chromium } = require("playwright")); } catch (e) { /* تخطٍّ */ }
const SKIP = !chromium && "Playwright غير متوفّر";
const SHOTS = process.env.HOME_TRAVEL_SHOTS || "";

/* شكل الملخّص المالي الذي ترسمه الرئيسية (خارج نطاق هذا الاختبار). */
const FIN = { grandTotal: 1000, avg: 500, payrollMonthly: 3000, licenseRenew: 250, sponsor: 250, iqamaRenew: 250, medical: 250,
  perEmployee: [{ name: "أ", total: 600 }, { name: "ب", total: 400 }] };
const OWNER = { id: 1, name: "مالك", email: "o@example.test", role: "owner", permissions: [] };
const custom = (perms) => ({ id: 2, name: "مستخدم", email: "u@example.test", role: "viewer", permissions: perms });

function serve() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/json" };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const rel = u.pathname === "/" ? "app-shell.html" : u.pathname === "/staff-travel.html" ? "staff-travel-shell.html" : decodeURIComponent(u.pathname.slice(1));
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

async function openPage(browser, base, user, opts = {}) {
  const ctx = await browser.newContext({ locale: "ar-SA", timezoneId: "Asia/Riyadh",
    ...(opts.device || { viewport: { width: 1280, height: 900 } }), ...(opts.reducedMotion ? { reducedMotion: "reduce" } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const can = (s) => user.role === "owner" || user.permissions.includes(s);
  const today = T.todayIso();
  const travel = { ok: true, items: fixtureTrips(today), people: PEOPLE, thresholds: T.DEFAULTS, setupRequired: false };
  const calls = [];
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/**", async (route) => {
    const p = new URL(route.request().url()).pathname;
    calls.push(p);
    if (p === "/api/auth/me") return json(route, { ok: true, user });
    if (p === "/api/auth/update-tour") return json(route, { ok: true, show: false });
    if (p === "/api/data/staff-travel") return can("staff_travel:view") ? json(route, travel) : json(route, { ok: false }, 403);
    if (p === "/api/data/settings") return json(route, { ok: true, settings: { financial_summary: FIN } });
    if (p.startsWith("/api/data/") || p.startsWith("/api/")) return json(route, { ok: true, items: [] });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.addInitScript(() => { try { sessionStorage.clear(); } catch (e) { /* */ } });
  await page.goto(`${base}/`);
  if (can("staff_travel:view")) await page.waitForSelector("#homeTravel .ht-card", { timeout: 15000 });
  else { await page.waitForLoadState("networkidle"); await page.waitForTimeout(300); }
  return { ctx, page, errors, calls };
}

const noOverflow = (page) => page.evaluate(() => {
  const d = document.documentElement;
  const sec = document.getElementById("travelSec").getBoundingClientRect();
  const cards = [...document.querySelectorAll("#homeTravel .ht-card, #homeTravel .ht-open")].map((c) => c.getBoundingClientRect());
  return { page: d.scrollWidth - d.clientWidth, secRight: sec.right - d.clientWidth, secLeft: sec.left,
    /* كل بطاقة داخل حدود القسم نفسه */
    cardsOut: cards.filter((r) => r.left < sec.left - 0.5 || r.right > sec.right + 0.5).length };
});
async function shot(page, name, full) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.getElementById("travelSec").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(300);
  if (full) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  else await page.locator("#travelSec").screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

test("رحلات الموظفين في المتصفّح", { skip: SKIP, timeout: 180000 }, async (t) => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  try {
    await t.test("1+3+6: Desktop — القسم يظهر بالصلاحية، تحت التذكيرات، ببطاقات مرتّبة", async () => {
      const { ctx, page, errors, calls } = await openPage(browser, base, OWNER);
      assert.equal(await page.$eval("#travelSec", (e) => getComputedStyle(e).display), "block");
      assert.equal(await page.$eval("#travelSec h2", (e) => e.textContent), "رحلات الموظفين");
      const order = await page.evaluate(() => [...document.querySelectorAll("main section, body > section")].map((s) => s.id).filter(Boolean));
      assert.equal(order[order.indexOf("remindersSec") + 1], "travelSec");
      const cards = await page.$$eval("#homeTravel .ht-card", (cs) => cs.map((c) => ({
        name: c.querySelector(".ht-name").textContent, src: (c.querySelector(".ht-src") || {}).textContent || "",
        chip: c.querySelector(".ht-chip").textContent, when: c.querySelector(".ht-when").textContent.trim(),
        dates: [...c.querySelectorAll(".ht-dates b")].map((b) => b.textContent), line: !!c.querySelector(".ht-line") })));
      assert.equal(cards.length, 6);
      assert.deepEqual(cards.map((c) => c.chip), ["بانتظار تأكيد العودة", "مسافر", "مسافر", "قريب السفر", "قريب السفر", "مجدولة"]);
      assert.equal(cards[0].name, "وليد صالح الراشد");
      assert.equal(cards[0].when, "انتهت الرحلة منذ يومين");
      const sami = cards.find((c) => c.name === "سامي ناصر العمري");
      assert.equal(sami.src, "ذروة");
      assert.equal(sami.when, "متبقي 9 أيام");
      assert.equal(cards.find((c) => c.name === "حمد علي الفارس").src, "أجير");
      assert.equal(cards.find((c) => c.name === "حمد علي الفارس").when, "يسافر بعد 4 أيام");
      assert.ok(cards.every((c) => c.dates.length === 2 && c.dates.every((x) => /^\d{4}\/\d{2}\/\d{2}$/.test(x)) && c.line));
      assert.match(await page.$eval("#travelIdx", (e) => e.textContent), /6 رحلات قائمة/);
      assert.match(await page.$eval("#homeTravel .ht-open", (e) => e.textContent), /فتح متابعة الرحلات\s*\+2/);
      assert.equal(await page.$eval("#homeTravel .ht-open", (e) => e.getAttribute("href")), "/staff-travel.html");
      assert.equal(calls.filter((c) => c === "/api/data/staff-travel").length, 1, "طلب واحد للتذكيرات واللمحة");
      assert.equal(await page.$eval("html", (e) => e.getAttribute("dir")), "rtl");
      const o = await noOverflow(page);
      assert.ok(o.page <= 0 && o.secRight <= 0.5 && o.secLeft >= -0.5 && o.cardsOut === 0, JSON.stringify(o));
      await shot(page, "desktop");
      assert.deepEqual(errors, []);
      await ctx.close();
    });

    await t.test("2: بلا staff_travel:view — لا قسم ولا طلب", async () => {
      const { ctx, page, errors, calls } = await openPage(browser, base, custom(["employees:view", "kpi:view"]));
      assert.equal(await page.$eval("#travelSec", (e) => getComputedStyle(e).display), "none");
      assert.equal(await page.$$eval("#homeTravel .ht-card", (c) => c.length), 0);
      assert.ok(!calls.includes("/api/data/staff-travel"), "لا يُطلب شيء أصلًا");
      assert.deepEqual(errors, []);
      await ctx.close();
    });

    await t.test("صلاحية العرض وحدها تكفي (مستخدم مخصّص)", async () => {
      const { ctx, page, errors } = await openPage(browser, base, custom(["staff_travel:view"]));
      assert.equal(await page.$eval("#travelSec", (e) => getComputedStyle(e).display), "block");
      assert.equal(await page.$$eval("#homeTravel .ht-card", (c) => c.length), 6);
      assert.deepEqual(errors, []);
      await ctx.close();
    });

    await t.test("4: عرض المزيد يوسّع البطاقة نفسها ثم «عرض أقل» يطويها", async () => {
      const { ctx, page, errors } = await openPage(browser, base, OWNER);
      const card = page.locator("#homeTravel .ht-card", { hasText: "سامي ناصر العمري" });
      const btn = card.locator(".ht-toggle");
      assert.equal(await btn.getAttribute("aria-expanded"), "false");
      assert.equal(await card.locator(".ht-more").isVisible(), false);
      const h0 = (await card.boundingBox()).height;
      await btn.click();
      assert.equal(await btn.getAttribute("aria-expanded"), "true");
      assert.match(await btn.textContent(), /عرض أقل/);
      assert.equal(await card.locator(".ht-more").isVisible(), true);
      const txt = await card.locator(".ht-more").textContent();
      for (const s of ["انتهاء التأشيرة", "الوجهة", "القاهرة", "نوع التأشيرة", "زيارة", "رقم التأشيرة", "5678", "ملاحظات", "مهمة عمل", "D-101", "المشاريع"]) assert.ok(txt.includes(s), s);
      assert.ok(!txt.includes("VX12345678"), "رقم التأشيرة كاملًا لا يظهر في اللمحة");
      assert.ok((await card.boundingBox()).height > h0 + 40, "البطاقة نفسها توسّعت");
      assert.equal(page.url(), `${base}/`, "بلا مغادرة الصفحة");
      /* بقية البطاقات لم تتوسّع */
      assert.equal(await page.$$eval("#homeTravel .ht-more:not([hidden])", (e) => e.length), 1);
      await shot(page, "desktop-expanded");
      await btn.click();
      assert.equal(await btn.getAttribute("aria-expanded"), "false");
      assert.match(await btn.textContent(), /عرض المزيد/);
      assert.equal(await card.locator(".ht-more").isVisible(), false);
      /* تحذير التأشيرة قبل العودة */
      const c7 = page.locator("#homeTravel .ht-card", { hasText: "مازن سعد الهلالي" });
      await c7.locator(".ht-toggle").click();
      assert.match(await c7.locator(".ht-more").textContent(), /التأشيرة تنتهي قبل موعد العودة/);
      assert.deepEqual(errors, []);
      await ctx.close();
    });

    await t.test("5: زرّ الانتقال — ضبابية وطائرة ونصّ، ثم صفحة الرحلات، والرجوع نظيف", async () => {
      const { ctx, page, errors } = await openPage(browser, base, OWNER);
      await page.locator("#homeTravel .ht-open").scrollIntoViewIfNeeded();
      const t0 = Date.now();
      await page.click("#homeTravel .ht-open");
      await page.waitForSelector(".ht-fly.go", { timeout: 2000 });
      const fly = await page.evaluate(() => {
        const f = document.querySelector(".ht-fly");
        return { text: f.textContent.trim(), plane: getComputedStyle(f.querySelector(".ht-fly-plane")).animationName,
          trail: getComputedStyle(f.querySelector(".ht-fly-trail")).animationName, url: location.pathname };
      });
      assert.equal(fly.text, "متابعة الرحلات");
      assert.equal(fly.plane, "ht-fly");
      assert.equal(fly.trail, "ht-trail");
      assert.equal(fly.url, "/", "لم ينتقل فورًا");
      /* التسلسل في لحظات محدّدة: نوقف الحركات ونضعها على الزمن المطلوب
         (currentTime يشمل التأخير)، فالقياس لا يتأثّر بسرعة الجهاز. */
      const at = (ms) => page.evaluate((ms) => {
        const f = document.querySelector(".ht-fly");
        for (const a of f.getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; }
        const op = (sel) => Number(getComputedStyle(f.querySelector(sel)).opacity);
        const blur = (getComputedStyle(f).backdropFilter || getComputedStyle(f).webkitBackdropFilter || "").match(/blur\(([\d.]+)px\)/);
        const tf = new DOMMatrix(getComputedStyle(f.querySelector(".ht-fly-plane")).transform);
        return { blur: blur ? Number(blur[1]) : 0, bg: Number((getComputedStyle(f).backgroundColor.match(/[\d.]+(?=\))/) || [1])[0]),
          plane: op(".ht-fly-plane"), planeX: tf.m41, title: op(".ht-fly-t") };
      }, ms);
      const p0 = await at(0), p175 = await at(175), p350 = await at(350), p780 = await at(780), p1150 = await at(1150),
        p1200 = await at(1200), p1550 = await at(1550), p1900 = await at(1900), p2150 = await at(2150);
      /* 0–350: الضبابية تتدرّج */
      assert.ok(p0.blur < 0.5 && p175.blur > 1 && p175.blur < p350.blur && p350.blur >= 7.5, JSON.stringify([p0, p175, p350]));
      assert.equal(p175.plane, 0, "لا طائرة قبل 350ms");
      assert.equal(p175.title, 0);
      /* 350–1200: الطائرة تعبر */
      assert.equal(p350.plane, 0);
      assert.ok(p780.plane > 0.9, `الطائرة ظاهرة منتصف العبور ${p780.plane}`);
      assert.ok(p780.planeX < p350.planeX && p1150.planeX < p780.planeX, "تتحرّك نحو اليسار");
      assert.equal(p1200.plane, 0, "خرجت عند 1200ms");
      assert.equal(p780.title, 0, "العبارة لا تسبق الطائرة");
      /* 1200–1900: العبارة تظهر بتلاشٍ ناعم */
      assert.equal(p1200.title, 0);
      assert.ok(p1550.title > 0.2 && p1550.title < 0.95, `منتصف الظهور ${p1550.title}`);
      assert.ok(p1900.title > 0.99, `مكتملة عند 1900ms ${p1900.title}`);
      /* 1900–2200: العبارة تختفي والغلالة تكتمل */
      assert.ok(p2150.title < 0.3, `تختفي ${p2150.title}`);
      assert.ok(p2150.bg > 0.85 && p1900.bg < 0.7, `الغلالة ${p1900.bg} ← ${p2150.bg}`);
      if (SHOTS) {
        for (const [ms, n] of [[200, "1-blur"], [780, "2-plane"], [1700, "3-title"], [2120, "4-out"]]) {
          await at(ms);
          await page.screenshot({ path: path.join(SHOTS, `transition-${n}.png`) });
        }
      }
      await page.evaluate(() => { for (const a of document.querySelector(".ht-fly").getAnimations({ subtree: true })) a.play(); });
      await page.waitForURL(`${base}/staff-travel.html`, { timeout: 8000 });
      const dt = Date.now() - t0;
      assert.ok(dt >= 2150 && dt < 4000, `مدّة الانتقال ${dt}ms`);
      await page.waitForSelector("#tvList", { timeout: 10000 });
      await page.goBack();
      await page.waitForURL(`${base}/`);
      await page.waitForSelector("#homeTravel .ht-open", { timeout: 10000 });
      await page.waitForTimeout(300);
      assert.equal(await page.$$eval(".ht-fly", (e) => e.length), 0, "لا طبقة معلّقة بعد الرجوع");
      assert.deepEqual(errors.filter((e) => !/staff-travel|tvList/.test(e)), []);
      await ctx.close();
    });

    await t.test("Ctrl+نقر يبقى سلوك المتصفّح: لا حركة", async () => {
      const { ctx, page, errors } = await openPage(browser, base, OWNER);
      const [popup] = await Promise.all([
        ctx.waitForEvent("page", { timeout: 5000 }),
        page.click("#homeTravel .ht-open", { modifiers: ["Control"] }),
      ]);
      assert.equal(await page.$$eval(".ht-fly", (e) => e.length), 0);
      assert.equal(new URL(page.url()).pathname, "/");
      await popup.close();
      assert.deepEqual(errors, []);
      await ctx.close();
    });

    await t.test("10: prefers-reduced-motion — بلا طيران، وانتقال سريع", async () => {
      const { ctx, page, errors } = await openPage(browser, base, OWNER, { reducedMotion: true });
      const t0 = Date.now();
      await page.click("#homeTravel .ht-open");
      await page.waitForSelector(".ht-fly", { state: "attached", timeout: 2000 });
      const r = await page.evaluate(() => {
        const f = document.querySelector(".ht-fly");
        return { reduced: f.classList.contains("reduced"), plane: getComputedStyle(f.querySelector(".ht-fly-plane")).display };
      });
      assert.equal(r.reduced, true);
      assert.equal(r.plane, "none");
      await page.waitForURL(`${base}/staff-travel.html`, { timeout: 5000 });
      assert.ok(Date.now() - t0 < 1500, `انتقال سريع ${Date.now() - t0}ms`);
      /* التوسيع بلا حركة */
      await page.goBack();
      await page.waitForSelector("#homeTravel .ht-toggle", { timeout: 10000 });
      await page.click("#homeTravel .ht-toggle");
      assert.equal(await page.$eval("#homeTravel .ht-more:not([hidden])", (e) => getComputedStyle(e).animationName), "none");
      assert.deepEqual(errors.filter((e) => !/staff-travel|tvList/.test(e)), []);
      await ctx.close();
    });

    for (const [label, device] of [["7: Mobile 390", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
      ["Mobile 320", { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }]]) {
      await t.test(`${label} — عمود واحد، بلا تمرير أفقي (8)`, async () => {
        const { ctx, page, errors } = await openPage(browser, base, OWNER, { device });
        const cols = await page.$eval("#homeTravel .ht-grid", (g) => getComputedStyle(g).gridTemplateColumns.split(" ").length);
        assert.equal(cols, 1);
        await page.click("#homeTravel .ht-toggle");
        const o = await noOverflow(page);
        /* 320px: الصفحة كلها تفيض قبل هذا التغيير (فلاتر البطاقات البلدية .mc-f
           بعرض 333px) — خارج نطاق القسم. فيُقاس القسم نفسه هناك. */
        if (device.viewport.width >= 360) assert.ok(o.page <= 0, `تمرير أفقي ${o.page}px`);
        assert.equal(o.cardsOut, 0);
        assert.ok(await page.$eval("#travelSec", (e) => e.scrollWidth <= e.clientWidth), "لا فيض داخل القسم");
        assert.ok(await page.$eval("#travelSec", (e) => e.getBoundingClientRect().width <= document.documentElement.clientWidth));
        const btn = await page.$eval("#homeTravel .ht-open", (e) => e.getBoundingClientRect().height);
        assert.ok(btn >= 44, "هدف لمس كافٍ");
        if (label.startsWith("7")) { await page.click("#homeTravel .ht-toggle"); await shot(page, "mobile", true); await page.click("#homeTravel .ht-toggle"); await shot(page, "mobile-expanded", true); }
        assert.deepEqual(errors, []);
        await ctx.close();
      });
    }

    await t.test("فشل الطلب: رسالة بلا كسر لبقية الصفحة", async () => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.route("**/api/**", (route) => {
        const p = new URL(route.request().url()).pathname;
        if (p === "/api/auth/me") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, user: OWNER }) });
        if (p === "/api/data/staff-travel") return route.fulfill({ status: 500, contentType: "application/json", body: '{"ok":false}' });
        if (p === "/api/data/settings") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, settings: { financial_summary: FIN } }) });
        return route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"items":[]}' });
      });
      await page.goto(`${base}/`);
      await page.waitForSelector("#homeTravel .ht-empty", { timeout: 15000 });
      assert.match(await page.$eval("#homeTravel", (e) => e.textContent), /تعذّر تحميل الرحلات/);
      assert.deepEqual(errors, []);
      await ctx.close();
    });
  } finally {
    await browser.close();
    srv.close();
  }
});
