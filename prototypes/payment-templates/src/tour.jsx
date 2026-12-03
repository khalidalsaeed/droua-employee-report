import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';

// جولة تعريفية: تسليط الضوء على عنصر حقيقي في الصفحة + بطاقة شرح.
// كل خطوة: { target: selector | null (وسط الشاشة), title, body, prepare?: () => void, placement? }
const PAD = 8;
const GAP = 12;

export const TOUR_KEY = 'droua-payment-templates-tour-v1';
export const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return false; } };
export const markTourSeen = () => { try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* تجاهل */ } };

export function Tour({ steps, index, onIndex, onClose, onFinish }) {
  const step = steps[index];
  const [rect, setRect] = useState(null);
  const [box, setBox] = useState({ w: 340, h: 180 });
  const cardRef = useRef(null);
  const nextRef = useRef(null);

  const measure = useCallback(() => {
    if (!step?.target) { setRect(null); return; }
    const el = document.querySelector(step.target);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step]);

  // تجهيز الحالة ثم التمرير للعنصر ثم القياس
  useEffect(() => {
    let alive = true;
    step?.prepare?.();
    setRect(null);
    const t1 = setTimeout(() => {
      if (!alive) return;
      const el = step?.target && document.querySelector(step.target);
      if (el) {
        const r = el.getBoundingClientRect();
        const fits = r.height < window.innerHeight - 200;
        el.scrollIntoView({ behavior: 'smooth', block: fits ? 'center' : 'start' });
      }
    }, 80);
    const t2 = setTimeout(() => { if (alive) measure(); }, 520);
    const t3 = setTimeout(() => { if (alive) { measure(); nextRef.current?.focus(); } }, 800);
    return () => { alive = false; clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0;
    const h = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    window.addEventListener('resize', h);
    window.addEventListener('scroll', h, true);
    return () => { window.removeEventListener('resize', h); window.removeEventListener('scroll', h, true); cancelAnimationFrame(raf); };
  }, [measure]);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      if (Math.abs(r.width - box.w) > 1 || Math.abs(r.height - box.h) > 1) setBox({ w: r.width, h: r.height });
    }
  });

  const last = index === steps.length - 1;
  const next = () => (last ? onFinish() : onIndex(index + 1));
  const prev = () => index > 0 && onIndex(index - 1);

  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') { e.preventDefault(); next(); } // RTL: اليسار = التالي
      else if (e.key === 'ArrowRight') { e.preventDefault(); prev(); }
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  });

  if (!step) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw < 640;

  // موضع البطاقة: أسفل العنصر، أو أعلاه، أو بجانبه، وإلا في أسفل الشاشة
  let style;
  if (!step.target || !rect) {
    style = { top: Math.max(16, (vh - box.h) / 2), left: Math.max(16, (vw - box.w) / 2) };
  } else if (narrow) {
    const below = rect.top + rect.height + GAP;
    style = below + box.h < vh - 12
      ? { top: below, left: 12, right: 12 }
      : rect.top - GAP - box.h > 12 ? { top: rect.top - GAP - box.h, left: 12, right: 12 } : { bottom: 12, left: 12, right: 12 };
  } else {
    const clampX = (x) => Math.min(Math.max(12, x), vw - box.w - 12);
    const clampY = (y) => Math.min(Math.max(12, y), vh - box.h - 12);
    const cx = rect.left + rect.width / 2 - box.w / 2;
    if (rect.top + rect.height + GAP + box.h < vh - 12) style = { top: rect.top + rect.height + GAP, left: clampX(cx) };
    else if (rect.top - GAP - box.h > 12) style = { top: rect.top - GAP - box.h, left: clampX(cx) };
    else if (rect.left - GAP - box.w > 12) style = { top: clampY(rect.top), left: rect.left - GAP - box.w };
    else if (rect.left + rect.width + GAP + box.w < vw - 12) style = { top: clampY(rect.top), left: rect.left + rect.width + GAP };
    else style = { bottom: 16, left: clampX(cx) };
  }

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={'جولة تعريفية: ' + step.title}>
      {rect ? (
        <div className="tour-spot" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-block" onClick={(e) => e.stopPropagation()} />
      <div className={'tour-card' + (!step.target ? ' center' : '')} style={style} ref={cardRef}>
        {step.badge && <div className="tour-badge"><Icon name="sparkles" size={12} /> {step.badge}</div>}
        <div className="tour-head">
          <h3>{step.title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق الجولة"><Icon name="x" size={15} /></button>
        </div>
        <div className="tour-body">{step.body}</div>
        <div className="tour-foot">
          <div className="tour-dots" aria-label={`الخطوة ${index + 1} من ${steps.length}`}>
            {steps.map((_, i) => <span key={i} className={i === index ? 'on' : i < index ? 'past' : ''} />)}
          </div>
          <span className="tour-count">{index + 1} من {steps.length}</span>
          <span className="grow" />
          {index > 0 && <button type="button" className="btn btn-text sm" onClick={prev}>السابق</button>}
          <button type="button" className="btn btn-primary sm" onClick={next} ref={nextRef}>
            {last ? (step.finishLabel || 'إنهاء') : index === 0 ? 'ابدأ الجولة' : 'التالي'}
            {!last && <Icon name="arrowLeft" size={13} />}
          </button>
        </div>
        {index === 0 && <button type="button" className="tour-skip" onClick={onClose}>لاحقًا</button>}
      </div>
    </div>
  );
}
