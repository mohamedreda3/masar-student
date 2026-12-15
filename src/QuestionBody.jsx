import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { splitBi } from './bi.jsx';
import { clickSound } from './sounds.js';
import { Picture, SoundButton, useStopAudio, isMediaOnly, useCutout } from './media.jsx';

/* <img> بعد تفريغ الخلفية (يختفي لحد ما المعالجة تخلص) */
const CutImg = ({ src, ...rest }) => { const u = useCutout(src); return u ? <img src={u} {...rest} /> : null; };
import QuestionGoals from './QuestionGoals.jsx';
import QuestionPassage from './QuestionPassage.jsx';
import { NEW_TYPES, OWN_IMAGE, OWN_TITLE, OWN_AUDIO, missingData, MissingData, DrawingFree } from './QTypes.jsx';
import ArabicKeyboard from './ArabicKeyboard.jsx';

/* جسم السؤال المشترك (النشاط + الاختبار الختامي) — نفس كلاسات تصميم الكويز
   الأنواع: mcq · tf · arrange · match · fill_in_blank · short_answer · article (+ أي نص)
   الإجابة المرسلة: mcq=option id · tf="true"/"false" · arrange=[ids] · match=[{left_id,right_id}] · نص */

/* الصور المولّدة (بطاقة SVG فيها نص السؤال) تكرار للنص — نعرض الصور الحقيقية فقط */
export const realImg = (src) => (typeof src === 'string' && src.trim() ? src : null);   // الصورة كما ترجع — null فقط عند غيابها

const asItem = (x, i) => (typeof x === 'string' ? { id: i, text: x } : { id: x.id ?? i, text: x.text ?? x.label ?? x.value, image: x.image, audio: x.audio });
export const arrangeItems = (q) => (q.items || q.options || q.words || []).map(asItem);
export const matchSides = (q) => {
  const side = (s) => (q.options || []).filter(o => o.side === s).map(asItem);
  const rights = (q.right_items || q.rights || (q.pairs || []).map(p => p.right) || []).map(asItem);
  const lefts = (q.left_items || q.lefts || (q.pairs || []).map(p => p.left) || []).map(asItem);
  return { rights: rights.length ? rights : side('right'), lefts: lefts.length ? lefts : side('left') };
};

/* هل أجاب الطالب على السؤال كاملاً؟ */
export function isAnswered(q, v) {
  if (q.type === 'arrange') return Array.isArray(v) && v.length === arrangeItems(q).length;
  if (q.type === 'match') return Array.isArray(v) && v.length === matchSides(q).rights.length;
  if (NEW_TYPES[q.type] && missingData(q)) return true;   // سؤال ناقص البيانات لا يوقف الطالب
  if (v === undefined || v === null) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return String(v).trim() !== '';
}

/* خلط ثابت لكل سؤال: يتغيّر بين الجلسات، ولا يتغيّر أثناء الحل (نفس البذرة لنفس السؤال) */
const SALT = Math.floor(Math.random() * 1e9);
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
function shuf(arr, key) {
  if (!Array.isArray(arr) || arr.length < 2) return arr;
  let h = SALT; for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) % 4294967296;
  const rnd = seeded(h), a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  // لا نترك الترتيب الأصلي كما هو (خصوصاً في الترتيب والتوصيل)
  if (a.every((x, i) => x === arr[i])) a.push(a.shift());
  return a;
}
const KEEP_ORDER = ['tf', 'true_false', 'highlight', 'error_correction', 'error_tap'];
export function shuffleQ(q) {
  if (!q || KEEP_ORDER.includes(q.type)) return q;
  const k = q.id ?? q.text ?? '';
  const out = { ...q };
  if (q.type === 'match') {
    const { rights, lefts } = matchSides(q);
    out.right_items = shuf(rights, k + 'r'); out.left_items = shuf(lefts, k + 'l');
    return out;
  }
  if (Array.isArray(q.options) && !q.options.some(o => o && o.side)) out.options = shuf(q.options, k + 'o');
  // عناصر نصية: نثبّت المعرّف (موضعها الأصلي) قبل الخلط حتى لا يتغيّر التصحيح
  const keep = (arr) => arr.map((x, i) => (typeof x === 'string' ? { id: i, text: x } : x));
  if (Array.isArray(q.items)) out.items = shuf(keep(q.items), k + 'i');
  if (q.type === 'arrange' && !q.items && Array.isArray(q.words)) out.words = shuf(keep(q.words), k + 'w');
  if (q.type === 'arrange' && !q.items && !q.words && Array.isArray(q.options)) out.options = shuf(keep(q.options), k + 'o');
  if (Array.isArray(q.labels)) out.labels = shuf(q.labels, k + 'lb');
  if (Array.isArray(q.blanks)) out.blanks = q.blanks.map((b, i) => (Array.isArray(b.options) ? { ...b, options: shuf(b.options, k + 'b' + i) } : b));
  return out;
}

/* المراجعة (model = الإجابة الصحيحة): الصحيح بالأخضر، واختيار الطالب الخطأ بالأحمر */
const markOf = (right, id, chosen) => (!Array.isArray(right) ? '' : right.map(String).includes(String(id)) ? ' correct' : chosen ? ' wrong' : '');

/* رموز الخيارات أرقام (1 · 2 · 3) — الحروف أ/ب/ج كانت تختلط بالخيار حين يكون حرفًا */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];
/* خيار من حرف أو حرفين (بلا الحركات) → خط كبير: الطالب يتعلّم شكل الحرف */
const isShortOpt = (t) => typeof t === 'string' && t.replace(/[\u064B-\u065F\u0670\s]/g, '').length > 0 && t.replace(/[\u064B-\u065F\u0670\s]/g, '').length <= 2;

export default function QuestionBody({ q: rawQ, value, onChange, readOnly = false, showImage = true, model, timed = false, hidePassage = false }) {
  const q = useMemo(() => shuffleQ(rawQ), [rawQ]);
  const set = (v) => { if (readOnly) return; clickSound(); onChange(v); };
  useStopAudio([q.id]);
  const NT = NEW_TYPES[q.type];
  /* التظليل / الإكمال المنسدل: نصّ q.text هو الفقرة؛ صياغة السؤال العربية في q.prompt (تظهر في الفقاعة كبقية الأنواع) */
  const ownTitle = OWN_TITLE.includes(q.type) && !missingData(q);
  const ask = ownTitle ? (q.prompt && q.prompt !== q.text ? q.prompt : '') : q.text;
  const titled = !!ask;
  const en = q.text_en && !(q.type === 'highlight' && ownTitle && !ask);
  const host = useRef(null);
  return (
    <div className="duo-q" ref={host}>
      {/* النص القرائي: التعليمات ← النص ← أسئلته (كاملاً على أول سؤال، وزر «اقرأ النص» على بقية أسئلته) */}
      {!hidePassage && <QuestionPassage q={q} timed={timed} />}
      {NT && (q.type_label || q.auto_graded === false) && (
        <div className="qt-head">
          {q.type_label && <span className="chip qt-type">{q.type_label}</span>}
          {q.auto_graded === false && <span className="chip qt-teacher">👩‍🏫 يصحّحها المعلم</span>}
        </div>
      )}
      {showImage && !OWN_IMAGE.includes(q.type) && <Picture src={q.image} alt={q.text || 'صورة السؤال'} className="q-img" />}
      {q.audio && !OWN_AUDIO.includes(q.type) && !titled && (
        <div className="q-listen">
          <SoundButton src={q.audio} size="lg" label={q.text_en || 'السؤال'} maxPlays={q.max_plays ?? undefined} playKey={'q' + q.id} />
          <span className="speed-lab">استمع جيداً قبل الإجابة</span>
        </div>
      )}
      {/* على طريقة Duolingo: البومة وفقاعة السؤال (+ زر الصوت داخل الفقاعة) */}
      {titled ? (
        <div className="duo-ask">
          <img src="/img/owl.png" alt="" className="duo-owl" />
          <div className="duo-bubble">
            {!OWN_AUDIO.includes(q.type) && <SoundButton src={q.audio} size="md" label={ask} className="duo-snd" maxPlays={q.max_plays ?? undefined} playKey={'q' + q.id} />}
            <div>
              <div className="q-title">{splitBi(ask)[0]}</div>
              {(en || splitBi(ask)[1]) && <div className="q-en">{en ? q.text_en : splitBi(ask)[1]}</div>}
            </div>
          </div>
        </div>
      ) : en && <div className="q-en">{q.text_en}</div>}

      {/* ماذا أتعلم هنا؟ — شريط هادئ تحت السؤال وقبل الإجابات */}
      <QuestionGoals question={q} timed={timed} />
      {/* فنّ الكتابة المرتبط بالمهمة: النموذج والدليل والمقياس */}
      {q.writing_genre && (
        <details className="wg-box">
          <summary>✍️ فنّ الكتابة: <b>{q.writing_genre.name}</b>{q.writing_genre.name_en ? <small dir="ltr"> · {q.writing_genre.name_en}</small> : null} — اعرض النموذج والدليل</summary>
          {q.writing_genre.description && <p>{q.writing_genre.description}</p>}
          {q.writing_genre.guide && <><h4>دليل الكتابة</h4><p className="wg-pre">{q.writing_genre.guide}</p></>}
          {q.writing_genre.model_text && <><h4>النموذج</h4><p className="wg-pre wg-model">{q.writing_genre.model_text}</p></>}
          {q.writing_genre.rubric?.criteria?.length > 0 && <><h4>المقياس: {q.writing_genre.rubric.name}</h4><ul>{q.writing_genre.rubric.criteria.map((c, i) => <li key={i}><b>{c.name}</b>{c.description ? ` — ${c.description}` : ''}</li>)}</ul></>}
        </details>
      )}

      {q.type === 'mcq' && (
        <div className={'options' + ((q.options || []).some(o => o.image) ? ' pics' : '')}>
          {(q.options || []).map((o, oi) => (
            <button key={o.id} className={'option' + (value === o.id ? ' selected' : '') + markOf(model?.option_ids, o.id, value === o.id) + (isMediaOnly(o) ? ' media-only' : '') + (isShortOpt(o.text) && !o.image ? ' short' : '')} disabled={readOnly} onClick={() => set(o.id)}>
              <span className="key">{KEYS[oi]}</span>
              <Picture src={o.image} alt={o.text || 'صورة الخيار'} zoom={false} ratio={o.image ? '1 / 1' : undefined} className="opt-pic" />
              {o.text && <span className="opt-t">{o.text}</span>}
              <SoundButton src={o.audio} size="sm" label={o.text} className="opt-snd" />
            </button>
          ))}
        </div>
      )}

      {q.type === 'tf' && (
        <div className="options">
          {(q.options || []).map((o, oi) => (
            <button key={o.value} className={'option' + (value === o.value ? ' selected' : '') + markOf(model?.value ? [model.value] : null, o.value, value === o.value)} disabled={readOnly} onClick={() => set(o.value)}>
              <span className="key">{KEYS[oi]}</span>
              {o.label}
            </button>
          ))}
        </div>
      )}

      {/* ترتيب: اضغط العناصر بالترتيب → answer = [ids] */}
      {q.type === 'arrange' && <ArrangeBoard items={arrangeItems(q)} value={value} onChange={onChange} readOnly={readOnly} />}

      {/* توصيل: لكل عنصر اختر ما يقابله → answer = [{ left_id, right_id }] */}
      {q.type === 'match' && <MatchBoard q={q} value={value} onChange={onChange} readOnly={readOnly} />}

      {/* نصي: fill_in_blank / short_answer / article (المقالي يصحّحه المعلم) */}
      {NT && <div className="qt-body">{missingData(q) ? <MissingData /> : <NT q={q} value={value} onChange={onChange} readOnly={readOnly} model={model} />}</div>}

      {!NT && !['mcq', 'tf', 'arrange', 'match'].includes(q.type) && <TextAnswer q={q} value={value} onChange={onChange} readOnly={readOnly} />}

      {/* لوحة مفاتيح عربية على الشاشة لكل خانة كتابة في السؤال */}
      {!readOnly && <ArabicKeyboard host={host} />}
    </div>
  );
}

/* إجابة نصية: fill_in_blank / short_answer / article — والقصيرة والممتدة يمكن كتابتها باليد («اكتب بيدك»)
   الإجابة نص، أو { text, handwriting: رابط الصورة } حين يكتب بيده (يصحّحها المعلم) */
const HAND_TYPES = ['short_answer', 'article', 'essay'];
function TextAnswer({ q, value, onChange, readOnly }) {
  const long = q.type === 'article' || q.type === 'essay';
  const obj = value && typeof value === 'object' && !Array.isArray(value);
  const text = obj ? value.text ?? '' : value ?? '';
  const hand = obj ? value.handwriting || null : null;
  const [pad, setPad] = useState(false);
  const emit = (t, h) => onChange(h ? { text: t, handwriting: h } : t);
  const canHand = HAND_TYPES.includes(q.type) && q.handwriting !== false;
  return (
    <>
      {(!readOnly || text) && (
        <textarea
          className="eng-input" dir="rtl" rows={long ? 6 : 2}
          readOnly={readOnly}
          style={{ width: '100%', marginTop: 14, fontSize: 17, textAlign: long ? 'start' : 'center', lineHeight: 1.9 }}
          value={text} onChange={e => emit(e.target.value, hand)}
          placeholder={hand ? 'يمكنك أيضًا أن تكتب هنا (اختياري)…' : long ? 'اكتب فقرتك هنا… (يقيّمها معلمك)' : 'اكتب إجابتك هنا…'}
        />
      )}
      {hand && !pad && (
        <div className="hw-saved">
          <div className="hw-h">✍️ كتابتك بخط يدك <small dir="ltr" data-tr-en>Your handwriting</small></div>
          <img src={hand} alt="كتابتي بخط اليد" />
          {!readOnly && (
            <div className="qt-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="hint-btn" onClick={() => { clickSound(); setPad(true); }}>✍️ اكتب من جديد</button>
              <button type="button" className="hint-btn" onClick={() => { clickSound(); emit(text, null); }}>🗑 احذف الكتابة</button>
            </div>
          )}
          <small className="hw-note">👩‍🏫 يقيّمها معلمك</small>
        </div>
      )}
      {canHand && !readOnly && !hand && !pad && (
        <button type="button" className="hw-open" onClick={() => { clickSound(); setPad(true); }}>
          <span aria-hidden="true">✍️</span><span className="tx"><b>اكتب بيدك</b><small dir="ltr" data-tr-en>Write by hand</small></span>
        </button>
      )}
      {canHand && !readOnly && pad && (
        <div className="hw-pad">
          <div className="hw-h">✍️ اكتب بإصبعك أو بالفأرة على السطور ثم اضغط «حفظ» <small dir="ltr" data-tr-en>Write with your finger or mouse, then save</small></div>
          <DrawingFree q={{ id: q.id }} value={null} onChange={(url) => { emit(text, url); setPad(false); }} readOnly={false} />
          <button type="button" className="hint-btn" onClick={() => setPad(false)}>✕ إلغاء</button>
        </div>
      )}
    </>
  );
}

/* توصيل تفاعلي: اضغط عنصراً من اليمين ثم ما يقابله من اليسار (أو العكس) → خط ملوّن بينهما
   الضغط على عنصر موصول يفكّ توصيله · answer = [{ left_id, right_id }] */
const PAIR_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444', '#6366f1'];
function MatchBoard({ q, value, onChange, readOnly }) {
  const { rights, lefts } = matchSides(q);
  const pairs = Array.isArray(value) ? value : [];
  const [sel, setSel] = useState(null); // { side, id }
  const box = useRef(null);
  const refs = useRef({});
  const [lines, setLines] = useState([]);
  const pairIdx = (side, id) => pairs.findIndex(p => (side === 'r' ? p.right_id : p.left_id) === id);
  const colorOf = (side, id) => { const i = pairIdx(side, id); return i < 0 ? null : PAIR_COLORS[rights.findIndex(r => r.id === pairs[i].right_id) % PAIR_COLORS.length]; };

  const connect = (rid, lid) => { onChange([...pairs.filter(p => p.right_id !== rid && p.left_id !== lid), { left_id: lid, right_id: rid }]); setSel(null); };
  // سحب خط بالإصبع/الماوس من عنصر إلى ما يقابله (والضغط العادي يعمل كما هو)
  const [drag, setDrag] = useState(null);
  const startDrag = (e, side, id) => {
    if (readOnly) return;
    e.preventDefault();
    const B = box.current.getBoundingClientRect(), R = e.currentTarget.getBoundingClientRect();
    const x1 = (side === 'r' ? R.left : R.right) - B.left, y1 = R.top + R.height / 2 - B.top;
    setDrag({ side, id, x1, y1, x: x1, y: y1, c: PAIR_COLORS[(side === 'r' ? rights.findIndex(r => r.id === id) : pairs.length) % PAIR_COLORS.length] });
    const move = (ev) => { const b = box.current.getBoundingClientRect(); setDrag(d => d && { ...d, x: ev.clientX - b.left, y: ev.clientY - b.top }); };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      setDrag(null);
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-mk]');
      if (!el) return;
      const [s2, k] = [el.dataset.mk[0], el.dataset.mk.slice(1)];
      const id2 = (s2 === 'r' ? rights : lefts).find(x => String(x.id) === k)?.id;
      if (s2 === side && String(id2) === String(id)) tap(side, id);           // ضغطة عادية
      else if (s2 !== side) { clickSound(); side === 'r' ? connect(id, id2) : connect(id2, id); }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };

  const tap = (side, id) => {
    if (readOnly) return;
    clickSound();
    if (pairIdx(side, id) >= 0) { onChange(pairs.filter(p => (side === 'r' ? p.right_id : p.left_id) !== id)); setSel(null); return; }
    if (!sel || sel.side === side) { setSel(sel?.id === id && sel.side === side ? null : { side, id }); return; }
    const rid = side === 'r' ? id : sel.id, lid = side === 'l' ? id : sel.id;
    onChange([...pairs.filter(p => p.right_id !== rid && p.left_id !== lid), { left_id: lid, right_id: rid }]);
    setSel(null);
  };

  // رسم الخطوط بين العناصر الموصولة (يُعاد عند تغيّر المقاس)
  useLayoutEffect(() => {
    const draw = () => {
      if (!box.current) return;
      // offsets (not getBoundingClientRect): an entry animation that scales the card must not shift the line ends
      const pos = (el) => { let x = 0, y = 0, n = el; while (n && n !== box.current) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
      setLines(pairs.map(p => {
        const re = refs.current['r' + p.right_id], le = refs.current['l' + p.left_id];
        if (!re || !le) return null;
        const r = pos(re), l = pos(le);
        return { x1: r.x, y1: r.y + r.h / 2, x2: l.x + l.w, y2: l.y + l.h / 2, c: colorOf('r', p.right_id), k: p.right_id + '-' + p.left_id };
      }).filter(Boolean));
    };
    draw();
    const ro = new ResizeObserver(draw); if (box.current) { ro.observe(box.current); [...box.current.querySelectorAll('.mb-item')].forEach(el => ro.observe(el)); }
    window.addEventListener('resize', draw);
    return () => { ro.disconnect(); window.removeEventListener('resize', draw); };
  }, [JSON.stringify(pairs)]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasPics = [...rights, ...lefts].some(x => x.image);
  const Item = ({ side, it }) => {
    const c = colorOf(side, it.id);
    const on = sel?.side === side && sel.id === it.id;
    return (
      <button key={side + it.id} type="button" className={'mb-item mb-' + side + (c ? ' linked' : '') + (on ? ' picked' : '')} ref={el => { refs.current[side + it.id] = el; }} data-mk={side + it.id} onPointerDown={e => startDrag(e, side, it.id)} disabled={readOnly}
        style={{ '--mc': c || '#cbd5e1', width: '100%', minHeight: 54, padding: hasPics ? 8 : '10px 14px', height: hasPics ? 124 : undefined, borderRadius: 14, fontFamily: 'inherit', fontWeight: 800, fontSize: 'clamp(13px, 3.4vw, 16px)', cursor: readOnly ? 'default' : 'grab', touchAction: 'none', userSelect: 'none', textAlign: 'center', wordBreak: 'break-word', transition: 'all .15s',
          border: '2px solid ' + (c || (on ? 'var(--brand)' : 'var(--line)')), background: c ? c + '18' : on ? 'var(--sky-soft, #e8f1ff)' : 'var(--card, #fff)', color: c || 'inherit', transform: on ? 'scale(1.03)' : 'none', boxShadow: on ? '0 4px 14px rgba(59,130,246,.25)' : 'none' }}>
        {it.image && <span className="mb-imgbox"><CutImg src={it.image} alt={it.text || ''} draggable={false} onLoad={e => e.currentTarget.parentNode.classList.add('ok')} onError={e => { e.currentTarget.parentNode.classList.add('fail'); }} /></span>}
        {it.text && <span dir="auto" className="mb-txt">{it.text}</span>}
        <SoundButton src={it.audio} size="sm" label={it.text} className="mb-snd" />
      </button>
    );
  };

  return (
    <div style={{ marginTop: 14 }}>
      {!readOnly && <div style={{ fontSize: 12.5, color: 'var(--mute)', marginBottom: 10 }}>👆 اسحب خطاً من الكلمة إلى ما يقابلها (أو اضغط الاثنين) · اضغط عنصراً موصولاً لفكّه ({pairs.length}/{rights.length})</div>}
      <div ref={box} className={'mb-board' + (hasPics ? ' pics' : '')} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr minmax(28px, 18%) 1fr', alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 10 }}>{rights.map(r => Item({ side: 'r', it: r }))}</div>
        <div />
        <div style={{ display: 'grid', gap: 10 }}>{lefts.map(l => Item({ side: 'l', it: l }))}</div>
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
          {lines.map((L, i) => (
            <g key={L.k}>
              <path className="mb-line" pathLength="1" d={`M${L.x1},${L.y1} C${(L.x1 + L.x2) / 2},${L.y1} ${(L.x1 + L.x2) / 2},${L.y2} ${L.x2},${L.y2}`} stroke={L.c} strokeWidth="3" fill="none" strokeLinecap="round" />
              <circle className="mb-dot" cx={L.x1} cy={L.y1} r="5" fill={L.c} /><circle className="mb-dot" cx={L.x2} cy={L.y2} r="5" fill={L.c} />
            </g>
          ))}
          {drag && <g><line x1={drag.x1} y1={drag.y1} x2={drag.x} y2={drag.y} stroke={drag.c} strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" /><circle cx={drag.x1} cy={drag.y1} r="5" fill={drag.c} /><circle cx={drag.x} cy={drag.y} r="7" fill={drag.c} opacity=".5" /></g>}
        </svg>
      </div>
    </div>
  );
}

/* ترتيب بالسحب والإفلات: اسحب البطاقات إلى سطر الإجابة وأعد ترتيبها بالسحب، أو اضغط للإضافة/الإزالة
   answer = [ids] بالترتيب */
export function ArrangeBoard({ items, value, onChange, readOnly }) {
  const order = Array.isArray(value) ? value : [];
  const byId = (id) => items.find(x => x.id === id);
  const ansRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, x, y, dx, dy, w, h, over }
  const emit = (o) => { clickSound(); onChange(o.length ? o : undefined); };

  // موضع الإدراج في سطر الإجابة حسب مكان المؤشر (RTL: الأول على اليمين)
  const insertAt = (x, y, id) => {
    const box = ansRef.current; if (!box) return null;
    const B = box.getBoundingClientRect();
    if (x < B.left - 20 || x > B.right + 20 || y < B.top - 30 || y > B.bottom + 30) return null;
    const chips = [...box.querySelectorAll('[data-ar]')].filter(el => el.dataset.ar !== String(id));
    let i = 0;
    for (const el of chips) {
      const r = el.getBoundingClientRect();
      if (y > r.bottom || (y >= r.top && x < r.left + r.width / 2)) i++;
    }
    return i;
  };

  const start = (e, id, from) => {
    if (readOnly) return;
    e.preventDefault();
    const R = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    let moved = false, last = null;
    const d0 = { id, x: sx, y: sy, dx: sx - R.left, dy: sy - R.top, w: R.width, h: R.height, over: null };
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      moved = true;
      last = { ...d0, x: ev.clientX, y: ev.clientY, over: insertAt(ev.clientX, ev.clientY, id) };
      setDrag(last);
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      setDrag(null);
      const rest = order.filter(x => x !== id);
      if (!moved) return emit(from === 'bank' ? [...order, id] : rest);      // ضغطة: إضافة/إزالة
      if (last?.over == null) { if (from === 'ans') emit(rest); return; }     // أُفلت خارج السطر
      emit([...rest.slice(0, last.over), id, ...rest.slice(last.over)]);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };

  // سطر الإجابة مع فراغ في مكان الإدراج
  const shown = order.filter(id => id !== drag?.id);
  const gap = <span key="gap" className="ar-gap" style={{ width: drag?.w }} />;
  const slots = [];
  shown.forEach((id, i) => {
    if (drag?.over === i) slots.push(gap);
    slots.push(
      <button key={id} type="button" data-ar={id} className="ar-chip in" onPointerDown={e => start(e, id, 'ans')} disabled={readOnly}>
        <span className="n">{i + 1}</span>
        <Picture src={byId(id)?.image} alt={byId(id)?.text || 'صورة'} zoom={false} className="qt-chip-img" />{byId(id)?.text}
        <SoundButton src={byId(id)?.audio} size="sm" label={byId(id)?.text} />
      </button>
    );
  });
  if (drag && drag.over != null && drag.over >= shown.length) slots.push(gap);
  const bank = items.filter(x => !order.includes(x.id));
  const full = order.length === items.length;

  return (
    <div style={{ marginTop: 14 }}>
      <div ref={ansRef} className={'ar-line' + (drag?.over != null ? ' hot' : '') + (full ? ' full' : '')}>
        {slots.length ? slots : <span className="ar-ph">↓ اسحب البطاقات إلى هنا بالترتيب الصحيح</span>}
      </div>
      {!readOnly && (
        <div className="ar-bank">
          {bank.map(x => (
            <button key={x.id} type="button" className={'ar-chip' + (drag?.id === x.id ? ' ghosted' : '')} onPointerDown={e => start(e, x.id, 'bank')}>
              <Picture src={x.image} alt={x.text || 'صورة'} zoom={false} className="qt-chip-img" />{x.text}
              <SoundButton src={x.audio} size="sm" label={x.text} />
            </button>
          ))}
          {order.length > 0 && <button type="button" className="hint-btn" onClick={() => emit([])}>↺ إعادة</button>}
        </div>
      )}
      {drag && (
        <div className="ar-chip floating" style={{ position: 'fixed', left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w, height: drag.h }}>{byId(drag.id)?.text}</div>
      )}
    </div>
  );
}
