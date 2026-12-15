import { useEffect, useRef, useState } from 'react';
import { clickSound } from './sounds.js';

/* ============================================================
   لوحة مفاتيح عربية على الشاشة — للطلاب الذين ليس على أجهزتهم حروف عربية
   تعمل مع أي خانة كتابة (input / textarea) داخل «host»: تكتب في آخر خانة لمسها الطالب.
   الأزرار لا تأخذ التركيز (pointerdown → preventDefault) فيبقى المؤشر في الخانة.
   ============================================================ */

const ROWS = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط', 'ذ'],
  ['ظ', 'ز', 'و', 'ة', 'ى', 'ر', 'ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ'],
];
const MARKS = [['َ', 'فتحة'], ['ُ', 'ضمة'], ['ِ', 'كسرة'], ['ْ', 'سكون'], ['ّ', 'شدة'], ['ً', 'تنوين فتح'], ['ٌ', 'تنوين ضم'], ['ٍ', 'تنوين كسر']];
const PUNCT = ['،', '؟', '.', '!'];

const TEXT_TYPES = new Set(['text', 'search', '']);
export const isTextField = (el) =>
  !!el && !el.readOnly && !el.disabled &&
  (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT_TYPES.has((el.getAttribute('type') || '').toLowerCase())));

/* يكتب في الخانة بطريقة يلتقطها React (setter الأصلي + حدث input) */
function typeInto(el, fn) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  const v = el.value || '';
  const a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length;
  const [next, caret] = fn(v, a, b);
  setter.call(el, next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  try { el.setSelectionRange(caret, caret); } catch { /* ignore */ }
}
const insert = (el, ch) => typeInto(el, (v, a, b) => [v.slice(0, a) + ch + v.slice(b), a + ch.length]);
const backspace = (el) => typeInto(el, (v, a, b) => (a !== b ? [v.slice(0, a) + v.slice(b), a] : a > 0 ? [v.slice(0, a - 1) + v.slice(a), a - 1] : [v, 0]));

export default function ArabicKeyboard({ host }) {
  const [has, setHas] = useState(false);       // هل في السؤال خانة كتابة؟
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState(false);
  const target = useRef(null);

  useEffect(() => {
    const h = host?.current; if (!h) return;
    const scan = () => setHas([...h.querySelectorAll('input, textarea')].some(isTextField));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(h, { childList: true, subtree: true, attributes: true, attributeFilter: ['readonly', 'disabled'] });
    const focus = (e) => { if (isTextField(e.target)) target.current = e.target; };
    h.addEventListener('focusin', focus);
    return () => { mo.disconnect(); h.removeEventListener('focusin', focus); };
  }, [host]);

  if (!has) return null;
  const field = () => {
    const h = host.current;
    if (target.current && h?.contains(target.current) && isTextField(target.current)) return target.current;
    const first = h && [...h.querySelectorAll('input, textarea')].find(isTextField);
    target.current = first || null;
    return first;
  };
  const keep = (e) => e.preventDefault();      // لا تسرق التركيز من الخانة
  const press = (fn) => () => { const el = field(); if (!el) return; clickSound(); fn(el); el.focus({ preventScroll: true }); };
  const K = ({ ch, label, wide, cls = '' }) => (
    <button type="button" className={'akb-k ' + cls + (wide ? ' wide' : '')} onPointerDown={keep} onClick={press(el => insert(el, ch))} aria-label={label || ch}>
      {cls.includes('mark') ? <span className="akb-mark">ـ{ch}</span> : ch}
    </button>
  );

  return (
    <div className="akb">
      <button type="button" className={'akb-toggle' + (open ? ' on' : '')} onPointerDown={keep} onClick={() => { clickSound(); setOpen(!open); }} aria-expanded={open}>
        <span aria-hidden="true">⌨️</span>
        <span className="tx"><b>{open ? 'إخفاء لوحة المفاتيح العربية' : 'لوحة المفاتيح العربية'}</b><small dir="ltr" data-tr-en>{open ? 'Hide Arabic keyboard' : 'Arabic keyboard'}</small></span>
      </button>
      {open && (
        <div className="akb-pad" dir="rtl" role="group" aria-label="لوحة مفاتيح عربية">
          {ROWS.map((r, i) => <div className="akb-row" key={i}>{r.map(ch => <K key={ch} ch={ch} />)}</div>)}
          {marks && <div className="akb-row">{MARKS.map(([ch, l]) => <K key={ch} ch={ch} label={l} cls="mark" />)}</div>}
          <div className="akb-row">
            <button type="button" className={'akb-k fn' + (marks ? ' on' : '')} onPointerDown={keep} onClick={() => { clickSound(); setMarks(!marks); }} aria-pressed={marks}>
              حركات<small dir="ltr" data-tr-en>Marks</small>
            </button>
            {PUNCT.map(ch => <K key={ch} ch={ch} />)}
            <button type="button" className="akb-k space" onPointerDown={keep} onClick={press(el => insert(el, ' '))} aria-label="مسافة">مسافة<small dir="ltr" data-tr-en>Space</small></button>
            <button type="button" className="akb-k fn" onPointerDown={keep} onClick={press(backspace)} aria-label="حذف">⌫<small dir="ltr" data-tr-en>Delete</small></button>
          </div>
        </div>
      )}
    </div>
  );
}
