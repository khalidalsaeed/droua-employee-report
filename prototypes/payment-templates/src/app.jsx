import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as DATA from './data.js';
import { Icon } from './icons.jsx';
import {
  Avatar, ChoiceCards, Field, Modal, MoneyInput, Notice, Segmented, Select, Textarea, TextInput, Uploader,
} from './ui.jsx';
import {
  TEMPLATES, TemplateForm, deriveTemplate, initialTemplates, INITIAL, isDirty, templateById,
} from './templates.jsx';
import { fmtDate, fmtMoney, fmtSize, matches, parseAmount } from './utils.js';
import { Tour, markTourSeen, tourSeen } from './tour.jsx';

// ———————————————————————————————————————————————————————————
// الحالة الابتدائية
// ———————————————————————————————————————————————————————————
const blankBase = () => ({
  beneficiary: '', beneficiaryAuto: false, paymentMethod: '', methodAuto: false,
  amount: '', reason: '', reasonOverride: null, invoice: [], attachments: [], custodyCard: '',
  description: '', priority: 'normal', dueDate: '', budgetLine: '',
});
const blankForm = () => ({ kind: null, template: 'none', tpl: initialTemplates(), base: blankBase(), extraOpen: false });
const DRAFT_KEY = 'droua-payment-templates-draft-v1';
const readDraft = () => { try { const s = localStorage.getItem(DRAFT_KEY); return s ? JSON.parse(s) : null; } catch { return null; } };
const writeDraft = (d) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); return true; } catch { return false; } };
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* تجاهل */ } };
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// ———————————————————————————————————————————————————————————
// التطبيق
// ———————————————————————————————————————————————————————————
function App() {
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [userId, setUserId] = useState('u-hr');
  const [navOpen, setNavOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(blankForm);
  const [showErrors, setShowErrors] = useState(false);
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [session, setSession] = useState([]);
  const [draftInfo, setDraftInfo] = useState(() => readDraft());
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [tour, setTour] = useState(null); // رقم خطوة الجولة أو null
  const tourSnap = useRef(null);
  const topRef = useRef(null);

  const user = DATA.USERS.find((u) => u.id === userId);
  const toast = useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);

  // سياق البيانات حسب صلاحيات المستخدم
  const ctx = useMemo(() => {
    const scope = user.scope;
    return {
      today: DATA.TODAY,
      user,
      allEmployees: DATA.EMPLOYEES,
      allVehicles: DATA.VEHICLES,
      employees: scope.employees === 'all' ? DATA.EMPLOYEES : DATA.EMPLOYEES.filter((e) => e.department === user.department),
      vehicles: scope.vehicles === 'all' ? DATA.VEHICLES : DATA.VEHICLES.filter((v) => v.department === user.department),
      branches: DATA.BRANCHES,
      establishment: scope.establishment ? DATA.ESTABLISHMENT : null,
      trafficItems: DATA.TRAFFIC_VIOLATION_ITEMS,
      municipalItems: DATA.MUNICIPAL_VIOLATION_ITEMS,
      previous: [...DATA.PREVIOUS_REQUESTS, ...session],
      onViewRequest: (r) => setModal({ type: 'viewRequest', req: r }),
    };
  }, [user, session]);

  // ——— الاشتقاقات ———
  const d = useMemo(() => derive(form, ctx), [form, ctx]);

  const scrollTop = () => setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 10);
  const setBase = (patch) => setForm((f) => ({ ...f, base: { ...f.base, ...patch } }));
  const setTpl = (id) => (patch) => setForm((f) => ({ ...f, tpl: { ...f.tpl, [id]: { ...f.tpl[id], ...patch } } }));

  // ——— تبديل القالب مع حماية البيانات ———
  const applyTemplate = (to) => {
    setForm((f) => {
      const cfg = DATA.TEMPLATE_CONFIG[to];
      const base = { ...f.base, reasonOverride: null };
      const prevCfg = DATA.TEMPLATE_CONFIG[f.template];
      if (cfg) {
        if (!base.beneficiary || base.beneficiaryAuto) { base.beneficiary = cfg.beneficiary || ''; base.beneficiaryAuto = !!cfg.beneficiary; }
        if (!base.paymentMethod || base.methodAuto) { base.paymentMethod = cfg.paymentMethod || ''; base.methodAuto = !!cfg.paymentMethod; }
        base.budgetLine = '';
      } else if (prevCfg) {
        if (base.beneficiaryAuto) { base.beneficiary = ''; base.beneficiaryAuto = false; }
        if (base.methodAuto) { base.paymentMethod = ''; base.methodAuto = false; }
        base.budgetLine = '';
      }
      // لا تنتقل بيانات قالب إلى آخر: نُعيد ضبط القالب السابق بالكامل
      const tpl = { ...f.tpl };
      if (f.template !== 'none') tpl[f.template] = INITIAL[f.template]();
      if (to !== 'none') tpl[to] = INITIAL[to]();
      return { ...f, template: to, tpl, base };
    });
    setShowErrors(false);
  };
  const requestTemplate = (to) => {
    if (to === form.template) return;
    if (form.template !== 'none' && isDirty(form.template, form.tpl[form.template])) setModal({ type: 'template', to });
    else applyTemplate(to);
  };
  const applyKind = (k) => {
    setForm((f) => {
      const next = { ...f, kind: k };
      if (k === 'custody' && f.template !== 'none') {
        next.tpl = { ...f.tpl, [f.template]: INITIAL[f.template]() };
        next.template = 'none';
        const b = { ...f.base, reasonOverride: null, budgetLine: '' };
        if (b.beneficiaryAuto) { b.beneficiary = ''; b.beneficiaryAuto = false; }
        if (b.methodAuto) { b.paymentMethod = ''; b.methodAuto = false; }
        next.base = b;
      }
      return next;
    });
    setShowErrors(false);
  };
  const requestKind = (k) => {
    if (k === form.kind) return;
    if (k === 'custody' && form.template !== 'none' && isDirty(form.template, form.tpl[form.template])) setModal({ type: 'kind', to: k });
    else applyKind(k);
  };

  // ——— التنقل بين المراحل ———
  const goReview = () => {
    if (d.failed.length) {
      setShowErrors(true);
      toast(`أكمل ${d.failed.length === 1 ? 'حقلًا واحدًا' : d.failed.length === 2 ? 'حقلين' : d.failed.length + ' حقول'} قبل المتابعة للمراجعة`, 'bad');
      setTimeout(() => {
        const el = document.querySelector('.form-card .has-error, .form-card .invalid, .form-card .notice.dup');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 30);
      return;
    }
    setStep(3);
    scrollTop();
  };
  const backToDetails = (anchor) => {
    setStep(2);
    if (anchor === 'f-budget') setForm((f) => ({ ...f, extraOpen: true }));
    setTimeout(() => {
      const el = anchor && document.getElementById(anchor);
      (el || topRef.current)?.scrollIntoView({ behavior: 'smooth', block: anchor ? 'center' : 'start' });
    }, 40);
  };
  const saveDraft = () => {
    const payload = { form, savedAt: new Date().toISOString(), title: d.title };
    const ok = writeDraft(payload);
    setDraftInfo(payload);
    toast(ok ? `حُفظت المسودة — ${nowTime()}` : 'حُفظت المسودة في هذه الجلسة فقط', 'ok');
  };
  const restoreDraft = () => {
    if (!draftInfo) return;
    setForm({ ...blankForm(), ...draftInfo.form, tpl: { ...initialTemplates(), ...draftInfo.form.tpl } });
    setStep(2);
    setDone(null);
    toast('استُعيدت المسودة', 'ok');
  };
  const discardDraft = () => { clearDraft(); setDraftInfo(null); };
  const resetAll = () => { setForm(blankForm()); setShowErrors(false); setStep(1); setDone(null); scrollTop(); };

  const submit = () => {
    setSubmitting(true);
    setTimeout(() => {
      const num = 'REQ-2026-' + String(148 + session.length).padStart(4, '0');
      const t = form.template;
      const st = form.tpl[t];
      const keys = {};
      if (t === 'traffic' || t === 'municipal') keys.violationNumber = st.violationNumber.trim();
      if (t === 'workPermits') keys.paymentNumber = st.paymentNumber.trim();
      if (t === 'gosi') { keys.gosiPeriod = st.period; keys.establishment = ctx.establishment?.gosiSubscription; }
      const req = { id: num, date: DATA.TODAY, requester: user.name, template: form.kind === 'payment' ? t : 'custody', title: d.title, amount: d.amount, status: 'بانتظار اعتماد المدير المباشر', keys };
      setSession((s) => [...s, req]);
      setDone({ req, snapshot: d, time: nowTime(), budget: d.budget, kindLabel: d.kindLabel });
      clearDraft(); setDraftInfo(null);
      setSubmitting(false);
      setStep('done');
      scrollTop();
    }, 1100);
  };

  const pickType = (id) => {
    if (id !== 'expense') { toast('هذا النوع خارج نطاق النموذج التجريبي — جرّب «طلب صرف (دفع أو عهدة)»', 'info'); return; }
    setStep(2);
    scrollTop();
  };

  const modalClose = () => setModal(null);

  // ——— الجولة التعريفية ———
  const startTour = () => {
    tourSnap.current = { form, step: step === 'done' ? 1 : step };
    setModal(null); setNavOpen(false); setShowErrors(false);
    setTour(0);
  };
  const endTour = (finished) => {
    markTourSeen();
    const snap = tourSnap.current;
    setTour(null);
    if (finished && (!snap || !snap.form.kind)) {
      setForm({ ...blankForm(), kind: 'payment' });
      setStep(2);
    } else if (snap) {
      setForm(snap.form);
      setStep(snap.step);
    }
    setShowErrors(false);
    scrollTop();
  };
  useEffect(() => {
    if (tourSeen()) return undefined;
    const t = setTimeout(startTour, 700);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const demoTraffic = () => {
    setStep(2);
    applyKind('payment');
    applyTemplate('traffic');
    setForm((f) => ({
      ...f,
      tpl: { ...f.tpl, traffic: { ...INITIAL.traffic(), vehicleId: 'v1', violationNumber: '9104450001', amount: '500', item: 'تجاوز السرعة المحددة', bearer: 'company' } },
    }));
  };
  const tourSteps = [
    {
      target: null, badge: 'جديد في طلب الصرف', title: 'قوالب المدفوعات',
      prepare: () => setStep(1),
      body: <>
        <p>قوالب جاهزة تعبّئ طلب الدفع عنك بدل كتابته من الصفر:</p>
        <ul className="tour-list">
          {TEMPLATES.map((t) => <li key={t.id}><Icon name={t.icon} size={14} /> {t.name}</li>)}
        </ul>
        <p className="muted">جولة قصيرة تعرض أين تجدها وكيف تعمل.</p>
      </>,
    },
    { target: '.type.featured', title: 'ابدأ من طلب الصرف المعتاد', prepare: () => setStep(1),
      body: <p>القوالب داخل «طلب صرف (دفع أو عهدة)» في تبويب المالية. ليست نوع طلب جديدًا.</p> },
    { target: '#f-kind', title: 'تظهر مع «طلب دفع» فقط', prepare: () => { setStep(2); applyKind('payment'); applyTemplate('none'); },
      body: <p>اختر «طلب دفع» ليظهر قسم القوالب. لا يظهر مع «شحن عهدة».</p> },
    { target: '.tpl-pick', title: 'اختر قالبًا، أو لا تختر', prepare: () => { setStep(2); applyKind('payment'); applyTemplate('none'); },
      body: <p>القوالب اختيارية. «بدون قالب» يبقي نموذج طلب الدفع المعتاد كما هو، والقالب المحدد يتميّز باللون البرتقالي.</p> },
    { target: '.tpl-panel', title: 'حقول القالب فقط', prepare: demoTraffic,
      body: <>
        <p>عند اختيار قالب تظهر حقوله في الصفحة نفسها، والحقول الشرطية لا تظهر إلا عند الحاجة. مثلًا قائمة الموظفين لا تظهر إلا إذا اخترت أن موظفًا يتحمّل المخالفة.</p>
        <p className="muted">عبّأنا هنا مخالفة مرورية توضيحية.</p>
      </> },
    { target: '.tpl-panel .autofill', title: 'بيانات تُستدعى من المنصة', prepare: demoTraffic,
      body: <p>اختر المركبة أو الموظف أو المنشأة، فتظهر بياناتها من سجلات المنصة للقراءة فقط، حسب صلاحياتك.</p> },
    { target: '#f-title', title: 'العنوان يُكتب عنك', prepare: demoTraffic,
      body: <p>يتكوّن من بيانات القالب ويتحدّث مع كل تغيير.</p> },
    { target: '#f-amount', title: 'المبلغ مرة واحدة', prepare: demoTraffic,
      body: <p>مبلغ طلب الدفع مرتبط بقيمة المخالفة أو الفاتورة داخل القالب، فلا تُدخله مرتين.</p> },
    { target: '#f-reason', title: 'سبب الصرف جاهز', prepare: demoTraffic,
      body: <p>يُصاغ تلقائيًا من بيانات القالب. يمكنك تعديله، ثم استعادة النص التلقائي بنقرة.</p> },
    { target: '#f-payee', title: 'المستفيد وطريقة الدفع', prepare: demoTraffic,
      body: <p>يُعبّآن فقط إذا كان للقالب إعداد معتمد، ويظهر بجانبهما وسم «من إعداد القالب». إن لم يوجد إعداد تكملهما أنت.</p> },
    { target: '.side .route', title: 'مسار الاعتماد نفسه', prepare: demoTraffic,
      body: <p>القوالب لا تُنشئ مسار اعتماد جديدًا. الرحلة هي رحلة طلب الصرف الحالية، وخطوة الرئيس التنفيذي تتفعّل حسب المبلغ كما هي اليوم.</p> },
    { target: '.side .budget', title: 'الميزانية كما هي', prepare: demoTraffic,
      body: <p>يُحجز المبلغ من بند ميزانية القسم عند التقديم، وترى أثره هنا قبل الإرسال.</p> },
    { target: '.form-card .fc-foot', title: 'حماية قبل الإرسال', prepare: demoTraffic,
      body: <ul className="tour-list plain">
        <li>لا تنتقل للمراجعة قبل اكتمال الحقول المطلوبة.</li>
        <li>تنبيه إذا سبق تقديم نفس رقم المخالفة أو رقم السداد أو شهر الفاتورة.</li>
        <li>تأكيد قبل تغيير قالب فيه بيانات.</li>
        <li>«حفظ كمسودة» و«متابعة للمراجعة» كما هما.</li>
      </ul> },
    { target: null, title: 'جاهز للتجربة', finishLabel: 'ابدأ التجربة',
      body: <p>أزلنا البيانات التوضيحية. يمكنك إعادة الجولة في أي وقت من زر «جولة تعريفية».</p> },
  ];

  return (
    <div className="app">
      <TopBar onTour={startTour} user={user} theme={theme} onTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} onMenu={() => setNavOpen((o) => !o)} />
      <div className="shell">
        <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
        <main className="main" ref={topRef}>
          <div className="page">
            <div className="page-head">
              <div className="page-titles">
                <nav className="crumbs" aria-label="مسار التنقل"><a href="#" onClick={(e) => e.preventDefault()}>الطلبات</a><span>/</span><span>طلب جديد</span></nav>
                <h1>طلب جديد</h1>
                <p className="lede">اختر النوع فيتفصّل النموذج عليه، وقبل الإرسال ترى بالضبط أين سيذهب.</p>
              </div>
              {step !== 'done' && <Stepper step={step} onGo={(s) => { if (s === 1) setStep(1); if (s === 2 && step === 3) backToDetails(); }} />}
            </div>

            {draftInfo && step !== 'done' && (
              <div className="draft-banner">
                <Icon name="save" size={15} />
                <span>لديك مسودة محفوظة: <b>{draftInfo.title}</b> — {fmtDate(draftInfo.savedAt.slice(0, 10))}</span>
                <span className="grow" />
                <button type="button" className="btn btn-ghost sm" onClick={restoreDraft}>استعادة</button>
                <button type="button" className="btn btn-text sm" onClick={discardDraft}>حذف</button>
              </div>
            )}

            {step === 1 && <StepType onPick={pickType} onTour={startTour} />}

            {(step === 2 || step === 3) && (
              <div className="work">
                <div className="work-main">
                  {step === 2 ? (
                    <DetailsForm
                      form={form} d={d} ctx={ctx} showErrors={showErrors}
                      setBase={setBase} setTpl={setTpl} setForm={setForm}
                      requestKind={requestKind} requestTemplate={requestTemplate}
                      onChangeType={() => setModal({ type: 'changeType' })}
                      onTour={startTour}
                      onReview={goReview} onDraft={saveDraft} onCancel={() => setModal({ type: 'cancel' })}
                    />
                  ) : (
                    <Review form={form} d={d} ctx={ctx} onEdit={backToDetails} onSubmit={submit} onDraft={saveDraft} submitting={submitting} />
                  )}
                </div>
                <SidePanel d={d} form={form} />
              </div>
            )}

            {step === 'done' && done && <Done done={done} onNew={resetAll} />}
          </div>
        </main>
      </div>

      <PrototypeBar users={DATA.USERS} userId={userId} onUser={(id) => { setUserId(id); toast('تغيّرت صلاحيات العرض: ' + DATA.USERS.find((u) => u.id === id).role, 'info'); }} onReset={() => { resetAll(); setSession([]); discardDraft(); toast('أُعيد ضبط النموذج', 'info'); }} sessionCount={session.length} onTour={startTour} />

      {/* النوافذ */}
      <Modal
        open={modal?.type === 'template' || modal?.type === 'kind'}
        title="تغيير القالب؟"
        onClose={modalClose}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={modalClose} data-autofocus>الإبقاء على القالب الحالي</button>
          <button type="button" className="btn btn-danger" onClick={() => { if (modal.type === 'template') applyTemplate(modal.to); else applyKind(modal.to); modalClose(); }}>
            تغيير وحذف البيانات
          </button>
        </>}
      >
        {modal && (
          <p>
            عبّأت بيانات في قالب <b>«{templateById(form.template)?.name}»</b>.
            {' '}{modal.type === 'template'
              ? (modal.to === 'none' ? 'الرجوع إلى نموذج طلب الدفع الاعتيادي' : <>الانتقال إلى قالب <b>«{templateById(modal.to)?.name}»</b></>)
              : 'التحويل إلى «شحن عهدة»'}
            {' '}سيحذف هذه البيانات ولن تُنقل إلى النموذج الجديد.
          </p>
        )}
      </Modal>

      <Modal
        open={modal?.type === 'cancel'}
        title="إلغاء الطلب؟"
        onClose={modalClose}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={modalClose} data-autofocus>متابعة التعبئة</button>
          <button type="button" className="btn btn-ghost" onClick={() => { saveDraft(); resetAll(); modalClose(); }}>حفظ كمسودة والخروج</button>
          <button type="button" className="btn btn-danger" onClick={() => { resetAll(); modalClose(); }}>إلغاء الطلب</button>
        </>}
      >
        <p>ستُفقد البيانات غير المحفوظة في هذا الطلب.</p>
      </Modal>

      <Modal
        open={modal?.type === 'changeType'}
        title="تغيير نوع الطلب؟"
        icon="info"
        tone="info"
        onClose={modalClose}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={modalClose} data-autofocus>البقاء هنا</button>
          <button type="button" className="btn btn-primary" onClick={() => { setStep(1); modalClose(); scrollTop(); }}>اختيار نوع آخر</button>
        </>}
      >
        <p>بياناتك في هذا الطلب تبقى محفوظة إن عدت إليه قبل مغادرة الصفحة.</p>
      </Modal>

      <Modal open={modal?.type === 'viewRequest'} title={modal?.req ? 'الطلب ' + modal.req.id : ''} icon="history" tone="info" onClose={modalClose} wide
        actions={<button type="button" className="btn btn-ghost" onClick={modalClose} data-autofocus>إغلاق</button>}>
        {modal?.req && (
          <div className="kv">
            <div><span>العنوان</span><b>{modal.req.title}</b></div>
            <div><span>القالب</span><b>{templateById(modal.req.template)?.name || '—'}</b></div>
            <div><span>التاريخ</span><b>{fmtDate(modal.req.date)}</b></div>
            <div><span>مقدّم الطلب</span><b>{modal.req.requester}</b></div>
            <div><span>المبلغ</span><b>{fmtMoney(modal.req.amount)}</b></div>
            <div><span>الحالة</span><b><span className="chip chip-warn">{modal.req.status}</span></b></div>
            {Object.entries(modal.req.keys).filter(([k]) => k !== 'establishment').map(([k, v]) => (
              <div key={k}><span>{{ violationNumber: 'رقم المخالفة', paymentNumber: 'رقم السداد', gosiPeriod: 'شهر الفاتورة' }[k]}</span><b className="mono"><bdi>{v}</bdi></b></div>
            ))}
          </div>
        )}
      </Modal>

      {tour != null && <Tour steps={tourSteps} index={tour} onIndex={setTour} onClose={() => endTour(false)} onFinish={() => endTour(true)} />}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={'toast tone-' + t.tone}>
            <Icon name={t.tone === 'bad' ? 'alert' : t.tone === 'info' ? 'info' : 'checkCircle'} size={16} />
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

// ———————————————————————————————————————————————————————————
// اشتقاق الطلب كاملًا (العنوان، المبلغ، السبب، التحقق، الميزانية)
// ———————————————————————————————————————————————————————————
function derive(form, ctx) {
  const { kind, template, base } = form;
  const hasTpl = kind === 'payment' && template !== 'none';
  const t = hasTpl ? deriveTemplate(template, form.tpl[template], ctx) : null;
  const cfg = hasTpl ? DATA.TEMPLATE_CONFIG[template] : null;
  const card = DATA.CUSTODY_CARDS.find((c) => c.id === base.custodyCard);
  const amount = t ? t.amount : parseAmount(base.amount);
  const reason = t ? (base.reasonOverride ?? t.reason) : base.reason;

  let title = 'طلب صرف (دفع أو عهدة)';
  if (kind === 'payment') title = t ? t.title : base.beneficiary.trim() ? `طلب دفع – ${base.beneficiary.trim()}` : 'طلب دفع';
  if (kind === 'custody') title = card ? `شحن عهدة – ${card.label}` : 'شحن عهدة';

  const checks = [{ key: 'kind', ok: !!kind, msg: 'اختر نوع الصرف' }];
  const amountChk = (raw) => (raw === '' ? { ok: false, msg: 'أدخل المبلغ' } : !(parseAmount(raw) > 0) ? { ok: false, msg: 'أدخل مبلغًا أكبر من صفر' } : { ok: true });
  if (kind === 'payment') {
    if (t) checks.push(...t.checks.map((c) => ({ ...c, key: 'tpl.' + c.key })));
    checks.push({ key: 'beneficiary', ok: !!base.beneficiary.trim(), msg: 'أدخل اسم المستفيد' });
    checks.push({ key: 'paymentMethod', ok: !!base.paymentMethod, msg: 'اختر طريقة الدفع' });
    if (!t) checks.push({ key: 'amount', ...amountChk(base.amount) });
    checks.push({ key: 'reason', ok: !!(reason || '').trim(), msg: 'اكتب سبب الصرف' });
  }
  if (kind === 'custody') {
    checks.push({ key: 'custodyCard', ok: !!card, msg: 'اختر العهدة المراد شحنها' });
    checks.push({ key: 'amount', ...amountChk(base.amount) });
    checks.push({ key: 'reason', ok: !!base.reason.trim(), msg: 'اكتب سبب الصرف' });
  }
  const failed = checks.filter((c) => !c.ok);
  const required = checks.filter((c) => c.key !== 'tpl.dupAck');

  const budgetId = base.budgetLine || cfg?.budgetLine || 'general';
  const line = DATA.BUDGET_LINES.find((b) => b.id === budgetId);
  const available = line.total - line.reserved - line.spent;
  const reserve = amount > 0 ? amount : 0;
  const budget = { line, available, reserve, after: available - reserve, over: reserve > available };

  const method = DATA.PAYMENT_METHODS.find((m) => m.id === base.paymentMethod);
  const files = [
    ...(t ? t.files.map((f) => ({ ...f, group: t.filesLabel })) : []),
    ...(!t && kind === 'payment' ? base.invoice.map((f) => ({ ...f, group: 'الفاتورة' })) : []),
    ...base.attachments.map((f) => ({ ...f, group: 'المرفقات' })),
  ];

  return {
    t, cfg, title, amount, reason, checks, failed, required,
    filled: required.filter((c) => c.ok).length, total: required.length,
    budget, method, card, files,
    kindLabel: kind === 'payment' ? 'طلب دفع' : kind === 'custody' ? 'شحن عهدة' : '—',
    templateName: hasTpl ? templateById(template).name : 'بدون قالب',
    ceo: amount >= 5000,
  };
}

// ———————————————————————————————————————————————————————————
// الإطار: الشريط العلوي والقائمة الجانبية
// ———————————————————————————————————————————————————————————
function TopBar({ user, theme, onTheme, onMenu, onTour }) {
  return (
    <header className="topbar">
      <div className="tb-brand">
        <button type="button" className="tb-icon menu-btn" onClick={onMenu} aria-label="القائمة"><Icon name="chevronsRight" size={18} /></button>
        <span className="logo">ذروة الصعـود</span>
      </div>
      <div className="tb-tools">
        <button type="button" className="tb-pill ws">مساحة الموارد البشرية <Icon name="chevronDown" size={13} /></button>
        <button type="button" className="tb-pill tour-pill" onClick={onTour}><Icon name="sparkles" size={14} /> <span className="hide-sm">جولة تعريفية</span></button>
        <button type="button" className="tb-pill hide-sm"><Icon name="help" size={14} /> المساعدة</button>
        <span className="tb-user"><Avatar name={user.name} size={24} /><span className="hide-sm">{user.name}</span></span>
        <button type="button" className="tb-icon hide-sm" aria-label="المساعد"><Icon name="sparkles" size={16} /></button>
        <button type="button" className="tb-icon" aria-label="تبديل المظهر" onClick={onTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /></button>
        <button type="button" className="tb-icon hide-sm" aria-label="مساعدة"><Icon name="help" size={16} /></button>
        <button type="button" className="tb-icon hide-sm" aria-label="اللغة"><Icon name="globe" size={16} /></button>
        <button type="button" className="tb-icon hide-sm" aria-label="تسجيل الخروج"><Icon name="logout" size={16} /></button>
      </div>
    </header>
  );
}

const NAV = [
  { group: 'نظرة عامة', items: [{ icon: 'grid', label: 'لوحة الموارد البشرية' }] },
  { group: 'واتساب', items: [{ icon: 'inbox', label: 'محادثات واتساب' }, { icon: 'messages', label: 'مركز واتساب', sub: ['المتابعات', 'العملاء', 'الحملات', 'الأداء', 'مكتبة الردود', 'الإعدادات'] }] },
  { group: 'الموظفون والهيكل', items: [{ icon: 'users', label: 'الموظفون' }, { icon: 'building', label: 'الأقسام' }, { icon: 'network', label: 'الهيكل التنظيمي' }, { icon: 'briefcase', label: 'المسميات الوظيفية' }] },
  { group: 'جدولة الدوامات', collapsed: true, items: [] },
  { group: 'الحضور', items: [{ icon: 'calendarCheck', label: 'الحضور' }, { icon: 'cloudUp', label: 'رفع الحضور إلى Jisr' }] },
  { group: 'الإجازات', items: [{ icon: 'calendar', label: 'إدارة الإجازات' }, { icon: 'history', label: 'أرصدة الإجازات من جسر' }] },
  { group: 'الأداء', items: [{ icon: 'trending', label: 'أداء الموظفين' }, { icon: 'users', label: 'أداء جميع الموظفين' }, { icon: 'clipboard', label: 'مراجعة فريقي' }] },
  { group: 'الوثائق ودورة الحياة', items: [{ icon: 'fileText', label: 'وثائق الموظفين' }, { icon: 'file', label: 'أنواع وثائق الموظفين' }] },
  { group: 'المخالفات', items: [{ icon: 'alert', label: 'مخالفات الموظفين' }] },
];
const TILES = [
  { icon: 'clipboard', label: 'مهامي' }, { icon: 'listChecks', label: 'مهام الفريق' }, { icon: 'kanban', label: 'المشاريع' }, { icon: 'review', label: 'المراجعة', badge: 5 },
  { icon: 'sparkles', label: 'المساعد' }, { icon: 'bell', label: 'الإشعارات', badge: 9 }, { icon: 'messages', label: 'المجلس' }, { icon: 'grid', label: 'الطلبات', active: true },
];

function Sidebar({ open, onClose }) {
  return (
    <>
      <div className={'nav-scrim' + (open ? ' on' : '')} onClick={onClose} />
      <aside className={'sidebar' + (open ? ' open' : '')} aria-label="القائمة الجانبية">
        <div className="sb-head">
          <b>مساحة الموارد البشرية</b>
          <span className="sb-chip">الشؤون الإدارية</span>
        </div>
        <div className="tiles">
          {TILES.map((t) => (
            <button type="button" key={t.label} className={'tile' + (t.active ? ' active' : '')}>
              {t.badge && <span className="badge">{t.badge}</span>}
              <Icon name={t.icon} size={17} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <nav className="sb-nav">
          {NAV.map((g) => (
            <div key={g.group} className="sb-group">
              <div className="sb-group-title">{g.group}<Icon name={g.collapsed ? 'chevronLeft' : 'chevronDown'} size={12} /></div>
              {g.items.map((it) => (
                <React.Fragment key={it.label}>
                  <a href="#" className="sb-item" onClick={(e) => e.preventDefault()}><Icon name={it.icon} size={15} />{it.label}</a>
                  {it.sub && <div className="sb-sub">{it.sub.map((s) => <a key={s} href="#" onClick={(e) => e.preventDefault()}>{s}</a>)}</div>}
                </React.Fragment>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}

function Stepper({ step, onGo }) {
  const items = [{ n: 1, label: 'النوع' }, { n: 2, label: 'التفاصيل' }, { n: 3, label: 'المراجعة' }];
  return (
    <ol className="stepper" aria-label="مراحل تقديم الطلب">
      {items.map((it) => {
        const state = step === it.n ? 'current' : step > it.n ? 'done' : 'todo';
        return (
          <li key={it.n}>
            <button type="button" className={'st-' + state} disabled={state === 'todo'} onClick={() => onGo(it.n)} aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' ? <Icon name="checkCircle" size={14} /> : <span className="st-n">{it.n}</span>}
              {it.label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ———————————————————————————————————————————————————————————
// المرحلة 1: النوع
// ———————————————————————————————————————————————————————————
function StepType({ onPick, onTour }) {
  const [cat, setCat] = useState('المالية');
  const [q, setQ] = useState('');
  const list = DATA.REQUEST_TYPES.filter((r) => (cat === 'الكل' || r.category === cat) && matches(r.title + ' ' + r.desc, q));
  return (
    <div className="card type-card">
      <div className="whatsnew">
        <span className="whatsnew-ic"><Icon name="sparkles" size={15} /></span>
        <span><b>جديد: قوالب المدفوعات</b> في طلب الصرف — تعبئة تلقائية لمدفوعات المخالفات والإقامات ورخص العمل والتأمينات.</span>
        <button type="button" className="btn btn-ghost sm" onClick={onTour}>خذ جولة تعريفية</button>
      </div>
      <div className="type-search">
        <Icon name="search" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ماذا تحتاج؟ ابحث باسم النوع..." aria-label="بحث في أنواع الطلبات" />
      </div>
      <div className="recent">
        <span className="muted">طلبتها مؤخرًا:</span>
        {DATA.RECENT_TYPES.map((r) => (
          <button type="button" key={r.id} className="recent-chip" onClick={() => onPick(r.id)}><span className={'dot dot-' + r.dot} />{r.label}</button>
        ))}
      </div>
      <div className="cats" role="tablist">
        {DATA.REQUEST_CATEGORIES.map((c) => (
          <button type="button" role="tab" aria-selected={cat === c} key={c} className={'cat' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <div className="types">
        {list.map((r) => (
          <button type="button" key={r.id} className={'type' + (r.id === 'expense' ? ' featured' : '')} onClick={() => onPick(r.id)}>
            <span className={'type-ic tone-' + r.tone}><Icon name="wallet" size={17} /></span>
            <span className="type-body">
              <span className="type-title">{r.title}{r.isNew && <span className="new-chip">جديد: قوالب المدفوعات</span>}</span>
              <span className="type-desc">{r.desc}</span>
              <span className="type-meta">{r.category} · يمر على اعتماد · {r.meta}</span>
            </span>
          </button>
        ))}
        {!list.length && <div className="ss-empty">لا يوجد نوع مطابق.</div>}
      </div>
    </div>
  );
}

// ———————————————————————————————————————————————————————————
// المرحلة 2: التفاصيل
// ———————————————————————————————————————————————————————————
function DetailsForm({ form, d, ctx, showErrors, setBase, setTpl, setForm, requestKind, requestTemplate, onChangeType, onTour, onReview, onDraft, onCancel }) {
  const { kind, template, base } = form;
  const hasTpl = kind === 'payment' && template !== 'none';
  const errMap = Object.fromEntries(d.failed.map((c) => [c.key, c.msg]));
  const err = (k) => (showErrors || (k === 'amount' && base.amount !== '' && errMap[k] === 'أدخل مبلغًا أكبر من صفر') ? errMap[k] : undefined);
  const cfg = d.cfg;
  const pct = d.total ? Math.round((d.filled / d.total) * 100) : 0;

  return (
    <div className="card form-card">
      <div className="fc-head">
        <span className="fc-ic"><Icon name="wallet" size={18} /></span>
        <div className="fc-titles">
          <h2>طلب صرف (دفع أو عهدة)</h2>
          <span className="muted">الحقول المعلّمة بـ <span className="req">*</span> مطلوبة</span>
        </div>
        <button type="button" className="icon-btn" onClick={onTour} aria-label="جولة تعريفية" title="جولة تعريفية"><Icon name="help" size={16} /></button>
        <button type="button" className="btn btn-ghost sm" onClick={onChangeType}>تغيير النوع</button>
      </div>

      <div className="fc-body">
        <Field label="العنوان" hint="يُنشأ تلقائيًا من بيانات الطلب ويتحدّث مع ما تكتبه." htmlFor="f-title">
          <div className="ro-input" id="f-title" aria-live="polite">{d.title}</div>
        </Field>

        <Field label="نوع الصرف" required error={err('kind')} id="f-kind">
          <ChoiceCards
            name="kind"
            value={kind}
            onChange={requestKind}
            invalid={!!err('kind')}
            options={[
              { value: 'payment', label: 'طلب دفع', icon: 'banknote', desc: 'تحويل بنكي لمستفيد (مورد أو جهة) بفاتورة. المالية تحوّل وترفع الإثبات.' },
              { value: 'custody', label: 'شحن عهدة', icon: 'card', desc: 'شحن بطاقة عهدتك النشطة لتدفع بها بنفسك، ثم تسوّيها بالفواتير.' },
            ]}
          />
        </Field>

        {kind === 'payment' && (
          <TemplatePicker value={template} onChange={requestTemplate} dirty={hasTpl && isDirty(template, form.tpl[template])} />
        )}

        {hasTpl && (
          <div className="tpl-panel" key={template}>
            <TemplateForm id={template} st={form.tpl[template]} set={setTpl(template)} ctx={ctx} derived={d.t} showErrors={showErrors} />
          </div>
        )}

        {kind === 'payment' && (
          <>
            {hasTpl && <div className="divider"><span>بيانات طلب الدفع</span></div>}
            <div className="grid-2" id="f-payee">
              <Field
                label="المستفيد" required htmlFor="f-ben" error={err('beneficiary')}
                aside={base.beneficiaryAuto ? <span className="auto-chip"><Icon name="sparkles" size={11} /> من إعداد القالب</span> : null}
                hint={hasTpl && !cfg?.beneficiary ? 'لا يوجد مستفيد معتمد لهذا القالب — اكتب اسم الجهة المستفيدة.' : 'اسم الجهة أو الشخص الذي يُدفع له. في «تغذية» اكتب اسم البنك المراد تغذيته.'}
              >
                <TextInput id="f-ben" value={base.beneficiary} onChange={(v) => setBase({ beneficiary: v, beneficiaryAuto: false })} invalid={!!err('beneficiary')} placeholder={hasTpl && !cfg?.beneficiary ? 'مثال: أمانة منطقة الرياض' : ''} />
              </Field>
              <Field
                label="طريقة الدفع" required htmlFor="f-method" error={err('paymentMethod')}
                aside={base.methodAuto ? <span className="auto-chip"><Icon name="sparkles" size={11} /> من إعداد القالب</span> : null}
                hint={hasTpl && !cfg?.paymentMethod ? 'لا توجد طريقة دفع معتمدة لهذا القالب — اخترها.' : undefined}
              >
                <Select id="f-method" value={base.paymentMethod} onChange={(v) => setBase({ paymentMethod: v, methodAuto: false })} invalid={!!err('paymentMethod')} options={DATA.PAYMENT_METHODS.map((m) => ({ value: m.id, label: m.label }))} placeholder="اختر..." />
              </Field>
            </div>

            {!hasTpl && (
              <Field label="الفاتورة" hint="فاتورة المستفيد أو عرض سعره، ملف مرفوع من جهازك. الملف الواحد لا يُستعمل في طلبين.">
                <Uploader id="f-invoice" files={base.invoice} onChange={(f) => setBase({ invoice: f })} />
              </Field>
            )}
          </>
        )}

        {kind === 'custody' && (
          <Field label="العهدة المراد شحنها" required htmlFor="f-card" error={err('custodyCard')}>
            <Select id="f-card" value={base.custodyCard} onChange={(v) => setBase({ custodyCard: v })} invalid={!!err('custodyCard')} options={DATA.CUSTODY_CARDS.map((c) => ({ value: c.id, label: `${c.label} — الرصيد ${fmtMoney(c.balance)}` }))} />
          </Field>
        )}

        {hasTpl ? (
          <Field label="المبلغ (ر.س)" required id="f-amount">
            <div className="linked">
              <Icon name="link" size={14} />
              <b className="linked-amt">{d.amount > 0 ? fmtMoney(d.amount) : '—'}</b>
              <span className="muted">مرتبط بقيمة القالب ويتحدّث تلقائيًا</span>
            </div>
          </Field>
        ) : kind ? (
          <Field label="المبلغ (ر.س)" required htmlFor="f-amount" error={err('amount')}>
            <MoneyInput id="f-amount" value={base.amount} onChange={(v) => setBase({ amount: v })} invalid={!!err('amount')} />
          </Field>
        ) : null}

        {kind && (
          <Field
            label="سبب الصرف" required htmlFor="f-reason" error={err('reason')}
            aside={hasTpl ? (base.reasonOverride == null
              ? <span className="auto-chip"><Icon name="sparkles" size={11} /> يُنشأ تلقائيًا</span>
              : <button type="button" className="link-btn" onClick={() => setBase({ reasonOverride: null })}><Icon name="rotate" size={12} /> استعادة النص التلقائي</button>) : null}
            hint={hasTpl && base.reasonOverride != null ? 'عدّلت السبب يدويًا، فلن يتحدّث مع بيانات القالب.' : 'ما الذي يُدفع ولماذا. لا تكتب الآيبان ولا رقم البطاقة هنا.'}
          >
            <Textarea id="f-reason" value={hasTpl ? d.reason : base.reason} onChange={(v) => (hasTpl ? setBase({ reasonOverride: v }) : setBase({ reason: v }))} invalid={!!err('reason')} />
          </Field>
        )}

        {kind && (
          <Field label="المرفقات" hint="عروض أسعار أو لقطات شاشة أو أي مستند يدعم الطلب.">
            <Uploader id="f-attach" files={base.attachments} onChange={(f) => setBase({ attachments: f })} />
          </Field>
        )}

        {kind && (
          <div className={'extra' + (form.extraOpen ? ' open' : '')}>
            <button type="button" className="extra-toggle" onClick={() => setForm((f) => ({ ...f, extraOpen: !f.extraOpen }))} aria-expanded={form.extraOpen}>
              <Icon name="chevronLeft" size={14} className="extra-caret" />
              تفاصيل إضافية (اختيارية): الوصف، الأولوية، تاريخ الاستحقاق، بند الميزانية
            </button>
            {form.extraOpen && (
              <div className="extra-body">
                <Field label="الوصف" htmlFor="f-desc"><Textarea id="f-desc" rows={2} value={base.description} onChange={(v) => setBase({ description: v })} /></Field>
                <div className="grid-2">
                  <Field label="الأولوية">
                    <Segmented name="prio" value={base.priority} onChange={(v) => setBase({ priority: v })} options={[{ value: 'normal', label: 'عادية' }, { value: 'urgent', label: 'عاجلة' }]} />
                  </Field>
                  <Field label="تاريخ الاستحقاق" htmlFor="f-due"><input id="f-due" type="date" className="input" value={base.dueDate} min={ctx.today} onChange={(e) => setBase({ dueDate: e.target.value })} /></Field>
                </div>
                <Field label="بند الميزانية" htmlFor="f-budget" hint={d.cfg ? 'محدد افتراضيًا من إعداد القالب، ويمكن تغييره.' : 'يُحجز المبلغ من هذا البند عند التقديم.'}>
                  <Select id="f-budget" value={base.budgetLine || d.budget.line.id} onChange={(v) => setBase({ budgetLine: v })} options={DATA.BUDGET_LINES.map((b) => ({ value: b.id, label: `${b.name} — المتاح ${fmtMoney(b.total - b.reserved - b.spent)}` }))} />
                </Field>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="fc-foot">
        <div className="progress">
          <div className="progress-bar"><span style={{ width: pct + '%' }} /></div>
          <span className="muted">{d.filled} من {d.total} مطلوبة</span>
        </div>
        <div className="fc-actions">
          <button type="button" className="btn btn-text" onClick={onCancel}>إلغاء</button>
          <button type="button" className="btn btn-ghost" onClick={onDraft}>حفظ كمسودة</button>
          <button type="button" className="btn btn-primary" onClick={onReview}>متابعة للمراجعة <Icon name="arrowLeft" size={15} /></button>
        </div>
      </div>
    </div>
  );
}

function TemplatePicker({ value, onChange }) {
  const opts = [{ id: 'none', name: 'بدون قالب', icon: 'noTemplate', desc: 'نموذج طلب الدفع الاعتيادي' }, ...TEMPLATES];
  const ref = useRef(null);
  const onKey = (e, i) => {
    const dir = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + opts.length) % opts.length;
    ref.current?.querySelectorAll('[role=radio]')[next]?.focus();
  };
  return (
    <section className="tpl-pick" aria-labelledby="tpl-pick-title">
      <div className="tpl-pick-head">
        <span className="tpl-pick-ic"><Icon name="sparkles" size={15} /></span>
        <div>
          <div className="tpl-pick-title" id="tpl-pick-title">قوالب المدفوعات <span className="opt-chip">اختياري</span></div>
          <div className="muted small">اختر قالبًا لتُعبّأ بيانات الطلب تلقائيًا، أو تابع بدون قالب.</div>
        </div>
      </div>
      <div className="tpl-grid" role="radiogroup" aria-labelledby="tpl-pick-title" ref={ref}>
        {opts.map((o, i) => {
          const on = value === o.id;
          return (
            <button
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              key={o.id}
              className={'tpl' + (on ? ' on' : '') + (o.id === 'none' ? ' none' : '')}
              onClick={() => onChange(o.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="tpl-ic"><Icon name={o.icon} size={17} /></span>
              <span className="tpl-txt">
                <span className="tpl-name">{o.name}</span>
                <span className="tpl-desc">{o.desc}</span>
              </span>
              {on && <span className="tpl-check"><Icon name="check" size={11} stroke={3} /></span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ———————————————————————————————————————————————————————————
// اللوحة الجانبية: أين سيذهب طلبك؟ + الميزانية
// ———————————————————————————————————————————————————————————
function SidePanel({ d, form }) {
  const b = d.budget;
  const usedPct = Math.min(100, ((b.line.spent + b.line.reserved) / b.line.total) * 100);
  const thisPct = Math.min(100 - usedPct, (b.reserve / b.line.total) * 100);
  return (
    <aside className="side">
      <div className="card route">
        <h3>أين سيذهب طلبك؟</h3>
        <ol className="route-list">
          <li className="you"><span className="rn">أنت</span><div><b>تقدّم الطلب</b><small>•</small></div></li>
          {DATA.APPROVAL_JOURNEY.map((s) => {
            const dyn = s.dynamicMin != null;
            const skip = dyn && d.amount > 0 && !d.ceo;
            return (
              <li key={s.n} className={skip ? 'skip' : dyn && d.ceo ? 'hot' : ''}>
                <span className="rn">{s.n}</span>
                <div>
                  <b>{s.title}</b>
                  <small>{dyn ? (d.amount > 0 ? (d.ceo ? `مطلوب — المبلغ ${fmtMoney(s.dynamicMin)} أو أكثر` : `يُتخطّى — المبلغ أقل من ${fmtMoney(s.dynamicMin)}`) : s.sub) : s.sub}</small>
                </div>
              </li>
            );
          })}
          <li className="dest"><span className="rn"><Icon name="landmark" size={13} /></span><div><b>المالية</b><small>الإدارة المستلمة للتنفيذ</small></div></li>
        </ol>
        <p className="route-note">هذا الطلب يحتاج اعتماد قبل إرساله للقسم المستلم.{form.template !== 'none' && form.kind === 'payment' ? ' القالب لا يغيّر مسار الاعتماد.' : ''}</p>
        <div className="route-sla"><Icon name="clock" size={14} /> المهلة المعتادة: 5 أيام</div>
      </div>

      <div className="card budget">
        <h3><Icon name="pie" size={15} /> الأثر على الميزانية</h3>
        <div className="budget-line">{b.line.name} <span className="muted">· {b.line.year}</span></div>
        <div className="budget-bar" aria-hidden="true">
          <span className="used" style={{ width: usedPct + '%' }} />
          <span className={'this' + (b.over ? ' over' : '')} style={{ width: thisPct + '%' }} />
        </div>
        <dl className="budget-kv">
          <div><dt>المتاح قبل الطلب</dt><dd>{fmtMoney(b.available)}</dd></div>
          <div><dt>يُحجز عند التقديم</dt><dd className="acc">{b.reserve ? fmtMoney(b.reserve) : '—'}</dd></div>
          <div><dt>المتاح بعد الحجز</dt><dd className={b.after < 0 ? 'bad' : ''}>{fmtMoney(b.after)}</dd></div>
        </dl>
        {b.over && <div className="mini-note bad"><Icon name="alert" size={13} /> المبلغ يتجاوز المتاح في البند، فيمرّ الطلب بمراحل الاستثناء.</div>}
      </div>

      <div className="card side-desc">
        طلب دفع لمستفيد بتحويل بنكي، أو شحن بطاقة عهدتك. يُحجز المبلغ من بند ميزانية قسمك عند التقديم، ويُحسب صرفًا فعليًا عند التحويل أو الشحن، ويعود متاحًا إن رُفض الطلب أو أُلغي. بلا بند أو فوق المتاح يمر بمراحل الاستثناء.
      </div>

      <div className="card side-next">
        <h4>ما سيحدث عند الإرسال</h4>
        <ul>
          <li>يُحجز المبلغ من بند ميزانية قسمك.</li>
          <li>يصل الطلب إلى مديرك المباشر للاعتماد.</li>
          <li>تصلك الإشعارات عند كل مرحلة، ويُسجَّل كل إجراء في سجل العمليات.</li>
          {form.kind === 'payment' && form.template !== 'none' && <li>تحديد متحمّل التكلفة تصنيف مالي فقط، ولا ينفّذ خصمًا تلقائيًا.</li>}
        </ul>
      </div>
    </aside>
  );
}

// ———————————————————————————————————————————————————————————
// المرحلة 3: المراجعة
// ———————————————————————————————————————————————————————————
function RSection({ title, icon, onEdit, children }) {
  return (
    <section className="rsec">
      <div className="rsec-head">
        <Icon name={icon} size={15} className="tsec-ic" />
        <h4>{title}</h4>
        {onEdit && <button type="button" className="link-btn" onClick={onEdit}><Icon name="pencil" size={12} /> تعديل</button>}
      </div>
      {children}
    </section>
  );
}

function Review({ form, d, ctx, onEdit, onSubmit, onDraft, submitting }) {
  const hasTpl = form.kind === 'payment' && form.template !== 'none';
  const tpl = hasTpl ? templateById(form.template) : null;
  const tAnchor = hasTpl ? 'tpl-' + form.template + '-' : '';
  return (
    <div className="card review">
      <div className="fc-head">
        <span className="fc-ic"><Icon name="clipboard" size={18} /></span>
        <div className="fc-titles">
          <h2>مراجعة الطلب قبل الإرسال</h2>
          <span className="muted">تأكّد من البيانات؛ يمكنك الرجوع والتعديل دون فقدان ما أدخلته.</span>
        </div>
      </div>

      <div className="rv-hero">
        <div>
          <div className="muted small">عنوان الطلب</div>
          <div className="rv-title">{d.title}</div>
          <div className="rv-tags">
            <span className="chip chip-na">طلب صرف — {d.kindLabel}</span>
            {tpl && <span className="chip chip-acc"><Icon name={tpl.icon} size={12} /> {tpl.name}</span>}
            {form.base.priority === 'urgent' && <span className="chip chip-bad">عاجل</span>}
          </div>
        </div>
        <div className="rv-amount">
          <div className="muted small">إجمالي المبلغ</div>
          <div className="rv-amount-v">{fmtMoney(d.amount)}</div>
        </div>
      </div>

      <div className="rv-body">
        <RSection title="نوع الطلب والقالب" icon="wallet" onEdit={() => onEdit('f-kind')}>
          <div className="kv">
            <div><span>نوع الصرف</span><b>{d.kindLabel}</b></div>
            <div><span>قالب المدفوعات</span><b>{d.templateName}</b></div>
          </div>
        </RSection>

        {hasTpl && (
          <RSection title={'تفاصيل القالب — ' + tpl.name} icon={tpl.icon} onEdit={() => onEdit(tAnchor + (form.template === 'gosi' ? 'period' : form.template === 'workPermits' ? 'emps' : form.template === 'municipal' ? 'branch' : form.template === 'residency' ? 'emp' : 'vehicle'))}>
            <div className="kv">
              {d.t.details.map(([k, v, o = {}]) => <div key={k}><span>{k}</span><b className={o.mono ? 'mono' : ''}>{typeof v === 'string' ? <bdi>{v}</bdi> : v}</b></div>)}
            </div>
            {form.template === 'workPermits' && d.t.people?.length > 0 && (
              <div className="rv-people">
                <div className="muted small">الموظفون المشمولون ({d.t.people.length})</div>
                <div className="rv-table">
                  {d.t.people.map((e) => (
                    <div key={e.id} className="rv-tr"><span>{e.name}</span><span className="mono muted"><bdi>{e.number}</bdi></span><span className="mono"><bdi>{e.iqama.number}</bdi></span><span className="muted">{e.workPermitExpiry ? fmtDate(e.workPermitExpiry) : 'غير متوفر'}</span></div>
                  ))}
                </div>
              </div>
            )}
            {form.template === 'residency' && <div className="mini-note"><Icon name="info" size={13} /> تاريخ الانتهاء المتوقع تقديري، ولن يُحدَّث سجل الموظف بهذا الطلب.</div>}
          </RSection>
        )}

        {hasTpl && d.t.bearer && (
          <RSection title="متحمّل التكلفة" icon="scale" onEdit={() => onEdit(tAnchor + 'bearer')}>
            <div className="kv"><div><span>يتحمّلها</span><b>{d.t.bearer.label}</b></div></div>
            {d.t.bearer.rows.length > 0 && (
              <div className="rv-table">
                {d.t.bearer.rows.map((r) => (
                  <div key={r.number} className="rv-tr two"><span>{r.name} <small className="muted mono"><bdi>{r.number}</bdi></small></span><b>{fmtMoney(r.amount)}</b></div>
                ))}
                {d.t.bearer.rows.length > 1 && <div className="rv-tr two total"><span>الإجمالي</span><b>{fmtMoney(d.t.bearer.rows.reduce((s, r) => s + r.amount, 0))}</b></div>}
              </div>
            )}
            <div className="mini-note"><Icon name="info" size={13} /> تصنيف مالي فقط؛ لا خصم تلقائي من الراتب ولا قيد على جاري المالك قبل استكمال الإجراءات والاعتمادات.</div>
          </RSection>
        )}

        <RSection title="المستفيد والدفع" icon="banknote" onEdit={() => onEdit(form.kind === 'custody' ? 'f-card' : 'f-ben')}>
          <div className="kv">
            {form.kind === 'payment' ? <>
              <div><span>المستفيد</span><b>{form.base.beneficiary}</b></div>
              <div><span>طريقة الدفع</span><b>{d.method?.label}</b></div>
            </> : <div><span>العهدة</span><b>{d.card?.label}</b></div>}
            <div className="wide"><span>سبب الصرف</span><b className="pre">{d.reason}</b></div>
            {form.base.description && <div className="wide"><span>الوصف</span><b className="pre">{form.base.description}</b></div>}
            {form.base.dueDate && <div><span>تاريخ الاستحقاق</span><b>{fmtDate(form.base.dueDate)}</b></div>}
          </div>
        </RSection>

        <RSection title={`المرفقات (${d.files.length})`} icon="paperclip" onEdit={() => onEdit('f-attach')}>
          {d.files.length ? (
            <ul className="files">
              {d.files.map((f) => (
                <li key={f.id} className="file">
                  <span className="file-ic"><Icon name={f.kind === 'ref' ? 'link' : 'paperclip'} size={14} /></span>
                  <span className="file-name">{f.name}</span>
                  <span className="file-meta">{f.group}{f.size ? ' · ' + fmtSize(f.size) : ''}</span>
                </li>
              ))}
            </ul>
          ) : <div className="muted small">لا توجد مرفقات.</div>}
        </RSection>

        <RSection title="البيانات المالية" icon="pie" onEdit={() => onEdit('f-budget')}>
          <div className="kv">
            <div><span>بند الميزانية</span><b>{d.budget.line.name}</b></div>
            <div><span>مركز التكلفة</span><b>{ctx.user.department}</b></div>
            <div><span>المتاح قبل الطلب</span><b>{fmtMoney(d.budget.available)}</b></div>
            <div><span>يُحجز عند التقديم</span><b className="acc">{fmtMoney(d.budget.reserve)}</b></div>
            <div><span>المتاح بعد الحجز</span><b className={d.budget.after < 0 ? 'bad' : ''}>{fmtMoney(d.budget.after)}</b></div>
            {hasTpl && <div><span>التصنيف المالي</span><b>{d.t.classification}</b></div>}
          </div>
          {d.budget.over && <div className="mini-note bad"><Icon name="alert" size={13} /> فوق المتاح — سيمرّ بمراحل الاستثناء.</div>}
        </RSection>

        <RSection title="رحلة الاعتمادات" icon="route">
          <ol className="journey">
            <li className="j-you">أنت</li>
            {DATA.APPROVAL_JOURNEY.filter((s) => !(s.dynamicMin != null && !d.ceo)).map((s) => <li key={s.n}>{s.title}</li>)}
            <li className="j-dest">المالية</li>
          </ol>
          {!d.ceo && <div className="muted small">«اعتماد الرئيس التنفيذي» يُتخطّى لأن المبلغ أقل من {fmtMoney(5000)}.</div>}
        </RSection>
      </div>

      <div className="fc-foot">
        <button type="button" className="btn btn-text" onClick={() => onEdit()}><Icon name="arrowRight" size={15} /> رجوع للتعديل</button>
        <div className="fc-actions">
          <button type="button" className="btn btn-ghost" onClick={onDraft} disabled={submitting}>حفظ كمسودة</button>
          <button type="button" className="btn btn-primary" onClick={onSubmit} disabled={submitting}>
            {submitting ? <><span className="spin" /> جارٍ الإرسال...</> : <>إرسال الطلب <Icon name="send" size={15} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ———————————————————————————————————————————————————————————
// بعد الإرسال
// ———————————————————————————————————————————————————————————
function Done({ done, onNew }) {
  const { req, snapshot: d, time, budget } = done;
  const log = [
    { t: time, text: 'أُنشئ الطلب وأُرسل', who: req.requester },
    { t: time, text: `حُجز ${fmtMoney(budget.reserve)} من بند «${budget.line.name}»`, who: 'النظام' },
    { t: time, text: 'أُحيل إلى: اعتماد المدير المباشر', who: 'النظام' },
  ];
  return (
    <div className="card done">
      <div className="done-head">
        <span className="done-ic"><Icon name="checkCircle" size={28} /></span>
        <div>
          <h2>أُرسل الطلب <bdi className="mono">{req.id}</bdi></h2>
          <p className="muted">{req.title} — {fmtMoney(req.amount)}</p>
        </div>
      </div>
      <div className="done-grid">
        <div className="done-box">
          <div className="muted small">الحالة الآن</div>
          <b>بانتظار اعتماد المدير المباشر</b>
          <div className="muted small">الخطوة 1 من {d.ceo ? 12 : 11}</div>
        </div>
        <div className="done-box">
          <div className="muted small">قالب المدفوعات</div>
          <b>{d.templateName}</b>
          <div className="muted small">{d.kindLabel}</div>
        </div>
        <div className="done-box">
          <div className="muted small">المحجوز من الميزانية</div>
          <b>{fmtMoney(budget.reserve)}</b>
          <div className="muted small">{budget.line.name}</div>
        </div>
      </div>
      <div className="log">
        <h4><Icon name="history" size={15} /> سجل العمليات</h4>
        <ol>
          {log.map((l, i) => <li key={i}><span className="log-t mono">{l.t}</span><span>{l.text}</span><span className="muted">{l.who}</span></li>)}
        </ol>
      </div>
      <Notice tone="info" title="عملية محاكاة">لم يُرسل أي شيء لنظام مالي حقيقي ولم تُنفَّذ أي عملية دفع. أصبح رقم المخالفة أو السداد أو شهر الفاتورة مسجّلًا في هذه الجلسة، فجرّب إدخاله مرة أخرى لترى تنبيه التكرار.</Notice>
      <div className="fc-actions end">
        <button type="button" className="btn btn-primary" onClick={onNew}>تقديم طلب جديد</button>
      </div>
    </div>
  );
}

// ———————————————————————————————————————————————————————————
// شريط أدوات النموذج التجريبي (ليس جزءًا من المنصة)
// ———————————————————————————————————————————————————————————
function PrototypeBar({ users, userId, onUser, onReset, sessionCount, onTour }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={'proto' + (open ? ' open' : '')}>
      <button type="button" className="proto-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="flask" size={14} /> نموذج تجريبي
      </button>
      {open && (
        <div className="proto-body">
          <div className="muted small">ليست جزءًا من المنصة — لتجربة الصلاحيات وإعادة الضبط.</div>
          <label className="field-label" htmlFor="proto-user">العرض بصلاحيات</label>
          <Select id="proto-user" value={userId} onChange={onUser} options={users.map((u) => ({ value: u.id, label: `${u.role} — ${u.name}` }))} />
          <div className="muted small">{users.find((u) => u.id === userId).scope.employees === 'all' ? 'يرى جميع الموظفين والمركبات وبيانات المنشأة.' : 'يرى موظفي ومركبات قسم التشغيل فقط، ولا يرى بيانات المنشأة.'}</div>
          <div className="muted small">طلبات أُرسلت في هذه الجلسة: {sessionCount}</div>
          <button type="button" className="btn btn-ghost sm" onClick={onReset}><Icon name="rotate" size={13} /> إعادة ضبط النموذج</button>
          <button type="button" className="btn btn-ghost sm" onClick={onTour}><Icon name="sparkles" size={13} /> إعادة الجولة التعريفية</button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
