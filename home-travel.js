/* home-travel.js — قسم «رحلات الموظفين» في الصفحة الرئيسية.
   =========================================================================
   لمحة مختصرة من صفحة «متابعة الرحلات» (/staff-travel.html)، لا نسخة منها:
   لا يحسب حالة واحدة بنفسه — الحالات والترتيب والعتبات كلها من StaffTravel
   (staff-travel-status.js)، المصدر نفسه الذي ترسم منه الصفحة الكاملة.

   البيانات: الطلب نفسه الذي تجلبه الرئيسية للتذكيرات (GET
   /api/data/staff-travel) يُمرَّر هنا — لا طلب ثانٍ ولا API جديدة. والخادم
   يفرض staff_travel:view على ذلك الطلب؛ إخفاء القسم هنا راحة لا أمان.

   الانتقال إلى الصفحة الكاملة رابطٌ حقيقي (<a href>): النقر العادي يمرّ
   بحركة قصيرة (ضبابية + طائرة تعبر) ثم يُفتح الرابط، والنقر مع Ctrl/⌘ أو
   الزرّ الأوسط يبقى سلوك المتصفّح المعتاد. مع prefers-reduced-motion: لا
   طيران — تلاشٍ قصير ثم الانتقال.

   سكربت كلاسيكي يُعرِّف اسمًا عامًّا واحدًا (HomeTravel)، ويُستورد في
   الاختبارات عبر require. */
const HomeTravel = (function () {
  const T = (typeof StaffTravel !== "undefined") ? StaffTravel
    : (typeof require === "function" ? require("./staff-travel-status.js") : null);

  const LIMIT = 6;               // بطاقات الرئيسية
  const RECENT_RETURN_DAYS = 7;  // العائدون يظهرون أسبوعًا بعد العودة ثم يغيبون عن اللمحة
  const PAGE = "/staff-travel.html";
  const NAV_MS = 2200;           // مدّة الحركة قبل الانتقال (التسلسل في home-travel.css)
  const NAV_MS_REDUCED = 400;    // تقليل الحركة: تلاشٍ قصير فقط

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (p, s) => `<svg width="${s || 16}" height="${s || 16}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  const IC = {
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  };

  /* ---------------- منطق اللمحة (قابل للاختبار) ---------------- */

  /* نصّ زمني واحد واضح لكل حالة. */
  function timeText(st) {
    if (!st) return "";
    switch (st.key) {
      case "soon":
      case "scheduled": return st.daysToStart === 0 ? "يسافر اليوم" : `يسافر بعد ${T.days(st.daysToStart)}`;
      case "traveling": return st.daysToEnd === 0 ? "يعود اليوم" : `متبقي ${T.days(st.daysToEnd)}`;
      case "overdue": return `انتهت الرحلة منذ ${T.days(st.daysSinceEnd)}`;
      case "returned": return st.daysSinceEnd > 0 ? `عاد منذ ${T.days(st.daysSinceEnd)}` : "عاد اليوم";
      default: return "";
    }
  }

  /* ما يظهر في الرئيسية: كل رحلة قائمة (بانتظار التأكيد، مسافر، قريب،
     مجدولة) بترتيب groupByEmployee نفسه، ثم العائدون حديثًا. */
  function pick(trips, people, today, th, limit) {
    const groups = T.groupByEmployee(trips || [], people || [], today, th).filter((g) => g.primary && g.status);
    const shown = groups.filter((g) => g.status.key !== "returned"
      || (g.status.daysSinceEnd != null && g.status.daysSinceEnd <= RECENT_RETURN_DAYS));
    const n = limit || LIMIT;
    return { all: groups, shown: shown.slice(0, n), more: Math.max(0, groups.length - Math.min(shown.length, n)), active: groups.filter((g) => g.status.key !== "returned").length };
  }

  /* حالة تأكيد العودة بالعربية، أو "" إن لم تكن ذات معنى بعد. */
  function returnState(trip, st) {
    if (trip.returnConfirmedAt) return `مؤكَّدة${trip.returnConfirmedBy ? ` — ${trip.returnConfirmedBy}` : ""}`;
    if (st.key === "returned" && trip.implicitReturn) return "ضمنيًا — بدأت بعدها رحلة أخرى";
    if (st.key === "overdue") return "غير مؤكَّدة";
    return "";
  }

  /* حقول «عرض المزيد»: الموجود فقط، بلا اختراع. [تسمية، قيمة HTML] */
  function details(g, today, th) {
    const trip = g.primary, st = g.status, e = g.employee || {};
    const vs = T.visaStatus(trip.visaExpiryDate, today, th);
    const rows = [];
    if (trip.visaExpiryDate) rows.push(["انتهاء التأشيرة", `<span class="num">${esc(T.fmt(trip.visaExpiryDate))}</span>${st.key !== "returned" ? ` <span class="ht-vs ${vs.key}">${esc(vs.label)}</span>` : ""}`]);
    if (trip.destination) rows.push(["الوجهة", esc(trip.destination)]);
    if (trip.visaType) rows.push(["نوع التأشيرة", esc(trip.visaType)]);
    /* رقم التأشيرة مقنَّع في اللمحة؛ الرقم الكامل في صفحة الرحلات. */
    if (trip.visaNumber) rows.push(["رقم التأشيرة", `<span class="num" dir="ltr">${esc(T.mask(trip.visaNumber))}</span>`]);
    const rs = returnState(trip, st);
    if (rs) rows.push(["تأكيد العودة", esc(rs)]);
    if (e.number) rows.push(["رقم الموظف", `<span class="num">${esc(e.number)}</span>`]);
    if (e.job) rows.push(["المهنة", esc(e.job)]);
    if (e.department) rows.push(["القسم", esc(e.department)]);
    const others = (g.trips || []).length - 1;
    if (others > 0) rows.push(["سجل الرحلات", others === 1 ? "رحلة أخرى واحدة" : `${others} رحلات أخرى`]);
    return {
      rows,
      warn: st.key !== "returned" && T.visaBeforeReturn(trip) ? "التأشيرة تنتهي قبل موعد العودة" : "",
      notes: trip.notes || "",
    };
  }

  /* ---------------- الرسم ---------------- */

  /* خطّ زمني خفيف: سكّة، تقدّم، وطائرة صغيرة — دون تسميات الصفحة الكاملة. */
  function line(st) {
    let pos, fill, dashed = false;
    if (st.key === "traveling") { pos = 0.08 + st.progress * 0.84; fill = pos; }
    else if (st.key === "soon" || st.key === "scheduled") { pos = 0.08; fill = 0.08; dashed = true; }
    else if (st.key === "overdue") { pos = 0.94; fill = 1; }
    else { pos = 1; fill = 1; }
    const pct = (x) => `${(x * 100).toFixed(1)}%`;
    return `<div class="ht-line ${st.key}${dashed ? " dashed" : ""}" aria-hidden="true">
      <span class="ht-rail"></span><span class="ht-fill" style="width:${pct(fill)}"></span>
      <span class="ht-dot s"></span><span class="ht-dot e"></span>
      ${st.key === "returned" ? "" : `<span class="ht-plane" style="inset-inline-start:${pct(pos)}">${svg(IC.plane, 13)}</span>`}
    </div>`;
  }

  function srcBadge(p) {
    const k = p && p.source;
    return T.SOURCES[k] ? `<span class="ht-src ${k}">${T.SOURCES[k]}</span>` : "";
  }

  function card(g, i, today, th) {
    const trip = g.primary, st = g.status, e = g.employee || {};
    const d = details(g, today, th);
    const id = `htd-${esc(g.id)}`;
    return `<article class="ht-card ${st.key}" data-staff="${esc(g.id)}" style="--i:${i}">
      <div class="ht-top">
        <div class="ht-who"><span class="ht-name">${esc(e.name)}</span>${srcBadge(e)}</div>
        <span class="ht-chip ${st.key}">${esc(st.label)}</span>
      </div>
      <div class="ht-when ${st.key}">${st.key === "overdue" ? svg(IC.alert, 14) : ""}<span>${esc(timeText(st))}</span></div>
      ${line(st)}
      <div class="ht-dates"><span><small>السفر</small><b class="num">${esc(T.fmt(trip.startDate))}</b></span><span><small>العودة</small><b class="num">${esc(T.fmt(trip.endDate))}</b></span></div>
      <div class="ht-more" id="${id}" hidden>
        ${d.warn ? `<div class="ht-warn">${svg(IC.alert, 14)}<span>${esc(d.warn)}</span></div>` : ""}
        ${d.rows.length ? `<dl class="ht-dl">${d.rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
        ${d.notes ? `<div class="ht-notes"><span>ملاحظات</span><p>${esc(d.notes).replace(/\n/g, "<br>")}</p></div>` : ""}
        ${!d.warn && !d.rows.length && !d.notes ? `<p class="ht-none">لا توجد تفاصيل إضافية مسجّلة لهذه الرحلة.</p>` : ""}
      </div>
      <button type="button" class="ht-toggle" aria-expanded="false" aria-controls="${id}"><span>عرض المزيد</span>${svg(IC.down, 15)}</button>
    </article>`;
  }

  function render(host, data, opts) {
    const o = opts || {};
    const th = T.thresholds(data && data.thresholds);
    const today = o.today || T.todayIso();
    const r = pick(data && data.items, data && data.people, today, th, o.limit);
    if (o.idx) o.idx.textContent = r.active ? `${r.active} ${r.active === 1 ? "رحلة قائمة" : r.active === 2 ? "رحلتان قائمتان" : r.active <= 10 ? "رحلات قائمة" : "رحلة قائمة"}` : "";
    const cta = `<a class="ht-open" href="${PAGE}" data-travel-open>${svg(IC.plane, 17)}<span>فتح متابعة الرحلات</span>${r.more ? `<span class="ht-open-n num">+${r.more}</span>` : ""}${svg(IC.arrow, 16)}</a>`;
    const body = r.shown.length
      ? `<div class="ht-grid">${r.shown.map((g, i) => card(g, i, today, th)).join("")}</div>`
      : `<div class="ht-empty">${svg(IC.plane, 22)}<div><b>لا توجد رحلات قائمة الآن</b><span>${r.all.length ? "كل الرحلات المسجّلة منتهية ومؤكَّدة العودة." : "ستظهر هنا رحلات الموظفين فور تسجيلها."}</span></div></div>`;
    host.innerHTML = `${body}<div class="ht-foot">${cta}</div>`;
    return r;
  }

  /* ---------------- التفاعل ---------------- */

  function toggle(btn) {
    const panel = btn.ownerDocument.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    btn.querySelector("span").textContent = open ? "عرض أقل" : "عرض المزيد";
    panel.hidden = !open;
    btn.closest(".ht-card").classList.toggle("open", open);
  }

  function reducedMotion(w) {
    try { return !!(w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }

  /* الحركة ثم الانتقال. الطبقة تُزال عند العودة بزرّ الرجوع (pageshow من
     ذاكرة المتصفّح) وبمهلة أمان، فلا تبقى معلّقة أبدًا. */
  function flyTo(href, w) {
    const doc = w.document;
    if (doc.querySelector(".ht-fly")) return;
    const reduced = reducedMotion(w);
    const fly = doc.createElement("div");
    fly.className = `ht-fly${reduced ? " reduced" : ""}`;
    fly.setAttribute("role", "status");
    fly.setAttribute("aria-live", "polite");
    fly.innerHTML = `<span class="ht-fly-trail" aria-hidden="true"></span><span class="ht-fly-plane" aria-hidden="true">${svg(IC.plane, 46)}</span>
      <span class="ht-fly-t">متابعة الرحلات</span>`;
    doc.body.appendChild(fly);
    /* إطار قبل .go ليبدأ الانتقال من حالته الأولى. */
    w.requestAnimationFrame(() => w.requestAnimationFrame(() => fly.classList.add("go")));
    const cleanup = () => { fly.remove(); w.removeEventListener("pageshow", onShow); };
    const onShow = (ev) => { if (ev.persisted) cleanup(); };
    w.addEventListener("pageshow", onShow);
    w.setTimeout(() => w.location.assign(href), reduced ? NAV_MS_REDUCED : NAV_MS);
    w.setTimeout(cleanup, 8000);
  }

  function mount(host, data, opts) {
    const o = opts || {};
    const w = o.window || (typeof window !== "undefined" ? window : null);
    render(host, data, o);
    if (host._htWired) return;
    host._htWired = true;
    host.addEventListener("click", (ev) => {
      const t = ev.target.closest(".ht-toggle");
      if (t) { toggle(t); return; }
      const a = ev.target.closest("[data-travel-open]");
      if (!a || !w) return;
      /* فتح في تبويب جديد أو تنزيل: سلوك المتصفّح كما هو. */
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      flyTo(a.getAttribute("href"), w);
    });
  }

  return { LIMIT, RECENT_RETURN_DAYS, PAGE, NAV_MS, timeText, pick, details, returnState, render, mount, flyTo };
})();

if (typeof module !== "undefined" && module.exports) module.exports = HomeTravel;
