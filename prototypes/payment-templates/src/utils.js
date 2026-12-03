// أدوات مساعدة عامة: أرقام، تواريخ، صياغة عربية، بحث.

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toWesternDigits(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d))
    .replace(/[۰-۹]/g, (d) => FA_DIGITS.indexOf(d));
}
export function toArabicDigits(s) {
  return String(s).replace(/[0-9]/g, (d) => AR_DIGITS[d]);
}

// يقبل أرقامًا ونقطة عشرية واحدة وخانتين عشريتين كحد أقصى. لا يقبل الإشارة السالبة إطلاقًا.
export function sanitizeAmountInput(raw) {
  let s = toWesternDigits(raw).replace(/[٫,]/g, (c) => (c === '٫' ? '.' : '')).replace(/[^0-9.]/g, '');
  const i = s.indexOf('.');
  if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, 2);
  if (s.length > 1 && s[0] === '0' && s[1] !== '.') s = s.replace(/^0+/, '') || '0';
  return s.slice(0, 12);
}
export function parseAmount(s) {
  if (s === '' || s == null) return NaN;
  const n = Number(toWesternDigits(s).replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
}
export function fmtMoney(n, withUnit = true) {
  if (!Number.isFinite(n)) return '—';
  const s = n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return withUnit ? s + ' ر.س' : s;
}
// توزيع بالتساوي بالهللة حتى لا تضيع كسور: الفرق يُضاف للأوائل.
export function splitEqual(total, n) {
  if (!(total > 0) || n < 1) return [];
  const h = Math.round(total * 100);
  const base = Math.floor(h / n);
  const rem = h - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < rem ? 1 : 0)) / 100);
}
export const sameMoney = (a, b) => Math.round(a * 100) === Math.round(b * 100);

export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export function fmtDate(s) {
  if (!s) return '—';
  const d = typeof s === 'string' ? parseDate(s) : s;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}
export function addMonths(s, n) {
  const d = parseDate(s);
  const day = d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(day, last));
  return isoDate(t);
}
export function periodLabel(p) {
  if (!p) return '';
  const [y, m] = p.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

// صيغ العدد العربية: [مفرد، مثنى، جمع 3–10، تمييز 11+]
export function plural(n, [one, two, few, many]) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
export const daysText = (n) => plural(n, ['يوم واحد', 'يومان', 'أيام', 'يومًا']);
export const employeesText = (n) => plural(n, ['موظف واحد', 'موظفان', 'موظفين', 'موظفًا']);

export function remainingText(days) {
  if (days === 0) return 'تنتهي اليوم';
  const abs = Math.abs(days);
  let body;
  if (abs < 60) body = daysText(abs);
  else {
    const m = Math.floor(abs / 30.44);
    const d = Math.round(abs - m * 30.44);
    body = plural(m, ['شهر واحد', 'شهران', 'أشهر', 'شهرًا']) + (d > 0 ? ' و' + daysText(d) : '');
  }
  return days < 0 ? `منتهية منذ ${body}` : `متبقٍ ${body}`;
}

// تطبيع عربي للبحث: الهمزات، التاء المربوطة، الألف المقصورة، التشكيل.
export function norm(s) {
  return toWesternDigits(String(s ?? ''))
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}
export function matches(text, q) {
  const nq = norm(q);
  if (!nq) return true;
  const nt = norm(text);
  return nq.split(' ').every((part) => nt.includes(part) || nt.replace(/\s/g, '').includes(part));
}

export function fmtSize(b) {
  if (!b) return '';
  if (b < 1024) return b + ' ب';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' ك.ب';
  return (b / 1024 / 1024).toFixed(1) + ' م.ب';
}

let _id = 0;
export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${(_id++).toString(36)}`;
