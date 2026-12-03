import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './icons.jsx';
import { fmtSize, matches, sanitizeAmountInput, toArabicDigits, uid, MONTHS } from './utils.js';

export function useOutside(ref, fn, active = true) {
  useEffect(() => {
    if (!active) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) fn(); };
    document.addEventListener('mousedown', h);
    document.addEventListener('touchstart', h);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('touchstart', h); };
  }, [active, fn, ref]);
}

export function Field({ label, required, hint, error, children, htmlFor, aside, className = '', id }) {
  return (
    <div className={'field ' + className + (error ? ' has-error' : '')} id={id}>
      {label && (
        <div className="field-head">
          <label htmlFor={htmlFor} className="field-label">
            {label} {required && <span className="req">*</span>}
          </label>
          {aside}
        </div>
      )}
      {children}
      {error ? (
        <div className="field-error" role="alert"><Icon name="alert" size={13} /> {error}</div>
      ) : hint ? (
        <div className="field-hint">{hint}</div>
      ) : null}
    </div>
  );
}

export function TextInput({ id, value, onChange, placeholder, invalid, dir, mono, ...rest }) {
  return (
    <input
      id={id}
      className={'input' + (invalid ? ' invalid' : '') + (mono ? ' mono' : '')}
      value={value}
      dir={dir}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  );
}

export function MoneyInput({ id, value, onChange, placeholder = 'المبلغ', invalid, small }) {
  return (
    <div className={'money' + (invalid ? ' invalid' : '') + (small ? ' small' : '')}>
      <input
        id={id}
        className="input"
        inputMode="decimal"
        dir="ltr"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(sanitizeAmountInput(e.target.value))}
        onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === '+') e.preventDefault(); }}
      />
      <span className="money-unit">ر.س</span>
    </div>
  );
}

export function Textarea({ id, value, onChange, placeholder, invalid, rows = 3 }) {
  return (
    <textarea
      id={id}
      className={'input textarea' + (invalid ? ' invalid' : '')}
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Select({ id, value, onChange, options, placeholder = 'اختر...', invalid }) {
  return (
    <div className={'select' + (invalid ? ' invalid' : '')}>
      <select id={id} value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <Icon name="chevronDown" size={14} />
    </div>
  );
}

// قائمة قابلة للبحث (اختيار مفرد)
export function SearchSelect({
  id, options, value, onChange, placeholder, getKey = (o) => o.id, getSearch, renderOption, renderValue,
  emptyText = 'لا توجد نتائج مطابقة', invalid, searchPlaceholder = 'ابحث...', disabled,
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const ref = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const close = React.useCallback(() => setOpen(false), []);
  useOutside(ref, close, open);
  const filtered = useMemo(() => options.filter((o) => matches(getSearch(o), q)), [options, q, getSearch]);
  const selected = options.find((o) => getKey(o) === value);

  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.children[hi];
    el?.scrollIntoView({ block: 'nearest' });
  }, [hi, open]);

  const choose = (o) => { onChange(getKey(o)); setOpen(false); setQ(''); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (filtered[hi]) choose(filtered[hi]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  return (
    <div className={'ss' + (open ? ' open' : '')} ref={ref}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        className={'ss-trigger' + (invalid ? ' invalid' : '') + (selected ? ' has-value' : '')}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { setOpen((o) => !o); setQ(''); setTimeout(() => inputRef.current?.focus(), 0); }}
      >
        <span className="ss-value">{selected ? renderValue(selected) : <span className="ph">{placeholder}</span>}</span>
        <Icon name="chevronDown" size={14} className="ss-caret" />
      </button>
      {open && (
        <div className="ss-pop">
          <div className="ss-search">
            <Icon name="search" size={14} />
            <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
            {q && <button type="button" className="icon-btn xs" onClick={() => setQ('')} aria-label="مسح البحث"><Icon name="x" size={12} /></button>}
          </div>
          <div className="ss-list" role="listbox" ref={listRef}>
            {filtered.length ? filtered.map((o, i) => (
              <div
                key={getKey(o)}
                role="option"
                aria-selected={getKey(o) === value}
                className={'ss-opt' + (i === hi ? ' hi' : '') + (getKey(o) === value ? ' sel' : '')}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => { e.preventDefault(); choose(o); }}
              >
                <div className="ss-opt-body">{renderOption(o)}</div>
                {getKey(o) === value && <Icon name="check" size={14} className="ss-check" />}
              </div>
            )) : <div className="ss-empty">{emptyText}</div>}
          </div>
          <div className="ss-foot">{filtered.length} من {options.length}</div>
        </div>
      )}
    </div>
  );
}

// بطاقات اختيار (راديو) بنمط «نوع الصرف» في المنصة
export function ChoiceCards({ name, value, onChange, options, cols = 2, invalid, size }) {
  return (
    <div className={'choices cols-' + cols + (size ? ' ' + size : '') + (invalid ? ' invalid' : '')} role="radiogroup">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <label key={o.value} className={'choice' + (on ? ' on' : '')}>
            <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} />
            {o.icon && <span className="choice-ic"><Icon name={o.icon} size={size === 'sm' ? 15 : 17} /></span>}
            <span className="choice-txt">
              <span className="choice-title">{o.label}</span>
              {o.desc && <span className="choice-desc">{o.desc}</span>}
            </span>
            <span className="radio-dot" aria-hidden="true" />
          </label>
        );
      })}
    </div>
  );
}

export function Segmented({ value, onChange, options, name, invalid }) {
  return (
    <div className={'seg' + (invalid ? ' invalid' : '')} role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className={'seg-opt' + (value === o.value ? ' on' : '')}>
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.icon && <Icon name={o.icon} size={14} />}
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, indeterminate, id }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!indeterminate; }, [indeterminate]);
  return (
    <label className="cb">
      <input id={id} ref={ref} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="cb-box" aria-hidden="true"><Icon name={indeterminate ? 'minus' : 'check'} size={12} stroke={3} /></span>
      {label && <span className="cb-label">{label}</span>}
    </label>
  );
}

// منطقة الرفع — نفس نمط «اسحب المستندات هنا أو اخترها من جهازك»
export function Uploader({ id, files, onChange, invalid, hint, maxFiles = 20, maxMb = 50 }) {
  const [drag, setDrag] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [refText, setRefText] = useState('');
  const [err, setErr] = useState('');
  const inputRef = useRef(null);

  const add = (list) => {
    setErr('');
    const incoming = Array.from(list || []);
    const room = maxFiles - files.length;
    if (incoming.length > room) setErr(`يمكن إرفاق ${maxFiles} مستندًا كحد أقصى — المتبقي ${room}.`);
    const ok = [];
    incoming.slice(0, Math.max(room, 0)).forEach((f) => {
      if (f.size > maxMb * 1024 * 1024) setErr(`«${f.name}» أكبر من ${maxMb} م.ب.`);
      else ok.push({ id: uid('f'), kind: 'file', name: f.name, size: f.size, type: f.type });
    });
    if (ok.length) onChange([...files, ...ok]);
  };
  const addRef = () => {
    const t = refText.trim();
    if (!t) return;
    onChange([...files, { id: uid('r'), kind: 'ref', name: t }]);
    setRefText(''); setRefOpen(false);
  };

  return (
    <div className="upl-wrap">
      <div
        id={id}
        className={'upl' + (drag ? ' drag' : '') + (invalid ? ' invalid' : '')}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
      >
        <Icon name="cloudUp" size={20} className="upl-ic" />
        <div className="upl-title">اسحب المستندات هنا أو اخترها من جهازك</div>
        <div className="upl-sub">يمكن إرفاق أكثر من مستند — المتبقي {Math.max(maxFiles - files.length, 0)} من {maxFiles}، وحد {maxMb} م.ب للملف.</div>
        <button type="button" className="btn btn-ghost sm" onClick={() => inputRef.current?.click()}>اختيار ملفات</button>
        <input ref={inputRef} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul className="files">
          {files.map((f) => (
            <li key={f.id} className="file">
              <span className="file-ic"><Icon name={f.kind === 'ref' ? 'link' : 'paperclip'} size={14} /></span>
              <span className="file-name" title={f.name}>{f.name}</span>
              <span className="file-meta">{f.kind === 'ref' ? 'مرجع يدوي' : fmtSize(f.size)}</span>
              <button type="button" className="icon-btn xs" aria-label={'إزالة ' + f.name} onClick={() => onChange(files.filter((x) => x.id !== f.id))}>
                <Icon name="trash" size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {err && <div className="field-error"><Icon name="alert" size={13} /> {err}</div>}
      {refOpen ? (
        <div className="ref-row">
          <input className="input" autoFocus value={refText} onChange={(e) => setRefText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRef(); } if (e.key === 'Escape') setRefOpen(false); }} placeholder="رقم المرجع أو رابط المستند" />
          <button type="button" className="btn btn-ghost sm" onClick={addRef}>إضافة</button>
          <button type="button" className="btn btn-text sm" onClick={() => setRefOpen(false)}>إلغاء</button>
        </div>
      ) : (
        <button type="button" className="link-btn" onClick={() => setRefOpen(true)}>إدخال مرجع يدويًا</button>
      )}
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

// اختيار الشهر والسنة
export function MonthPicker({ id, value, onChange, max, invalid, placeholder = 'اختر الشهر' }) {
  const [open, setOpen] = useState(false);
  const [maxY, maxM] = max.split('-').map(Number);
  const [year, setYear] = useState(value ? Number(value.slice(0, 4)) : maxY);
  const ref = useRef(null);
  const close = React.useCallback(() => setOpen(false), []);
  useOutside(ref, close, open);
  const [vy, vm] = value ? value.split('-').map(Number) : [null, null];
  return (
    <div className={'mp' + (open ? ' open' : '')} ref={ref}>
      <button type="button" id={id} className={'ss-trigger' + (invalid ? ' invalid' : '') + (value ? ' has-value' : '')} onClick={() => { setOpen((o) => !o); if (value) setYear(vy); }} aria-expanded={open}>
        <span className="ss-value">
          <Icon name="calendar" size={15} className="muted-ic" />
          {value ? <strong>{MONTHS[vm - 1]} {vy}</strong> : <span className="ph">{placeholder}</span>}
        </span>
        <Icon name="chevronDown" size={14} className="ss-caret" />
      </button>
      {open && (
        <div className="mp-pop" role="dialog" aria-label="اختيار شهر الفاتورة">
          <div className="mp-head">
            <button type="button" className="icon-btn" aria-label="السنة السابقة" disabled={year <= maxY - 3} onClick={() => setYear((y) => y - 1)}><Icon name="chevronRight" size={16} /></button>
            <strong>{year}</strong>
            <button type="button" className="icon-btn" aria-label="السنة التالية" disabled={year >= maxY} onClick={() => setYear((y) => y + 1)}><Icon name="chevronLeft" size={16} /></button>
          </div>
          <div className="mp-grid">
            {MONTHS.map((m, i) => {
              const future = year > maxY || (year === maxY && i + 1 > maxM);
              const on = vy === year && vm === i + 1;
              return (
                <button
                  type="button"
                  key={m}
                  disabled={future}
                  title={future ? 'لم تصدر فاتورة هذا الشهر بعد' : ''}
                  className={'mp-cell' + (on ? ' on' : '')}
                  onClick={() => { onChange(`${year}-${String(i + 1).padStart(2, '0')}`); setOpen(false); }}
                >{m}</button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function Modal({ open, title, icon = 'alert', tone = 'warn', children, actions, onClose, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', h);
    setTimeout(() => ref.current?.querySelector('[data-autofocus]')?.focus(), 30);
    return () => document.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <span className={'modal-ic tone-' + tone}><Icon name={icon} size={18} /></span>
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={16} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Plate({ plate, small }) {
  return (
    <span className={'plate' + (small ? ' small' : '')} dir="ltr" aria-label={`لوحة ${plate.digits} ${plate.letters}`}>
      <span className="plate-cell">
        <span className="plate-ar">{toArabicDigits(plate.digits)}</span>
        <span className="plate-en">{plate.digits}</span>
      </span>
      <span className="plate-cell">
        <span className="plate-ar" dir="rtl">{plate.letters}</span>
        <span className="plate-en">{plate.lettersEn}</span>
      </span>
      <span className="plate-ksa"><span>السعودية</span><span>KSA</span></span>
    </span>
  );
}

export function ReadOnlyGrid({ items, cols = 3 }) {
  return (
    <div className={'ro-grid cols-' + cols}>
      {items.map(([label, value, opts = {}]) => (
        <div key={label} className={'ro' + (opts.tone ? ' tone-' + opts.tone : '')}>
          <div className="ro-label"><Icon name="lock" size={11} /> {label}</div>
          <div className={'ro-value' + (opts.mono ? ' mono' : '')}>{value}</div>
        </div>
      ))}
    </div>
  );
}

export function Notice({ tone = 'info', icon, title, children, action }) {
  return (
    <div className={'notice tone-' + tone}>
      <Icon name={icon || (tone === 'warn' || tone === 'bad' ? 'alert' : 'info')} size={16} className="notice-ic" />
      <div className="notice-body">
        {title && <div className="notice-title">{title}</div>}
        {children && <div className="notice-text">{children}</div>}
        {action}
      </div>
    </div>
  );
}

export function Avatar({ name, size = 26 }) {
  const parts = name.split(' ').filter(Boolean);
  const ini = (parts[0]?.[0] || '') + (parts[1]?.[0] || '');
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, '--h': h }} aria-hidden="true">{ini}</span>
  );
}
