import React, { useMemo, useState } from 'react';
import { Icon } from './icons.jsx';
import {
  Avatar, Checkbox, ChoiceCards, Field, MoneyInput, MonthPicker, Notice, Plate, ReadOnlyGrid,
  SearchSelect, Segmented, Select, TextInput, Uploader,
} from './ui.jsx';
import {
  addMonths, daysBetween, employeesText, fmtDate, fmtMoney, matches, parseAmount, periodLabel,
  remainingText, sameMoney, splitEqual, toWesternDigits,
} from './utils.js';

// ———————————————————————————————————————————————————————————
// تعريف القوالب
// ———————————————————————————————————————————————————————————
export const TEMPLATES = [
  { id: 'traffic', name: 'سداد المخالفات المرورية', icon: 'car', desc: 'مخالفة على مركبة من مركبات الشركة' },
  { id: 'municipal', name: 'سداد مخالفات البلدية', icon: 'store', desc: 'مخالفة على أحد فروع الشركة' },
  { id: 'residency', name: 'تجديد الإقامة', icon: 'idCard', desc: 'رسوم تجديد إقامة موظف' },
  { id: 'workPermits', name: 'سداد رخص العمل', icon: 'briefcase', desc: 'عدة موظفين برقم سداد واحد' },
  { id: 'gosi', name: 'سداد فاتورة التأمينات الاجتماعية', icon: 'shield', desc: 'الفاتورة الشهرية للمنشأة' },
];
export const templateById = (id) => TEMPLATES.find((t) => t.id === id);

export const INITIAL = {
  traffic: () => ({ vehicleId: null, bearer: null, employeeId: null, violationNumber: '', amount: '', item: '', itemOther: '', files: [], dupAckFor: null }),
  municipal: () => ({ branchId: null, bearer: null, employeeId: null, employeeIds: [], distMode: 'equal', custom: {}, violationNumber: '', amount: '', item: '', itemOther: '', files: [], dupAckFor: null }),
  residency: () => ({ employeeId: null, months: null, fee: '', files: [] }),
  workPermits: () => ({ selected: [], paymentNumber: '', amount: '', files: [], dupAckFor: null }),
  gosi: () => ({ period: null, amount: '', files: [], dupAckFor: null }),
};
export const initialTemplates = () => Object.fromEntries(Object.keys(INITIAL).map((k) => [k, INITIAL[k]()]));
export function isDirty(id, st) {
  if (!id || id === 'none') return false;
  return JSON.stringify(st) !== JSON.stringify(INITIAL[id]());
}

const BEARER_LABEL = { company: 'الشركة', owner: 'جاري المالك', employee: 'موظف', single: 'موظف واحد', multi: 'عدة موظفين' };

function amountCheck(raw, emptyMsg) {
  const n = parseAmount(raw);
  if (raw === '' || raw == null) return { ok: false, msg: emptyMsg };
  if (!(n > 0)) return { ok: false, msg: 'أدخل مبلغًا أكبر من صفر' };
  return { ok: true };
}
function findDup(previous, template, key, value, extra) {
  const v = toWesternDigits(String(value || '')).replace(/\s/g, '');
  if (!v) return null;
  return previous.find((r) => r.template === template && toWesternDigits(String(r.keys[key] || '')).replace(/\s/g, '') === v && (!extra || extra(r))) || null;
}
const empLabel = (e) => `${e.name} (${e.number})`;

// ———————————————————————————————————————————————————————————
// اشتقاق بيانات الطلب من القالب: المبلغ، العنوان، السبب، التحقق، الملخص
// ———————————————————————————————————————————————————————————
export function deriveTemplate(id, st, ctx) {
  const empById = (eid) => ctx.allEmployees.find((e) => e.id === eid);
  const out = { amount: NaN, title: '', reason: '', checks: [], dup: null, dupKey: null, details: [], bearer: null, classification: '', files: st?.files || [], filesLabel: 'المرفقات' };

  if (id === 'traffic') {
    const v = ctx.allVehicles.find((x) => x.id === st.vehicleId);
    const emp = st.bearer === 'employee' ? empById(st.employeeId) : null;
    const amt = parseAmount(st.amount);
    const item = st.item === '__other' ? st.itemOther.trim() : st.item;
    const bearerText = st.bearer === 'employee' ? (emp ? `الموظف ${emp.name}` : 'موظف') : BEARER_LABEL[st.bearer] || '';
    out.amount = amt;
    out.title = 'سداد مخالفة مرورية' + (v ? ` – ${v.name} – لوحة ${v.plate.digits}` : '');
    out.reason = [
      `سداد مخالفة مرورية${st.violationNumber ? ` رقم ${st.violationNumber.trim()}` : ''}${item ? ` (${item})` : ''}`,
      v ? ` على المركبة ${v.name} – لوحة ${v.plate.digits} ${v.plate.letters}` : '',
      amt > 0 ? `، بقيمة ${fmtMoney(amt)}` : '',
      bearerText ? `. تتحمّل القيمة: ${bearerText}.` : '.',
    ].join('');
    out.checks = [
      { key: 'vehicleId', ok: !!v, msg: 'اختر المركبة المخالفة' },
      { key: 'violationNumber', ok: !!st.violationNumber.trim(), msg: 'أدخل رقم المخالفة' },
      { key: 'amount', ...amountCheck(st.amount, 'أدخل قيمة المخالفة') },
      { key: 'item', ok: !!item, msg: st.item === '__other' ? 'اكتب بند المخالفة' : 'اختر بند المخالفة' },
      { key: 'files', ok: st.files.length > 0, msg: 'أرفق صورة أو مستند المخالفة' },
      { key: 'bearer', ok: !!st.bearer, msg: 'حدّد من يتحمل قيمة المخالفة' },
      ...(st.bearer === 'employee' ? [{ key: 'employeeId', ok: !!emp, msg: 'اختر الموظف الذي يتحمل المخالفة' }] : []),
    ];
    out.dup = findDup(ctx.previous, 'traffic', 'violationNumber', st.violationNumber);
    out.dupKey = st.violationNumber.trim();
    out.dupLabel = 'رقم المخالفة';
    out.details = [
      ['المركبة', v ? `${v.name} — ${v.maker} ${v.year}` : '—'],
      ['رقم اللوحة', v ? <Plate plate={v.plate} small /> : '—'],
      ['رقم المخالفة', st.violationNumber || '—', { mono: true }],
      ['بند المخالفة', item || '—'],
      ['قيمة المخالفة', fmtMoney(amt)],
    ];
    out.bearer = st.bearer ? { label: BEARER_LABEL[st.bearer], rows: emp ? [{ name: emp.name, number: emp.number, amount: amt }] : [] } : null;
    out.classification = { company: 'مخالفات مرورية — مصروف على الشركة', owner: 'جاري المالك — مخالفات مرورية', employee: 'ذمم موظفين — مخالفات مرورية' }[st.bearer] || '—';
    out.filesLabel = 'مرفق المخالفة';
  }

  if (id === 'municipal') {
    const b = ctx.branches.find((x) => x.id === st.branchId);
    const amt = parseAmount(st.amount);
    const item = st.item === '__other' ? st.itemOther.trim() : st.item;
    const single = st.bearer === 'single' ? empById(st.employeeId) : null;
    const multi = st.bearer === 'multi' ? st.employeeIds.map(empById).filter(Boolean) : [];
    const shares = st.bearer === 'multi' ? municipalShares(st, amt) : [];
    const distTotal = shares.reduce((s, x) => s + (Number.isFinite(x) ? x : 0), 0);
    const bearerText = st.bearer === 'single' ? (single ? `الموظف ${single.name}` : 'موظف') : st.bearer === 'multi' ? (multi.length ? `${employeesText(multi.length)} (${st.distMode === 'equal' ? 'بالتساوي' : 'توزيع مخصص'})` : 'عدة موظفين') : BEARER_LABEL[st.bearer] || '';
    out.amount = amt;
    out.title = 'سداد مخالفة بلدية' + (b ? ` – ${b.name}` : '');
    out.reason = [
      `سداد مخالفة بلدية${st.violationNumber ? ` رقم ${st.violationNumber.trim()}` : ''}${item ? ` (${item})` : ''}`,
      b ? ` على ${b.name} – ${b.city}، لدى ${b.municipality}` : '',
      amt > 0 ? `، بقيمة ${fmtMoney(amt)}` : '',
      bearerText ? `. تتحمّل القيمة: ${bearerText}.` : '.',
    ].join('');
    const uniq = new Set(st.employeeIds).size === st.employeeIds.length;
    out.checks = [
      { key: 'branchId', ok: !!b, msg: 'اختر الفرع المخالف' },
      { key: 'violationNumber', ok: !!st.violationNumber.trim(), msg: 'أدخل رقم المخالفة' },
      { key: 'amount', ...amountCheck(st.amount, 'أدخل قيمة المخالفة') },
      { key: 'item', ok: !!item, msg: st.item === '__other' ? 'اكتب بند المخالفة' : 'اختر بند المخالفة' },
      { key: 'files', ok: st.files.length > 0, msg: 'أرفق مستند المخالفة' },
      { key: 'bearer', ok: !!st.bearer, msg: 'حدّد من يتحمل قيمة المخالفة' },
      ...(st.bearer === 'single' ? [{ key: 'employeeId', ok: !!single, msg: 'اختر الموظف' }] : []),
      ...(st.bearer === 'multi' ? [
        { key: 'employeeIds', ok: multi.length >= 2 && uniq, msg: !uniq ? 'يوجد موظف مكرر في القائمة' : 'اختر موظفَين على الأقل، أو اختر «موظف واحد»' },
        ...(multi.length >= 2 && amt > 0 ? [{
          key: 'distribution',
          ok: shares.every((x) => x > 0) && sameMoney(distTotal, amt),
          msg: shares.some((x) => !(x > 0)) ? 'أدخل مبلغًا أكبر من صفر لكل موظف' : `مجموع التوزيع (${fmtMoney(distTotal)}) لا يساوي قيمة المخالفة (${fmtMoney(amt)})`,
        }] : []),
      ] : []),
    ];
    out.dup = findDup(ctx.previous, 'municipal', 'violationNumber', st.violationNumber);
    out.dupKey = st.violationNumber.trim();
    out.dupLabel = 'رقم المخالفة';
    out.details = [
      ['الفرع', b ? `${b.name} — ${b.district}، ${b.city}` : '—'],
      ['الجهة', b ? b.municipality : '—'],
      ['رقم المخالفة', st.violationNumber || '—', { mono: true }],
      ['بند المخالفة', item || '—'],
      ['قيمة المخالفة', fmtMoney(amt)],
    ];
    out.bearer = st.bearer ? {
      label: BEARER_LABEL[st.bearer] + (st.bearer === 'multi' ? ` — ${st.distMode === 'equal' ? 'توزيع بالتساوي' : 'توزيع مخصص'}` : ''),
      rows: st.bearer === 'single' && single ? [{ name: single.name, number: single.number, amount: amt }] : multi.map((e, i) => ({ name: e.name, number: e.number, amount: shares[i] })),
    } : null;
    out.classification = { company: 'مخالفات بلدية — مصروف على الشركة', single: 'ذمم موظفين — مخالفات بلدية', multi: 'ذمم موظفين — مخالفات بلدية (موزّعة)' }[st.bearer] || '—';
    out.filesLabel = 'مرفق المخالفة';
    out.distTotal = distTotal;
    out.shares = shares;
  }

  if (id === 'residency') {
    const emp = empById(st.employeeId);
    const amt = parseAmount(st.fee);
    const ml = monthsLabel(st.months);
    out.amount = amt;
    out.title = 'تجديد إقامة' + (emp ? ` الموظف ${emp.name}` : '') + (st.months ? ` – لمدة ${ml}` : '');
    out.reason = `سداد رسوم تجديد إقامة${emp ? ` الموظف ${emp.name} (${emp.number}) – رقم الإقامة ${emp.iqama.number}` : ''}${st.months ? ` لمدة ${ml}` : ''}${amt > 0 ? `، بقيمة ${fmtMoney(amt)}` : ''}.`;
    out.checks = [
      { key: 'employeeId', ok: !!emp, msg: 'اختر الموظف' },
      { key: 'months', ok: !!st.months, msg: 'اختر مدة تجديد الإقامة' },
      { key: 'fee', ...amountCheck(st.fee, 'أدخل قيمة رسوم التجديد') },
    ];
    const expected = emp && st.months ? addMonths(emp.iqama.expiry, st.months) : null;
    out.details = [
      ['الموظف', emp ? empLabel(emp) : '—'],
      ['رقم الإقامة', emp ? emp.iqama.number : '—', { mono: true }],
      ['الانتهاء الحالي', emp ? fmtDate(emp.iqama.expiry) : '—'],
      ['مدة التجديد', st.months ? ml : '—'],
      ['الانتهاء المتوقع (تقديري)', expected ? fmtDate(expected) : '—'],
      ['رسوم التجديد', fmtMoney(amt)],
    ];
    out.classification = 'رسوم حكومية — إقامات';
    out.filesLabel = 'المرفقات';
  }

  if (id === 'workPermits') {
    const sel = st.selected.map(empById).filter(Boolean);
    const amt = parseAmount(st.amount);
    const n = sel.length;
    out.amount = amt;
    out.title = 'سداد رخص العمل' + (n ? (n <= 2 ? ` ${n === 1 ? 'لموظف واحد' : 'لموظفَين'}` : ` لعدد ${employeesText(n)}`) : '');
    out.reason = `سداد رسوم رخص العمل${n ? ` لعدد ${n} من الموظفين غير السعوديين` : ''}${st.paymentNumber ? ` برقم السداد ${st.paymentNumber.trim()}` : ''}${amt > 0 ? `، بإجمالي ${fmtMoney(amt)}` : ''}.`;
    out.checks = [
      { key: 'selected', ok: n > 0 && new Set(st.selected).size === st.selected.length, msg: 'اختر موظفًا واحدًا على الأقل' },
      { key: 'paymentNumber', ok: !!st.paymentNumber.trim(), msg: 'أدخل رقم السداد' },
      { key: 'amount', ...amountCheck(st.amount, 'أدخل إجمالي قيمة السداد') },
    ];
    out.dup = findDup(ctx.previous, 'workPermits', 'paymentNumber', st.paymentNumber);
    out.dupKey = st.paymentNumber.trim();
    out.dupLabel = 'رقم السداد';
    out.details = [
      ['عدد الموظفين', n ? employeesText(n) : '—'],
      ['رقم السداد', st.paymentNumber || '—', { mono: true }],
      ['إجمالي قيمة السداد', fmtMoney(amt)],
      ['متوسط تكلفة الموظف', n && amt > 0 ? fmtMoney(Math.round((amt / n) * 100) / 100) : '—'],
    ];
    out.people = sel;
    out.classification = 'رسوم حكومية — رخص عمل';
    out.filesLabel = 'فاتورة رخص العمل';
  }

  if (id === 'gosi') {
    const est = ctx.establishment;
    const amt = parseAmount(st.amount);
    const pl = periodLabel(st.period);
    out.amount = amt;
    out.title = 'سداد فاتورة التأمينات الاجتماعية' + (st.period ? ` – ${pl}` : '');
    out.reason = `سداد فاتورة التأمينات الاجتماعية${st.period ? ` لشهر ${pl}` : ''}${est ? ` للمنشأة ${est.name} – رقم الاشتراك ${est.gosiSubscription}` : ''}${amt > 0 ? `، بقيمة ${fmtMoney(amt)}` : ''}.`;
    out.checks = [
      { key: 'establishment', ok: !!est, msg: 'لا تملك صلاحية على بيانات المنشأة — تواصل مع مدير النظام' },
      { key: 'period', ok: !!st.period, msg: 'اختر شهر الفاتورة' },
      { key: 'amount', ...amountCheck(st.amount, 'أدخل قيمة الفاتورة') },
    ];
    out.dup = est ? findDup(ctx.previous, 'gosi', 'gosiPeriod', st.period, (r) => r.keys.establishment === est.gosiSubscription) : null;
    out.dupKey = st.period || '';
    out.dupLabel = 'شهر الفاتورة';
    out.details = [
      ['المنشأة', est ? est.name : '—'],
      ['رقم الاشتراك', est ? est.gosiSubscription : '—', { mono: true }],
      ['شهر الفاتورة', st.period ? pl.split(' ')[0] : '—'],
      ['سنة الفاتورة', st.period ? st.period.slice(0, 4) : '—'],
      ['قيمة الفاتورة', fmtMoney(amt)],
    ];
    out.classification = 'التزامات — اشتراكات التأمينات الاجتماعية';
    out.filesLabel = 'مرفق الفاتورة';
  }

  // تنبيه التكرار يتطلب إقرارًا صريحًا قبل المتابعة
  if (out.dup) out.checks.push({ key: 'dupAck', ok: st.dupAckFor === out.dupKey, msg: `يوجد طلب سابق بنفس ${out.dupLabel} — راجعه وأكّد قبل المتابعة` });
  return out;
}

export function municipalShares(st, amt) {
  if (st.distMode === 'equal') return splitEqual(amt, st.employeeIds.length);
  return st.employeeIds.map((id) => parseAmount(st.custom[id] ?? ''));
}
export function monthsLabel(m) {
  return { 3: '3 أشهر', 6: '6 أشهر', 9: '9 أشهر', 12: '12 شهرًا' }[m] || '';
}

// ———————————————————————————————————————————————————————————
// مكوّنات مساعدة
// ———————————————————————————————————————————————————————————
function Section({ title, icon, children, step, aside }) {
  return (
    <section className="tsec">
      <div className="tsec-head">
        {step && <span className="tsec-n">{step}</span>}
        {icon && <Icon name={icon} size={15} className="tsec-ic" />}
        <h4>{title}</h4>
        {aside}
      </div>
      <div className="tsec-body">{children}</div>
    </section>
  );
}

function EmployeeSelect({ id, employees, value, onChange, invalid, placeholder = 'ابحث بالاسم أو الرقم الوظيفي...', showIqama }) {
  return (
    <SearchSelect
      id={id}
      options={employees}
      value={value}
      onChange={onChange}
      invalid={invalid}
      placeholder={placeholder}
      searchPlaceholder={showIqama ? 'الاسم، الرقم الوظيفي أو رقم الإقامة' : 'الاسم أو الرقم الوظيفي أو القسم'}
      getSearch={(e) => `${e.name} ${e.number} ${e.department} ${e.iqama?.number || ''}`}
      renderOption={(e) => (
        <div className="opt-emp">
          <Avatar name={e.name} />
          <div className="opt-emp-txt">
            <b>{e.name}</b>
            <small><bdi>{e.number}</bdi> · {e.department}{showIqama && e.iqama ? <> · إقامة <bdi className="mono">{e.iqama.number}</bdi></> : null}</small>
          </div>
          {showIqama && e.iqama && <ExpiryChip date={e.iqama.expiry} today={TODAY_REF.v} />}
        </div>
      )}
      renderValue={(e) => <span className="val-emp"><Avatar name={e.name} size={20} /><b>{e.name}</b><span className="muted"><bdi>{e.number}</bdi></span></span>}
      emptyText="لا يوجد موظف مطابق ضمن صلاحياتك"
    />
  );
}
const TODAY_REF = { v: '2026-12-03' };

function ExpiryChip({ date, today, empty = 'غير متوفر' }) {
  if (!date) return <span className="chip chip-na">{empty}</span>;
  const d = daysBetween(today, date);
  const tone = d < 0 ? 'bad' : d <= 30 ? 'warn' : 'ok';
  return <span className={'chip chip-' + tone} title={remainingText(d)}>{fmtDate(date)}</span>;
}

function DupNotice({ dup, label, value, acked, onAck, onView }) {
  if (!dup) return null;
  return (
    <div className="notice tone-warn dup">
      <Icon name="alert" size={16} className="notice-ic" />
      <div className="notice-body">
        <div className="notice-title">يوجد طلب سابق بنفس {label}</div>
        <div className="notice-text">
          الطلب <bdi className="mono">{dup.id}</bdi> بتاريخ {fmtDate(dup.date)} — {dup.status}. تأكّد من أنه ليس سدادًا مكررًا.
        </div>
        <div className="dup-actions">
          <button type="button" className="btn btn-ghost sm" onClick={() => onView(dup)}><Icon name="eye" size={14} /> عرض الطلب السابق</button>
          <Checkbox checked={acked} onChange={onAck} label="راجعت الطلب السابق، وهذا ليس سدادًا مكررًا" />
        </div>
      </div>
    </div>
  );
}

function ItemField({ id, st, set, items, err }) {
  return (
    <Field label="بند المخالفة" required htmlFor={id} error={err('item')}>
      <Select
        id={id}
        value={st.item}
        onChange={(v) => set({ item: v })}
        invalid={!!err('item')}
        placeholder="اختر بند المخالفة"
        options={[...items.map((x) => ({ value: x, label: x })), { value: '__other', label: 'أخرى (اكتب البند)' }]}
      />
      {st.item === '__other' && (
        <TextInput id={id + '-other'} value={st.itemOther} onChange={(v) => set({ itemOther: v })} placeholder="اكتب بند المخالفة كما ورد في الإشعار" invalid={!!err('item')} style={{ marginTop: 8 }} />
      )}
    </Field>
  );
}

function ClassificationNote() {
  return (
    <div className="mini-note">
      <Icon name="info" size={13} />
      تحديد المتحمّل تصنيف مالي للطلب فقط؛ لا يُنفَّذ خصم من الراتب أو قيد على جاري المالك إلا بعد استكمال الإجراءات والاعتمادات.
    </div>
  );
}

// قائمة اختيار متعدد للموظفين — بحث، تحديد الكل، عرض المحددين، العدّاد
export function EmployeeChecklist({ id, employees, selected, onChange, variant = 'compact', today, invalid }) {
  const [q, setQ] = useState('');
  const [onlySel, setOnlySel] = useState(false);
  const selSet = useMemo(() => new Set(selected), [selected]);
  const visible = employees.filter((e) => (!onlySel || selSet.has(e.id)) && matches(`${e.name} ${e.number} ${e.iqama?.number || ''} ${e.department}`, q));
  const allVisibleSel = visible.length > 0 && visible.every((e) => selSet.has(e.id));
  const someVisibleSel = visible.some((e) => selSet.has(e.id));
  const toggle = (eid, on) => {
    if (on) { if (!selSet.has(eid)) onChange([...selected, eid]); }
    else onChange(selected.filter((x) => x !== eid));
  };
  const selectAll = () => { const s = new Set(selected); visible.forEach((e) => s.add(e.id)); onChange([...s]); };
  const clearAll = () => { if (q || onlySel) { const v = new Set(visible.map((e) => e.id)); onChange(selected.filter((x) => !v.has(x))); } else onChange([]); };
  const permits = variant === 'permits';

  return (
    <div className={'eck' + (invalid ? ' invalid' : '')} id={id}>
      <div className="eck-bar">
        <div className="eck-search">
          <Icon name="search" size={14} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={permits ? 'ابحث بالاسم أو الرقم الوظيفي أو رقم الإقامة' : 'ابحث عن موظف'} aria-label="بحث في الموظفين" />
          {q && <button type="button" className="icon-btn xs" onClick={() => setQ('')} aria-label="مسح"><Icon name="x" size={12} /></button>}
        </div>
        <div className="eck-actions">
          <button type="button" className="btn btn-text sm" onClick={selectAll} disabled={!visible.length || allVisibleSel}>تحديد الكل{q ? ' (النتائج)' : ''}</button>
          <button type="button" className="btn btn-text sm" onClick={clearAll} disabled={!selected.length}>إلغاء تحديد الكل</button>
          <label className={'toggle-pill' + (onlySel ? ' on' : '')}>
            <input type="checkbox" checked={onlySel} onChange={(e) => setOnlySel(e.target.checked)} />
            المحددون فقط
          </label>
        </div>
      </div>
      <div className="eck-count" aria-live="polite">
        <span className={'count-badge' + (selected.length ? ' on' : '')}><Icon name="users" size={13} /> {selected.length ? `تم اختيار ${employeesText(selected.length)}` : 'لم يُختر أي موظف'}</span>
        <span className="muted">من أصل {employees.length}</span>
      </div>
      <div className={'eck-table' + (permits ? ' permits' : '')} role="table">
        <div className="eck-row eck-headrow" role="row">
          <span role="columnheader"><Checkbox checked={allVisibleSel} indeterminate={!allVisibleSel && someVisibleSel} onChange={(on) => (on ? selectAll() : clearAll())} /></span>
          <span role="columnheader">اسم الموظف</span>
          <span role="columnheader">رقم الموظف</span>
          {permits && <span role="columnheader">رقم الإقامة</span>}
          {permits ? <span role="columnheader">انتهاء رخصة العمل</span> : <span role="columnheader">القسم</span>}
        </div>
        <div className="eck-body">
          {visible.length ? visible.map((e) => {
            const on = selSet.has(e.id);
            return (
              <label key={e.id} className={'eck-row' + (on ? ' on' : '')} role="row">
                <span role="cell"><Checkbox checked={on} onChange={(v) => toggle(e.id, v)} /></span>
                <span role="cell" className="eck-name"><Avatar name={e.name} size={22} /><b>{e.name}</b></span>
                <span role="cell" className="mono muted" data-label="رقم الموظف"><bdi>{e.number}</bdi></span>
                {permits && <span role="cell" className="mono" data-label="رقم الإقامة"><bdi>{e.iqama?.number || '—'}</bdi></span>}
                {permits
                  ? <span role="cell" data-label="انتهاء الرخصة"><ExpiryChip date={e.workPermitExpiry} today={today} /></span>
                  : <span role="cell" className="muted" data-label="القسم">{e.department}</span>}
              </label>
            );
          }) : <div className="ss-empty">{onlySel ? 'لا يوجد موظفون محددون مطابقون' : 'لا يوجد موظف مطابق ضمن صلاحياتك'}</div>}
        </div>
      </div>
      {selected.length > 0 && (
        <div className="sel-chips">
          {selected.slice(0, 8).map((sid) => {
            const e = employees.find((x) => x.id === sid);
            if (!e) return null;
            return (
              <span key={sid} className="sel-chip">
                {e.name}
                <button type="button" aria-label={'إزالة ' + e.name} onClick={() => toggle(sid, false)}><Icon name="x" size={11} /></button>
              </span>
            );
          })}
          {selected.length > 8 && <button type="button" className="sel-chip more" onClick={() => setOnlySel(true)}>+{selected.length - 8} آخرين</button>}
        </div>
      )}
    </div>
  );
}

// ———————————————————————————————————————————————————————————
// نماذج القوالب
// ———————————————————————————————————————————————————————————
export function TemplateForm({ id, st, set, ctx, derived, showErrors }) {
  TODAY_REF.v = ctx.today;
  const errMap = Object.fromEntries(derived.checks.filter((c) => !c.ok).map((c) => [c.key, c.msg]));
  const live = (key, raw) => raw !== '' && raw != null && errMap[key] === 'أدخل مبلغًا أكبر من صفر';
  const err = (key) => (showErrors || (key === 'amount' && live(key, st.amount)) || (key === 'fee' && live(key, st.fee)) ? errMap[key] : undefined);
  const p = 'tpl-' + id + '-';
  const dup = (
    <DupNotice
      dup={derived.dup}
      label={derived.dupLabel}
      acked={st.dupAckFor === derived.dupKey}
      onAck={(on) => set({ dupAckFor: on ? derived.dupKey : null })}
      onView={ctx.onViewRequest}
    />
  );
  const dupErr = showErrors && errMap.dupAck ? <div className="field-error"><Icon name="alert" size={13} /> {errMap.dupAck}</div> : null;
  const linkedHint = 'تُنقل تلقائيًا إلى مبلغ طلب الدفع.';

  if (id === 'traffic') {
    const v = ctx.allVehicles.find((x) => x.id === st.vehicleId);
    return (
      <div className="tform">
        <Section title="بيانات المركبة" icon="car" step="1">
          <Field label="اختيار المركبة المخالفة" required htmlFor={p + 'vehicle'} error={err('vehicleId')}>
            <SearchSelect
              id={p + 'vehicle'}
              options={ctx.vehicles}
              value={st.vehicleId}
              onChange={(val) => set({ vehicleId: val })}
              invalid={!!err('vehicleId')}
              placeholder="ابحث باسم المركبة أو رقم اللوحة أو السائق..."
              searchPlaceholder="اسم المركبة، اللوحة، السائق"
              getSearch={(x) => `${x.name} ${x.maker} ${x.plate.digits} ${x.plate.letters} ${x.plate.lettersEn} ${x.driver} ${x.department}`}
              renderOption={(x) => (
                <div className="opt-veh">
                  <Plate plate={x.plate} small />
                  <div className="opt-emp-txt"><b>{x.name}</b><small>{x.maker} · {x.year} · {x.department} · السائق: {x.driver}</small></div>
                </div>
              )}
              renderValue={(x) => <span className="val-emp"><Icon name="car" size={15} className="muted-ic" /><b>{x.name}</b><span className="muted">لوحة <bdi>{x.plate.digits} {x.plate.letters}</bdi></span></span>}
              emptyText="لا توجد مركبة مطابقة ضمن صلاحياتك"
            />
          </Field>
          {v && (
            <div className="autofill">
              <div className="autofill-tag"><Icon name="sparkles" size={12} /> استُدعيت من سجل المركبات — للقراءة فقط</div>
              <ReadOnlyGrid items={[['اسم المركبة', v.name], ['شركة المركبة', v.maker], ['رقم لوحة المركبة', <Plate plate={v.plate} />]]} />
            </div>
          )}
        </Section>

        <Section title="تفاصيل المخالفة" icon="receipt" step="2">
          <div className="grid-2">
            <Field label="رقم المخالفة" required htmlFor={p + 'num'} error={err('violationNumber')}>
              <TextInput id={p + 'num'} value={st.violationNumber} onChange={(val) => set({ violationNumber: toWesternDigits(val) })} placeholder="مثال: 9104452871" dir="ltr" mono invalid={!!err('violationNumber')} />
            </Field>
            <Field label="قيمة المخالفة (ر.س)" required htmlFor={p + 'amt'} error={err('amount')} hint={linkedHint}>
              <MoneyInput id={p + 'amt'} value={st.amount} onChange={(val) => set({ amount: val })} placeholder="0.00" invalid={!!err('amount')} />
            </Field>
          </div>
          {dup}{dupErr}
          <ItemField id={p + 'item'} st={st} set={set} items={ctx.trafficItems} err={err} />
          <Field label="مرفق المخالفة" required error={err('files')}>
            <Uploader id={p + 'files'} files={st.files} onChange={(f) => set({ files: f })} invalid={!!err('files')} hint="صورة إشعار المخالفة من أبشر أو المرور." />
          </Field>
        </Section>

        <Section title="تحمّل قيمة المخالفة" icon="scale" step="3">
          <Field label="من يتحمل قيمة المخالفة؟" required error={err('bearer')} id={p + 'bearer'}>
            <ChoiceCards
              name={p + 'bearer'}
              size="sm"
              cols={3}
              value={st.bearer}
              invalid={!!err('bearer')}
              onChange={(val) => set({ bearer: val, employeeId: val === 'employee' ? st.employeeId : null })}
              options={[
                { value: 'company', label: 'الشركة', icon: 'building' },
                { value: 'owner', label: 'جاري المالك', icon: 'landmark' },
                { value: 'employee', label: 'موظف', icon: 'user' },
              ]}
            />
          </Field>
          {st.bearer === 'employee' && (
            <Field label="الموظف المتحمّل للمخالفة" required htmlFor={p + 'emp'} error={err('employeeId')}>
              <EmployeeSelect id={p + 'emp'} employees={ctx.employees} value={st.employeeId} onChange={(val) => set({ employeeId: val })} invalid={!!err('employeeId')} />
            </Field>
          )}
          {st.bearer && <ClassificationNote />}
        </Section>
      </div>
    );
  }

  if (id === 'municipal') {
    const amt = parseAmount(st.amount);
    const multi = st.employeeIds.map((eid) => ctx.allEmployees.find((e) => e.id === eid)).filter(Boolean);
    const shares = derived.shares || [];
    const distTotal = derived.distTotal || 0;
    const diff = amt > 0 ? Math.round((amt - distTotal) * 100) / 100 : 0;
    return (
      <div className="tform">
        <Section title="بيانات الفرع" icon="store" step="1">
          <Field label="اختيار الفرع المخالف" required error={err('branchId')} id={p + 'branch'} hint={`${ctx.branches.length} فروع مسجّلة في المنصة — تُضاف الفروع الجديدة من إعدادات المنشأة.`}>
            <ChoiceCards
              name={p + 'branch'}
              cols={3}
              size="sm"
              value={st.branchId}
              invalid={!!err('branchId')}
              onChange={(val) => set({ branchId: val })}
              options={ctx.branches.map((b) => ({ value: b.id, label: b.name, desc: `${b.district}، ${b.city}`, icon: 'store' }))}
            />
          </Field>
        </Section>

        <Section title="تفاصيل المخالفة" icon="receipt" step="2">
          <div className="grid-2">
            <Field label="رقم المخالفة" required htmlFor={p + 'num'} error={err('violationNumber')}>
              <TextInput id={p + 'num'} value={st.violationNumber} onChange={(val) => set({ violationNumber: val.toUpperCase() })} placeholder="مثال: BL-55102" dir="ltr" mono invalid={!!err('violationNumber')} />
            </Field>
            <Field label="قيمة المخالفة (ر.س)" required htmlFor={p + 'amt'} error={err('amount')} hint={linkedHint}>
              <MoneyInput id={p + 'amt'} value={st.amount} onChange={(val) => set({ amount: val })} placeholder="0.00" invalid={!!err('amount')} />
            </Field>
          </div>
          {dup}{dupErr}
          <ItemField id={p + 'item'} st={st} set={set} items={ctx.municipalItems} err={err} />
          <Field label="مرفق المخالفة" required error={err('files')}>
            <Uploader id={p + 'files'} files={st.files} onChange={(f) => set({ files: f })} invalid={!!err('files')} hint="إشعار المخالفة من منصة بلدي." />
          </Field>
        </Section>

        <Section title="تحمّل قيمة المخالفة" icon="scale" step="3">
          <Field label="من يتحمل قيمة المخالفة؟" required error={err('bearer')} id={p + 'bearer'}>
            <ChoiceCards
              name={p + 'bearer'}
              size="sm"
              cols={3}
              value={st.bearer}
              invalid={!!err('bearer')}
              onChange={(val) => set({ bearer: val, employeeId: val === 'single' ? st.employeeId : null, employeeIds: val === 'multi' ? st.employeeIds : [], custom: val === 'multi' ? st.custom : {} })}
              options={[
                { value: 'company', label: 'الشركة', icon: 'building' },
                { value: 'single', label: 'موظف واحد', icon: 'user' },
                { value: 'multi', label: 'عدة موظفين', icon: 'users' },
              ]}
            />
          </Field>

          {st.bearer === 'single' && (
            <Field label="الموظف المتحمّل للمخالفة" required htmlFor={p + 'emp'} error={err('employeeId')}>
              <EmployeeSelect id={p + 'emp'} employees={ctx.employees} value={st.employeeId} onChange={(val) => set({ employeeId: val })} invalid={!!err('employeeId')} />
            </Field>
          )}

          {st.bearer === 'multi' && (
            <>
              <Field label="الموظفون المتحمّلون للمخالفة" required error={err('employeeIds')}>
                <EmployeeChecklist
                  id={p + 'emps'}
                  employees={ctx.employees}
                  selected={st.employeeIds}
                  invalid={!!err('employeeIds')}
                  today={ctx.today}
                  onChange={(ids) => {
                    const custom = Object.fromEntries(Object.entries(st.custom).filter(([k]) => ids.includes(k)));
                    set({ employeeIds: ids, custom });
                  }}
                />
              </Field>

              {multi.length >= 2 && (
                <div className="dist" id={p + 'dist'}>
                  <div className="dist-head">
                    <div>
                      <div className="field-label">توزيع قيمة المخالفة</div>
                      <div className="field-hint">قيمة المخالفة: <b>{amt > 0 ? fmtMoney(amt) : 'لم تُدخل بعد'}</b></div>
                    </div>
                    <Segmented
                      name={p + 'mode'}
                      value={st.distMode}
                      onChange={(m) => {
                        // عند التحويل للمخصص نبدأ من التوزيع المتساوي ليعدّل المستخدم عليه
                        if (m === 'custom' && amt > 0 && Object.keys(st.custom).length === 0) {
                          const eq = splitEqual(amt, st.employeeIds.length);
                          set({ distMode: m, custom: Object.fromEntries(st.employeeIds.map((eid, i) => [eid, String(eq[i])])) });
                        } else set({ distMode: m });
                      }}
                      options={[{ value: 'equal', label: 'توزيع بالتساوي', icon: 'equal' }, { value: 'custom', label: 'توزيع مخصص', icon: 'sliders' }]}
                    />
                  </div>
                  {!(amt > 0) ? (
                    <div className="mini-note"><Icon name="info" size={13} /> أدخل قيمة المخالفة في «تفاصيل المخالفة» ليُحسب نصيب كل موظف.</div>
                  ) : (
                    <>
                      <div className="dist-list">
                        {multi.map((e, i) => (
                          <div key={e.id} className="dist-row">
                            <span className="eck-name"><Avatar name={e.name} size={22} /><b>{e.name}</b><small className="muted mono"><bdi>{e.number}</bdi></small></span>
                            {st.distMode === 'equal' ? (
                              <span className="dist-amt">{fmtMoney(shares[i])}</span>
                            ) : (
                              <MoneyInput small value={st.custom[e.id] ?? ''} onChange={(val) => set({ custom: { ...st.custom, [e.id]: val } })} placeholder="0.00" invalid={!(shares[i] > 0) && st.custom[e.id] !== undefined && st.custom[e.id] !== ''} />
                            )}
                            <span className="dist-pct muted">{shares[i] > 0 ? Math.round((shares[i] / amt) * 1000) / 10 + '٪' : ''}</span>
                          </div>
                        ))}
                      </div>
                      <div className={'dist-foot ' + (sameMoney(distTotal, amt) && shares.every((x) => x > 0) ? 'ok' : 'bad')}>
                        <span>الموزّع: <b>{fmtMoney(distTotal)}</b> من {fmtMoney(amt)}</span>
                        {sameMoney(distTotal, amt)
                          ? <span className="dist-state"><Icon name="checkCircle" size={14} /> مطابق لقيمة المخالفة</span>
                          : <span className="dist-state"><Icon name="alert" size={14} /> {diff > 0 ? `متبقٍ ${fmtMoney(diff)}` : `زيادة ${fmtMoney(-diff)}`}</span>}
                        {st.distMode === 'custom' && !sameMoney(distTotal, amt) && (
                          <button type="button" className="link-btn" onClick={() => { const eq = splitEqual(amt, st.employeeIds.length); set({ custom: Object.fromEntries(st.employeeIds.map((eid, i) => [eid, String(eq[i])])) }); }}>إعادة التوزيع بالتساوي</button>
                        )}
                      </div>
                      {st.distMode === 'equal' && Math.round(amt * 100) % multi.length !== 0 && (
                        <div className="mini-note"><Icon name="info" size={13} /> القيمة لا تُقسم بالتساوي تمامًا؛ أُضيفت الهللات المتبقية إلى أوائل الموظفين في القائمة.</div>
                      )}
                      {err('distribution') && <div className="field-error"><Icon name="alert" size={13} /> {err('distribution')}</div>}
                    </>
                  )}
                </div>
              )}
            </>
          )}
          {st.bearer && <ClassificationNote />}
        </Section>
      </div>
    );
  }

  if (id === 'residency') {
    const eligible = ctx.employees.filter((e) => !e.isSaudi && e.iqama);
    const emp = ctx.allEmployees.find((e) => e.id === st.employeeId);
    const remaining = emp ? daysBetween(ctx.today, emp.iqama.expiry) : null;
    const expected = emp && st.months ? addMonths(emp.iqama.expiry, st.months) : null;
    return (
      <div className="tform">
        <Section title="بيانات الموظف" icon="user" step="1">
          <Field label="اختيار الموظف" required htmlFor={p + 'emp'} error={err('employeeId')} hint={`تظهر الإقامات المسجّلة للموظفين غير السعوديين فقط (${eligible.length}).`}>
            <EmployeeSelect id={p + 'emp'} employees={eligible} value={st.employeeId} onChange={(val) => set({ employeeId: val })} invalid={!!err('employeeId')} showIqama placeholder="ابحث بالاسم أو الرقم الوظيفي أو رقم الإقامة..." />
          </Field>
          {emp && (
            <div className="autofill">
              <div className="autofill-tag"><Icon name="sparkles" size={12} /> من ملف الموظف — للقراءة فقط</div>
              <ReadOnlyGrid cols={4} items={[
                ['اسم الموظف', emp.name],
                ['رقم الإقامة', <bdi className="mono">{emp.iqama.number}</bdi>],
                ['تاريخ الانتهاء الحالي', fmtDate(emp.iqama.expiry)],
                ['المدة المتبقية', remainingText(remaining), { tone: remaining < 0 ? 'bad' : remaining <= 30 ? 'warn' : 'ok' }],
              ]} />
            </div>
          )}
        </Section>

        <Section title="تفاصيل التجديد" icon="calendarCheck" step="2">
          <Field label="مدة تجديد الإقامة" required error={err('months')} id={p + 'months'}>
            <Segmented name={p + 'months'} value={st.months} onChange={(m) => set({ months: m })} invalid={!!err('months')} options={[3, 6, 9, 12].map((m) => ({ value: m, label: monthsLabel(m) }))} />
          </Field>
          {expected && (
            <div className="expected">
              <div className="expected-row">
                <span className="muted">تاريخ الانتهاء المتوقع بعد التجديد</span>
                <span className="chip chip-est">تقديري</span>
              </div>
              <div className="expected-date">
                <span className="old">{fmtDate(emp.iqama.expiry)}</span>
                <Icon name="arrowLeft" size={16} />
                <b>{fmtDate(expected)}</b>
              </div>
              <div className="field-hint">يُحسب من تاريخ الانتهاء الحالي مضافًا إليه {monthsLabel(st.months)}. ليس تأكيدًا على تنفيذ التجديد.</div>
            </div>
          )}
          <Field label="قيمة رسوم التجديد (ر.س)" required htmlFor={p + 'fee'} error={err('fee')} hint={linkedHint}>
            <MoneyInput id={p + 'fee'} value={st.fee} onChange={(val) => set({ fee: val })} placeholder="0.00" invalid={!!err('fee')} />
          </Field>
          <Field label="المرفقات (اختياري)">
            <Uploader id={p + 'files'} files={st.files} onChange={(f) => set({ files: f })} hint="مثل فاتورة سداد الجوازات." />
          </Field>
          <Notice tone="info" icon="info" title="لا يتغيّر سجل الموظف بهذا الطلب">
            تاريخ انتهاء الإقامة في ملف الموظف لا يُحدَّث عند تقديم طلب الدفع أو اعتماده، لأن سداد الرسوم لا يعني اكتمال التجديد. يُحدَّث بعد تأكيد التجديد فعليًا.
          </Notice>
        </Section>
      </div>
    );
  }

  if (id === 'workPermits') {
    const eligible = ctx.employees.filter((e) => !e.isSaudi && e.iqama);
    const n = st.selected.length;
    const amt = parseAmount(st.amount);
    return (
      <div className="tform">
        <Section title="الموظفون المراد تجديد رخص العمل لهم" icon="users" step="1">
          <Field required error={err('selected')}>
            <EmployeeChecklist id={p + 'emps'} variant="permits" employees={eligible} selected={st.selected} onChange={(ids) => set({ selected: ids })} today={ctx.today} invalid={!!err('selected')} />
          </Field>
        </Section>
        <Section title="بيانات السداد" icon="receipt" step="2">
          <div className="grid-2">
            <Field label="رقم السداد" required htmlFor={p + 'pay'} error={err('paymentNumber')}>
              <TextInput id={p + 'pay'} value={st.paymentNumber} onChange={(val) => set({ paymentNumber: toWesternDigits(val) })} placeholder="مثال: 7700192834" dir="ltr" mono invalid={!!err('paymentNumber')} />
            </Field>
            <Field label="إجمالي قيمة السداد (ر.س)" required htmlFor={p + 'amt'} error={err('amount')} hint={n && amt > 0 ? `متوسط تكلفة الموظف: ${fmtMoney(Math.round((amt / n) * 100) / 100)}` : linkedHint}>
              <MoneyInput id={p + 'amt'} value={st.amount} onChange={(val) => set({ amount: val })} placeholder="0.00" invalid={!!err('amount')} />
            </Field>
          </div>
          {dup}{dupErr}
          <Field label="مرفق فاتورة رخص العمل (اختياري)">
            <Uploader id={p + 'files'} files={st.files} onChange={(f) => set({ files: f })} />
          </Field>
          <div className="mini-note"><Icon name="info" size={13} /> طلب دفع واحد ورقم سداد واحد لجميع الموظفين المحددين — لا يُنشأ طلب مستقل لكل موظف.</div>
        </Section>
      </div>
    );
  }

  if (id === 'gosi') {
    const est = ctx.establishment;
    return (
      <div className="tform">
        <Section title="حساب المنشأة لدى التأمينات" icon="building" step="1">
          {est ? (
            <div className="autofill">
              <div className="autofill-tag"><Icon name="sparkles" size={12} /> من إعدادات المنشأة — للقراءة فقط</div>
              <ReadOnlyGrid cols={2} items={[['اسم المنشأة', est.name], ['رقم اشتراك المنشأة', <bdi className="mono">{est.gosiSubscription}</bdi>]]} />
            </div>
          ) : (
            <Notice tone="bad" icon="lock" title="لا تملك صلاحية الاطلاع على بيانات المنشأة">
              بيانات حساب المنشأة لدى التأمينات متاحة لمن يملك صلاحية «إعدادات المنشأة». لا يمكن تقديم هذا القالب من حسابك.
            </Notice>
          )}
        </Section>
        <Section title="بيانات الفاتورة" icon="receipt" step="2">
          <div className="grid-2">
            <Field label="شهر الفاتورة وسنتها" required error={err('period')} htmlFor={p + 'period'}>
              <MonthPicker id={p + 'period'} value={st.period} onChange={(val) => set({ period: val })} max={ctx.today.slice(0, 7)} invalid={!!err('period')} />
            </Field>
            <Field label="قيمة الفاتورة (ر.س)" required htmlFor={p + 'amt'} error={err('amount')} hint={linkedHint}>
              <MoneyInput id={p + 'amt'} value={st.amount} onChange={(val) => set({ amount: val })} placeholder="0.00" invalid={!!err('amount')} />
            </Field>
          </div>
          {dup}{dupErr}
          <Field label="مرفق الفاتورة (اختياري)">
            <Uploader id={p + 'files'} files={st.files} onChange={(f) => set({ files: f })} />
          </Field>
        </Section>
      </div>
    );
  }
  return null;
}
