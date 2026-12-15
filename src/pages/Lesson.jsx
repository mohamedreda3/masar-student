import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Picture } from '../media.jsx';
import { openFile } from '../FileViewer.jsx';
import { Logo, Empty, Crumbs } from '../components.jsx';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import RubricTable from '../RubricTable.jsx';
import api from '../api/client.js';
import { useApi, useHome, activityLink, ST, photoOnly, usePageTitle } from '../api/useApi.js';
import { playClip, dingSound, buzzSound, clickSound, onAudio, stopAudio } from '../sounds.js';
import { Bi } from '../bi.jsx';
import { showToast } from '../toast.js';
import QuestionGoals from '../QuestionGoals.jsx';
import QuestionPassage from '../QuestionPassage.jsx';
import ActivityLibrary from './ActivityLibrary.jsx';
import { StoryCard } from './Library.jsx';
import { embedUrl } from './Unit.jsx';
import { MAP_THEMES, THEME_KEY } from './Path.jsx';
import QuestionBody, { isAnswered } from '../QuestionBody.jsx';

/* صفحة الدرس (المحتوى الدراسي) — GET /path/lessons/:id/page
   journey = شريط الخطوات · gallery/passage = النص · task = صح/خطأ · self_check · mascot · helpers */

const realImg = (src) => (typeof src === 'string' && src.trim() ? src : null);   // الصورة كما ترجع — null فقط عند غيابها

/* «عربي | English» في حقل واحد → { ar, en } (الإنجليزي في سطر خاص تحته) */
const splitBi = (text) => {
  if (!text) return { ar: null, en: null };
  const m = String(text).split(/\s+\|\s+/);
  if (m.length < 2 || !/[A-Za-z]/.test(m.slice(1).join(' '))) return { ar: String(text).trim(), en: null };
  return { ar: m[0].trim(), en: m.slice(1).join(' | ').trim() };
};
/* صور الدرس كلها بترتيب الإدارة (الأولى = الغلاف) + صور أقسام محتوى الدرس */
const lessonPics = (P) => (P.gallery || []).filter(g => realImg(g.url));
const showPics = (P) => { const g = lessonPics(P); return g.length > 1 || g.some(x => x.source === 'section'); };
/* الانتقال إلى خطوة في الدرس من أي مكان في الصفحة (بطاقات الهيرو) */
const gotoStep = (k) => window.dispatchEvent(new CustomEvent('lp-goto', { detail: k }));

const lessonPct = (P) => { const st = P?.journey || []; return st.length ? Math.round(st.filter(a => a.status === 'completed').length / st.length * 100) : 0; };
/* شريط الجلسة المركّز — بلا نقاط ولا شارات (قاعدة العميل: لا مشتتات داخل التمرين) */
function FocusBar({ P }) {
  return (
    <div className="focus-bar">
      <div className="container in">
        <Logo h={50} />
        {/* الشريط للخروج والتقدّم فقط — عنوان الدرس يظهر مرة واحدة في الهيرو */}
        <div className="title fb-prog" title="تقدمك في الدرس">
          <div className="bar thin"><i style={{ width: lessonPct(P) + '%' }} /></div>
          <div className="e"><span dir="ltr">{lessonPct(P)}%</span> تقدمك · Progress</div>
        </div>
        <Link to={P?.unit?.id ? '/unit?id=' + P.unit.id : '/path'} className="focus-exit">خروج من الدرس ⎋</Link>
      </div>
    </div>
  );
}

/* محطات الدرس — خريطة مغامرة بنفس ثيمات صفحة المسار (الصحراء / الكنز / المدينة) */
const TYPE_ICON = { flashcard: '🃏', game: '🧩', pronunciation: '🎤', exercise: '✏️', quiz: '📝', story: '📖', video: '🎬' };
const TYPE_TINT = { flashcard: '#fde68a', game: '#ddd6fe', pronunciation: '#fbcfe8', exercise: '#bfdbfe', quiz: '#bbf7d0' };
function JourneyRoad({ P }) {
  const [allStops, setAllStops] = useState(false);
  const [themeKey, setThemeKey] = useState(() => { try { return localStorage.getItem(THEME_KEY) || 'desert'; } catch { return 'desert'; } });
  const theme = MAP_THEMES.find(t => t.key === themeKey) || MAP_THEMES[0];
  const pickTheme = (k) => { clickSound(); setThemeKey(k); try { localStorage.setItem(THEME_KEY, k); } catch { /* private mode */ } };
  const steps = (P.journey || []).map(a => {
    const s = ST(a.status);
    return { n: a.index, ar: a.title, en: a.type_label, type: a.type || a.activity_type, status: s === 'done' ? 'done' : s === 'current' ? 'current' : 'todo', locked: a.is_locked, to: activityLink(P.lesson.id, a.activity_id) };
  });
  if (!steps.length) return null;
  const done = steps.filter(s => s.status === 'done').length;
  const showAll = allStops;
  const here = steps.findIndex(s => s.status !== 'done' && !s.locked);   // الطالب يقف عند أول محطة لم تكتمل
  return (
    <div className={'card map-card lp-map-card map-theme-' + theme.key + (P.unit?.map_background ? ' has-bg' : '')} style={P.unit?.map_background ? { '--map-bg': `url("${P.unit?.map_background}")` } : undefined}>
      {!P.unit?.map_background && <div className="map-themes" role="radiogroup" aria-label="شكل الخريطة">
        {MAP_THEMES.map(t => (
          <button key={t.key} type="button" role="radio" aria-checked={t.key === theme.key} className={'map-theme-btn' + (t.key === theme.key ? ' on' : '')} onClick={() => pickTheme(t.key)}>
            <span>{t.ico}</span> {t.ar}
          </button>
        ))}
      </div>}
      {!P.unit?.map_background && theme.deco.map((d, i) => <span key={i} className={'map-deco d' + i} aria-hidden="true">{d}</span>)}
      <div className="jr-head">
        <div className="jr-title">
          <b>🧩 أنشطة وألعاب إضافية <em className="lp-extra-tag">إثرائي</em></b>
          <small>بعد إنهاء خطوات الدرس الأساسية، العب وتدرّب أكثر <span dir="ltr">· Extra activities</span></small>
        </div>
        <div className="jr-progress">
          <div className="jr-ring" style={{ '--p': Math.round((done / steps.length) * 100) }}><span dir="ltr">{done}<small>/{steps.length}</small></span></div>
          <div className="jr-ptx"><b>{done === steps.length ? 'أنجزت كل المحطات 🎉' : `أنجزت ${done} من ${steps.length}`}</b><small>محطات الدرس</small></div>
          {here >= 0 && <Link to={steps[here].to} className="btn jr-go" onClick={() => clickSound()}>{done ? 'تابع من حيث توقفت' : 'ابدأ أول محطة'} ←</Link>}
        </div>
      </div>
      <div className="jr-bar" aria-hidden="true">
        {steps.map((s, i) => <i key={s.n} className={s.status === 'done' ? 'done' : i === here ? 'cur' : ''} />)}
      </div>
      <ol className={'jr-grid' + (showAll ? ' all' : '')}>
        {steps.map((s, i) => {
          const state = s.status === 'done' ? 'done' : i === here ? 'current' : s.locked ? 'locked' : 'open';
          const chip = { done: '✓ مكتملة', current: 'أنت هنا', locked: '🔒 مقفلة', open: 'ابدأ' }[state];
          const body = (
            <>
              <span className="jr-n">{s.status === 'done' ? '✓' : s.n}</span>
              <span className="jr-ic" style={{ background: TYPE_TINT[s.type] || '#e0f2fe' }}>{TYPE_ICON[s.type] || '⭐'}</span>
              <span className="jr-tx"><b title={s.ar}>{s.ar}</b><small><span className="jr-chip">{chip}</span>{s.en}</small></span>
            </>
          );
          return (
            <li key={s.n} className={'jr-stop ' + state + (i >= 6 && i !== here ? ' more' : '')}>
              {s.locked
                ? <div className="jr-card" title="يُفتح بعد الخطوة السابقة">{body}</div>
                : <Link to={s.to} className="jr-card" onClick={() => clickSound()}>{body}</Link>}
            </li>
          );
        })}
        {theme.key !== 'classic' && <li className="jr-stop goal"><div className="jr-card"><span className="jr-ic">{theme.goal}</span><span className="jr-tx"><b>نهاية الدرس</b><small>Finish</small></span></div></li>}
      </ol>
      {steps.length > 6 && <button type="button" className="jr-more" onClick={() => setAllStops(v => !v)}>{showAll ? 'عرض أقل ▲' : `عرض كل المحطات (${steps.length}) ▼`}</button>}
    </div>
  );
}

/* تبويب «أدواتي»: حقيبة بتبويبات صغيرة — أداة واحدة بعرض الصفحة */
function ToolsPanel({ P }) {
  const H = P.helpers || {};
  const kinds = [
    (H.vocabulary?.length > 0 || H.vocab_table?.rows?.length > 0) && { k: 'vocab', ico: '🃏', t: 'المفردات', n: (H.vocabulary?.length || 0) || H.vocab_table.rows.length },
    H.phrases?.length > 0 && { k: 'phrases', ico: '💬', t: 'العبارات', n: H.phrases.length },
    H.pronunciation?.length > 0 && { k: 'pron', ico: '🎤', t: 'النطق', n: H.pronunciation.length },
    H.grammar && { k: 'grammar', ico: '📐', t: 'القاعدة' },
    P.learning_outcomes?.length > 0 && { k: 'outcomes', ico: '🎯', t: 'ماذا ستتعلم؟' },
  ].filter(Boolean);
  const [k, setK] = useState(kinds[0]?.k);
  return (
    <div className="lp-panel lp-tools">
      <div className="lp-bag-head"><span className="lp-bag">🎒</span><div><b>حقيبة أدواتك</b><small>كل ما تحتاجه لهذا الدرس في مكان واحد</small></div></div>
      <div className="lp-subtabs">
        {kinds.map(x => (
          <button key={x.k} className={'lp-subtab' + (k === x.k ? ' on' : '')} onClick={() => { clickSound(); setK(x.k); }}>
            <span>{x.ico}</span>{x.t}{x.n ? <em>{x.n}</em> : null}
          </button>
        ))}
      </div>
      <div className="lp-tool-one" key={k}>{k === 'outcomes' ? <Outcomes list={P.learning_outcomes} bare /> : <Tools P={{ ...P, mascot: null }} only={k} />}</div>
    </div>
  );
}

/* الهيرو: اسم الدرس + التقدم + زر المتابعة */
function LessonHero({ P, finished }) {
  const nav = useNavigate();
  const desc = splitBi(P.lesson.description);
  const descEn = P.lesson.description_en || desc.en;
  const nl = P.next_lesson;
  // بعد تسليم أسئلة الجزء: الزر الأول في أعلى الصفحة هو «التالي: الجزء التالي»
  const showNextPart = !!nl && (finished || !!P.task?.submitted);
  const goNextPart = () => { clickSound(); if (nl.is_locked) return showToast(`«${nl.name}» يُفتح بعد إنهاء هذا الجزء`, '🔒'); nav('/lesson?id=' + nl.id); window.scrollTo({ top: 0 }); };
  const hasWatch = P.videos?.length > 0 || showPics(P);
  const steps = P.journey || [];
  const done = steps.filter(a => a.status === 'completed').length;
  const pct = lessonPct(P);
  const nextAct = steps.find(a => !a.is_locked && a.status !== 'completed') || steps.find(a => !a.is_locked);
  const img = realImg(P.gallery?.[0]?.url);
  const R = 34, C = 2 * Math.PI * R;
  return (
    <section className="lp-hero">
      <div className="lp-hero-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="lp-hero-main">
        <div className="lp-hero-badge">{P.unit?.title}</div>
        <h1>{P.lesson.name || P.passage?.title}</h1>
        {(P.lesson.name_en || P.passage?.title_en) && <div className="lp-hero-en">{P.lesson.name_en || P.passage?.title_en}</div>}
        {desc.ar && <p className="lp-hero-desc">{desc.ar}</p>}
        {descEn && <p className="lp-hero-desc-en" dir="ltr">{descEn}</p>}
        {/* كل بطاقة تنقل إلى جزئها في الدرس */}
        <div className="lp-hero-chips">
          {P.videos?.length > 0 && hasWatch && <button type="button" onClick={() => gotoStep('watch')}>🎬 {P.videos.length} فيديو <small data-tr-en>Video</small></button>}
          {P.task?.questions?.length > 0 && <button type="button" onClick={() => gotoStep('practice')}>✍️ {P.task.questions.length} سؤال <small data-tr-en>Questions</small></button>}
          {steps.length > 0 && <button type="button" onClick={() => gotoStep('play')}>🧩 {steps.length} أنشطة إضافية <small data-tr-en>Extra activities</small></button>}
          {P.stories?.length > 0 && <button type="button" onClick={() => gotoStep('stories')}>📚 {P.stories.length} قصة <small data-tr-en>Stories</small></button>}
        </div>
        <div className="lp-hero-ctas">
          {showNextPart && (
            <button className="lp-cta lp-cta-next" onClick={goNextPart}>
              <b className="t">التالي: {nl.name}<small data-tr-en>Next part</small></b> <span>←</span>
            </button>
          )}
          <button className={'lp-cta' + (showNextPart ? ' ghost' : '')} onClick={() => { clickSound(); document.getElementById('lesson-core')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
            {P.task?.submitted || finished ? 'راجع الدرس' : 'ابدأ الدرس'} {!showNextPart && <span>←</span>}
          </button>
          {nextAct && (
            <button className="lp-cta ghost" onClick={() => { clickSound(); nav(activityLink(P.lesson.id, nextAct.activity_id)); }}>
              🧩 نشاط إضافي: {nextAct.title || nextAct.type_label}
            </button>
          )}
        </div>
      </div>
      <div className="lp-hero-side">
        {img
          ? <button type="button" className="lp-hero-img zoomable" title="اضغط لتكبير الصورة" onClick={() => openFile({ url: img, name: P.lesson.name || 'صورة الدرس', file_type: 'image' })}><img src={img} alt="" /></button>
          : <div className="lp-hero-img ph">📘</div>}
        <div className="lp-ring" title="تقدمك في الدرس">
          <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r={R} className="bg" /><circle cx="40" cy="40" r={R} className="fg" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} /></svg>
          <div><b>{pct}%</b><small>تقدمك</small></div>
        </div>
      </div>
    </section>
  );
}

/* مشغل فيديو بغلاف: صورة الدرس + زر تشغيل كبير، يتحول للمشغل عند الضغط */
export function LessonVideo({ v, poster }) {
  const [on, setOn] = useState(false);
  const emb = embedUrl(v.url);
  // اسم الملف المرفوع (video_1_12-37_...) لا يُعرض كعنوان
  const name = v.name && !/^[\w.\-]+$/.test(v.name.trim()) ? v.name : null;
  return (
    <div className="lp-video">
      <div className="lp-video-frame">
        {!on ? (
          <button className="lp-video-cover" onClick={() => { clickSound(); setOn(true); }} aria-label={'شغّل: ' + (name || 'الفيديو')}>
            {poster ? <img src={poster} alt="" /> : <span className="lp-video-ph" />}
            <span className="lp-video-shade" />
            <span className="lp-play">▶</span>
            {v.duration && <span className="lp-dur">⏱ {v.duration}</span>}
          </button>
        ) : emb
          ? <iframe src={emb} title={name || 'video'} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : <video src={v.url} controls autoPlay playsInline />}
      </div>
      {(name || v.description) && (
        <div className="lp-video-info">
          {name && <div className="t">{name}</div>}
          {v.description && <div className="d">{v.description}</div>}
        </div>
      )}
    </div>
  );
}

/* شريط التبويبات: لما يلزق فوق يبقى بعرض الشاشة بدون حواف */
export function useStuck(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => el.classList.toggle('stuck', el.getBoundingClientRect().top <= 1);
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  });
}

/* «خطوتي التالية | My next step»: خطوة التدخل المرتبطة بالسؤال بجملة بسيطة بالعربية والإنجليزية (الرمز للمعلم فقط)
   ثم أسئلة الدعم: أسئلة «دعم» في الدرس نفسه (onSupport) وأنشطة الدعم المربوطة بالخطوة */
function PracticeThis({ iv, bare, onSupport }) {
  if (!iv?.text && !iv?.text_en && !iv?.activities?.length) return null;
  return (
    <div className={'lp-practice' + (bare ? ' bare' : '')}>
      {!bare && <b>🎯 خطوتي التالية <small data-tr-en>My next step</small></b>}
      {iv.text && <p>{iv.text}</p>}
      {iv.text_en && <p dir="ltr" className="en" data-tr-en>{iv.text_en}</p>}
      {(onSupport || iv.activities?.length > 0) && (
        <div className="lp-support">
          <span>أسئلة الدعم <small data-tr-en>Support questions</small></span>
          {onSupport && <button type="button" className="btn small" onClick={onSupport}>▶ ابدأ أسئلة الدعم</button>}
          {(iv.activities || []).map(a => (
            <Link key={a.id} className="btn small" to={activityLink(a.lesson_id || '', a.id) + '&library=1'}>▶ {a.title || 'نشاط دعم'}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* الإجابة الصحيحة + شرح الإجابة (بالعربية والإنجليزية) — بعد الإجابة وفي المراجعة */
function AnswerReview({ rv, v }) {
  if (!rv || (v !== true && v !== false)) return null;
  const right = v === false && rv.text;
  if (!right && !rv.explanation && !rv.explanation_en) return null;
  return (
    <div className="lp-review">
      {right && <div className="lp-review-right"><b>✓ الإجابة الصحيحة <small data-tr-en>Correct answer</small></b><p>{rv.text}</p></div>}
      {(rv.explanation || rv.explanation_en) && (
        <div className="lp-review-why">
          <b>💡 شرح الإجابة <small data-tr-en>Explanation</small></b>
          {rv.explanation && <p>{rv.explanation}</p>}
          {rv.explanation_en && <p dir="ltr" className="en" data-tr-en>{rv.explanation_en}</p>}
        </div>
      )}
    </div>
  );
}

/* تجميع النواتج حسب المهارة: شرائح للمهارات وقائمة المهارة المختارة فقط */
const SKILL_FALLBACK = { 2: ['القراءة', '#10B981'], 3: ['الكتابة', '#DB2777'], 4: ['الاستماع', '#7C3AED'], 5: ['التحدث', '#0891B2'], 6: ['النحو', '#0D9488'] };
export function groupBySkill(list) {
  const map = new Map();
  for (const o of list || []) {
    const k = o.skill_id || 0;
    const fb = SKILL_FALLBACK[k];
    if (!map.has(k)) map.set(k, { id: k, name: o.skill_name || fb?.[0] || (k ? `مهارة ${map.size + 1}` : 'مهارات عامة'), color: o.skill_color || fb?.[1] || '#6366f1', items: [] });
    map.get(k).items.push(o);
  }
  return [...map.values()];
}

export function SkillTabs({ groups, cur, setCur, doneOf }) {
  if (groups.length < 2) return null;
  return (
    <div className="lp-skilltabs">
      {groups.map(g => {
        const done = doneOf ? g.items.filter(doneOf).length : null;
        return (
          <button key={g.id} className={'lp-skilltab' + (cur === g.id ? ' on' : '')} style={{ '--sk': g.color }} onClick={() => setCur(g.id)}>
            {g.name} <small>{done !== null ? `${done}/${g.items.length}` : g.items.length}</small>
          </button>
        );
      })}
    </div>
  );
}

/* نواتج التعلم — نواتج هذا الدرس فقط، مقسّمة حسب المهارة: 3 لكل مهارة والباقي تحت «عرض الكل»
   الترجمة الإنجليزية تحت كل ناتج بخط صغير، وتظهر أيضاً عند المرور بالماوس */
const OUTCOMES_PER_SKILL = 3;
function Outcomes({ list, bare }) {
  const groups = groupBySkill(list);
  const [cur, setCur] = useState(null);
  const [all, setAll] = useState(false);
  if (!groups.length) return null;
  const g = groups.find(x => x.id === cur) || groups[0];
  const shown = all ? g.items : g.items.slice(0, OUTCOMES_PER_SKILL);
  return (
    <div className={'lp-outcomes' + (bare ? ' bare' : '')}>
      <div className="lp-outcomes-head"><img src="/img/target2.png" alt="" /><div><b>ماذا ستتعلم؟</b><small>Learning Outcomes</small></div></div>
      <SkillTabs groups={groups} cur={g.id} setCur={(id) => { setCur(id); setAll(false); }} />
      <ul>{shown.map(o => (
        <li key={o.id}>
          {o.title_en ? <span className="tr-hover lp-oc-t" data-tr={o.title_en}>{o.title}</span> : o.title}
          {o.title_en && <small className="lp-oc-en" dir="ltr">{o.title_en}</small>}
        </li>
      ))}</ul>
      {g.items.length > OUTCOMES_PER_SKILL && <button className="lp-more" onClick={() => setAll(!all)}>{all ? 'عرض أقل ▲ | Show less' : `عرض الكل (${g.items.length}) ▼ | Show all`}</button>}
    </div>
  );
}

/* فيديوهات الدرس مقسّمة: القراءة / النحو / أخرى */
const VIDEO_GROUPS = [
  { k: 'reading', ico: '📖', t: 'فيديو القراءة', e: 'Reading' },
  { k: 'grammar', ico: '📐', t: 'فيديو النحو', e: 'Grammar' },
  { k: null, ico: '🎬', t: 'فيديوهات الدرس', e: 'Lesson videos' },
];
function WatchPanel({ videos, poster, pics = [], next = [], onPick }) {
  const groups = VIDEO_GROUPS.map(g => ({ ...g, list: videos.filter(v => (v.category || null) === g.k) })).filter(g => g.list.length);
  const titled = groups.length > 1 || groups[0]?.k || pics.length > 0;
  return (
    <div className="lp-panel lp-watch">
      <div className="lp-watch-main">
        {groups.map(g => (
          <section key={g.k || 'other'} className="lp-vsec">
            {titled && <div className="lp-vsec-head"><span>{g.ico}</span><b>{g.t}</b><small>{g.e}</small></div>}
            {g.list.map(v => <LessonVideo key={v.id} v={v} poster={v.poster || poster} />)}
          </section>
        ))}
        {pics.length > 0 && (
          <section className="lp-vsec">
            <div className="lp-vsec-head"><span>🖼️</span><b>صور الدرس</b><small>Lesson pictures</small></div>
            <div className="lp-pics">
              {pics.map(g => (
                <figure key={g.id} className="lp-pic">
                  <Picture src={g.url} alt={g.alt || g.name || 'صورة الدرس'} cut={false} />
                  {(g.source === 'section' && g.name) || g.description ? <figcaption>{g.source === 'section' && g.name && <b>{g.name}</b>}{g.description && <span>{g.description}</span>}</figcaption> : null}
                </figure>
              ))}
            </div>
          </section>
        )}
      </div>
      {next.length > 0 && (
        <aside className="lp-watch-side">
          <div className="hd"><span>🧭</span><div><b>بعد المشاهدة</b><small>أكمل رحلة الدرس</small></div></div>
          <ol>
            {next.map((t, i) => (
              <li key={t.k}><button onClick={() => onPick(t.k)}>
                <span className="n">{i + 1}</span><span className="ic">{t.ico}</span>
                <span className="tx"><b>{t.t}</b><small>{t.e}</small></span>
                {t.n ? <em>{t.n}</em> : null}<span className="go">←</span>
              </button></li>
            ))}
          </ol>
        </aside>
      )}
    </div>
  );
}

/* ترجمة الجمل عند المرور — بالون واحد بموضع ثابت (fixed) يُحسب من مكان السطر:
   فوق السطر، أو تحته لو لا توجد مساحة فوقه، ولا يخرج أبداً عن حدود الصفحة (بدل ::after الذي كان يُقص في أول/آخر سطر) */
function TrTip() {
  const [t, setT] = useState(null);
  const [pos, setPos] = useState(null);
  const ref = useRef();
  useEffect(() => {
    const over = (e) => {
      const el = e.target.closest?.('.tr-hover');
      if (el?.dataset.tr) setT(c => (c?.el === el ? c : { el, text: el.dataset.tr, y: e.clientY }));
    };
    const out = (e) => { const el = e.target.closest?.('.tr-hover'); if (el && !el.contains(e.relatedTarget)) setT(null); };
    const hide = () => setT(null);
    document.addEventListener('mouseover', over);
    document.addEventListener('mouseout', out);
    window.addEventListener('scroll', hide, true);
    return () => { document.removeEventListener('mouseover', over); document.removeEventListener('mouseout', out); window.removeEventListener('scroll', hide, true); };
  }, []);
  useLayoutEffect(() => {
    if (!t || !ref.current) { setPos(null); return; }
    const rects = [...t.el.getClientRects()];
    const r = rects.find(x => t.y >= x.top - 3 && t.y <= x.bottom + 3) || t.el.getBoundingClientRect();   // السطر تحت الماوس
    const w = ref.current.offsetWidth, h = ref.current.offsetHeight, gap = 10, m = 8;
    // شريط الخطوات اللاصق أعلى الشاشة لا يغطي البالون
    const bar = document.querySelector('.lp-tabs')?.getBoundingClientRect();
    const minTop = bar && bar.top <= 4 && bar.bottom < r.top ? bar.bottom + 4 : m;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const roomUp = r.top - gap - minTop, roomDown = vh - r.bottom - gap - m;
    const below = roomUp < h && roomDown > roomUp;
    const top = below ? Math.min(r.bottom + gap, vh - h - m) : Math.max(minTop, r.top - h - gap);
    const cx = r.left + r.width / 2;
    const left = Math.max(m, Math.min(vw - w - m, cx - w / 2));
    setPos({ top, left, below, ax: Math.max(14, Math.min(w - 14, cx - left)) });
  }, [t]);
  if (!t) return null;
  return createPortal(
    <div ref={ref} className={'tr-tip' + (pos?.below ? ' below' : '')} dir="ltr" role="tooltip"
      style={pos ? { top: pos.top, left: pos.left, '--ax': pos.ax + 'px' } : { top: 0, left: 0, visibility: 'hidden' }}>{t.text}</div>,
    document.body,
  );
}

/* تشغيل أصوات الجمل بالتتابع (لو لا يوجد صوت واحد للنص كاملاً) */
function playSequence(list, rate, onIdx) {
  let i = 0, started = false, stopped = false;
  const stop = () => { if (stopped) return; stopped = true; off(); onIdx(null); };
  const next = () => {
    if (stopped) return;
    if (i >= list.length) return stop();
    onIdx(list[i].idx); started = false;
    playClip(list[i++].src, rate);
  };
  const off = onAudio((src) => {
    if (stopped) return;
    if (src) { if (src !== list[i - 1]?.src) stop(); else started = true; }
    else if (started) { started = false; setTimeout(next, 250); }
  });
  next();
  return () => { stop(); stopAudio(); };
}

const PASSAGE_FORM_LABEL = { paragraph: ['فقرة', 'Paragraph'], dialogue: ['حوار', 'Dialogue'], letter: ['رسالة', 'Letter'], email: ['بريد إلكتروني', 'Email'], list: ['قائمة', 'List'] };
const Tr = ({ ar, en, className = '' }) => (en ? <span className={'tr-hover ' + className} data-tr={en}>{ar}</span> : <span className={className}>{ar}</span>);

/* النص كاملاً — فقرات مبنية من أسطر النص (يبدأ سطر «بداية فقرة جديدة» فقرة جديدة)، بشكل النص المختار في الإدارة */
function PassageWhole({ pass, cur }) {
  const ps = pass.paragraphs || [];
  const form = pass.form || 'dialogue';
  const M = pass.meta || {};
  const flagged = ps.some(p => p.new_paragraph);
  const blocks = [];
  ps.forEach((p, i) => {
    const fresh = i === 0 || (flagged && p.new_paragraph);
    if (fresh) blocks.push([]);
    blocks[blocks.length - 1].push(p);
  });
  const sentence = (p) => (
    <span key={p.index} className={'lp-sent' + (cur === p.index ? ' on' : '')}>
      {form === 'dialogue' && p.speaker && <b className="lp-who-in">{p.icon ? p.icon + ' ' : ''}{p.speaker}: </b>}
      <Tr ar={p.text} en={p.text_en} />{' '}
    </span>
  );
  const body = blocks.map((b, k) => <p key={k} className="lp-par">{b.map(sentence)}</p>);
  if (form === 'list') return (
    <ol className="lp-whole lp-list">{ps.map(p => <li key={p.index} className={cur === p.index ? 'on' : ''}><Tr ar={p.text} en={p.text_en} /></li>)}</ol>
  );
  if (form === 'letter') return (
    <div className="lp-whole lp-letter">
      {M.greeting && <p className="lp-l-greet"><Tr ar={M.greeting} en={M.greeting_en} /></p>}
      {body}
      {(M.closing || M.signature) && (
        <div className="lp-l-end">
          {M.closing && <span><Tr ar={M.closing} en={M.closing_en} /></span>}
          {M.signature && <b><Tr ar={M.signature} en={M.signature_en} /></b>}
        </div>
      )}
    </div>
  );
  if (form === 'email') return (
    <div className="lp-whole lp-email">
      <div className="lp-mail-head">
        {[['from', 'من', 'From'], ['to', 'إلى', 'To'], ['subject', 'الموضوع', 'Subject']].filter(([k]) => M[k]).map(([k, ar, en]) => (
          <div key={k} className="row"><span className="l">{ar} <small>{en}</small></span><span className="v"><Tr ar={M[k]} en={M[k + '_en']} /></span></div>
        ))}
      </div>
      <div className="lp-mail-body">{body}</div>
    </div>
  );
  return <div className={'lp-whole lp-form-' + form}>{body}</div>;
}

/* تبويب «اقرأ واستمع»: النص كاملاً (فقرات + تشغيل صوت النص كاملاً) · «جملة جملة» (العرض السابق) */
function ReadPanel({ P }) {
  const [speed, setSpeed] = useState('1.0x');
  const [view, setView] = useState('whole');
  const [cur, setCur] = useState(null);
  const stopSeq = useRef(null);
  useEffect(() => () => stopSeq.current?.(), []);
  const pass = P.passage;
  if (!pass?.paragraphs?.length && !pass?.audio && !pass?.instruction) return <Empty t="لا يوجد نص قرائي لهذا الدرس" e="No reading for this lesson" />;
  const form = pass.form || 'dialogue';
  const clips = (pass.paragraphs || []).filter(p => p.audio).map(p => ({ src: p.audio, idx: p.index }));
  const playAll = () => {
    if (stopSeq.current) { stopSeq.current(); stopSeq.current = null; return; }
    if (pass.audio) return playClip(pass.audio, parseFloat(speed));
    if (clips.length) stopSeq.current = playSequence(clips, parseFloat(speed), (i) => { setCur(i); if (i === null) stopSeq.current = null; });
  };
  const fl = PASSAGE_FORM_LABEL[form] || PASSAGE_FORM_LABEL.dialogue;
  return (
    <div className="lp-panel">
      {pass?.instruction && <p className="lp-note">💡 {pass.instruction} مرّر الماوس فوق أي جملة لترى ترجمتها.</p>}
      {(pass?.audio || clips.length > 0) && (
        <div className="lp-audio">
          <button className="lp-audio-play" onClick={playAll} aria-label="استمع للنص كاملاً">{cur !== null ? '■' : '▶'}</button>
          <div className="lp-audio-txt"><b>{form === 'dialogue' ? 'استمع للحوار كاملاً' : 'استمع للنص كاملاً'}</b><small>{form === 'dialogue' ? 'Listen to the whole dialogue' : 'Listen to the whole text'}</small></div>
          <div className="speed-pills">
            {['0.75x', '1.0x', '1.25x'].map(s => <button key={s} className={'speed-pill' + (speed === s ? ' active' : '')} onClick={() => setSpeed(s)}>{s}</button>)}
          </div>
        </div>
      )}
      {pass?.paragraphs?.length > 0 && (
        <>
          <div className="lp-subtabs lp-readtabs">
            <button className={'lp-subtab' + (view === 'whole' ? ' on' : '')} onClick={() => { clickSound(); setView('whole'); }}><span>📄</span>النص كاملاً <small>{fl[1]}</small></button>
            <button className={'lp-subtab' + (view === 'lines' ? ' on' : '')} onClick={() => { clickSound(); setView('lines'); }}><span>☰</span>جملة جملة <small>Line by line</small></button>
          </div>
          {pass.title && <h3 className="lp-pass-title"><Tr ar={pass.title} en={pass.title_en} /></h3>}
          {view === 'whole' && <PassageWhole pass={pass} cur={cur} />}
          {view === 'lines' && (
            <div className="lp-chat">
              {pass.paragraphs.map((p, i) => (
                <div className={'lp-msg' + (i % 2 && form === 'dialogue' ? ' alt' : '') + (!p.speaker && !p.icon ? ' plain' : '') + (cur === p.index ? ' on' : '')} key={p.index}>
                  {(p.speaker || p.icon) && <span className="av">{p.icon}</span>}
                  <div className="body">
                    {(p.speaker || p.audio) && <div className="who">{p.speaker}{p.audio && <button className="sound-btn" onClick={() => playClip(p.audio, parseFloat(speed))} aria-label={'استمع: ' + (p.speaker || p.text)}>🔊</button>}</div>}
                    <div className="bubble"><span className="tr-hover" data-tr={p.text_en}>{p.text}</span></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* علامة «مكتمل» (دائرة بداخلها صح) + حفظ إنهاء الجزء ليظهر على بطاقة الجزء في صفحة الوحدة */
export const DoneIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="currentColor" /><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const PART_DONE_KEY = 'masar-part-done';
export const partDoneIds = () => { try { return JSON.parse(localStorage.getItem(PART_DONE_KEY) || '[]').map(String); } catch { return []; } };
const markPartDone = (id) => { try { const l = partDoneIds(); if (!l.includes(String(id))) localStorage.setItem(PART_DONE_KEY, JSON.stringify([...l, String(id)].slice(-500))); } catch { /* private mode */ } };

/* أدوار أسئلة «تدرّب» (من الإدارة) → ثلاث مجموعات + الاختبار القصير
   الدرس: التهيئة ← الأساسية ← بطاقة الخروج · خطوتي التالية: دعم (أقل من 50% في بطاقة الخروج أو إجابة خطأ) أو تحدٍّ (50% فأكثر)
   تدريب إضافي: لمن يريد · الاختبار القصير: خطوة مستقلة بعد أسئلة الجزء */
const LESSON_ROLE_ORDER = { warmup: 0, core: 1, exit_ticket: 2 };
const ROLE_LABEL = { warmup: ['تهيئة', 'Warm-up'], exit_ticket: ['بطاقة الخروج', 'Exit ticket'], support: ['دعم', 'Support'], challenge: ['تحدٍّ', 'Challenge'], extra: ['تدريب إضافي', 'More practice'] };
const GROUP_LOOK = { lesson: ['الدرس', 'The lesson', '📘'], next: ['خطوتي التالية', 'My next step', '🎯'], extra: ['تدريب إضافي', 'More practice', '➕'] };
const roleOf = (q) => q.role || 'core';
const quizQuestions = (P) => (P.task?.questions || []).filter(q => roleOf(q) === 'quiz');
const practiceQuestions = (P) => (P.task?.questions || []).filter(q => roleOf(q) !== 'quiz');

/* تبويب «تدرّب» (والاختبار القصير بـ quiz): سؤال واحد في المرة (كل الأنواع) + خريطة الأسئلة + ملخّص الأخطاء + تحقق من نفسك */
function PracticePanel({ P, next, nextPart, onDone, quiz = false, unlocked = true }) {
  const { reload: reloadHome } = useHome();
  const task = P.task;
  const all = quiz ? quizQuestions(P) : practiceQuestions(P);
  const skillNames = new Map((P.skills || []).map(s => [s.skill_id, s.name]));
  const draft = task?.draft || {};
  const ids = new Set(all.map(q => String(q.id)));
  const [ans, setAns] = useState(() => Object.fromEntries(Object.entries(draft).filter(([k]) => ids.has(k)).map(([k, d]) => [k, d?.answer])));
  const [checks, setChecks] = useState(() => (quiz ? {} : Object.fromEntries(Object.entries(draft).filter(([k, d]) => ids.has(k) && d && d.is_correct !== undefined).map(([k, d]) => [k, d.is_correct]))));
  const [reviews, setReviews] = useState(() => task?.reviews || {});
  const [checking, setChecking] = useState(false);
  // محاولات خاطئة في هذه الجلسة: بعد الأولى «حاول مرة أخرى» دون الإجابة، وبعد الثانية تظهر الإجابة الصحيحة
  const [wrongTries, setWrongTries] = useState({});
  const [grp, setGrp] = useState('lesson');
  const [i, setI] = useState(0);
  const [map, setMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState((quiz ? task?.quiz?.result : task?.result) || null);
  const [started, setStarted] = useState(!!res);
  const [wrongOnly, setWrongOnly] = useState(false);
  const [checked, setChecked] = useState(() => (P.self_check?.items || []).filter(x => x.checked).map(x => x.index));
  const saveTimer = useRef();
  const finishRef = useRef();
  const topRef = useRef();
  const resAns = (id) => res?.answers?.find(a => a.question_id === id);
  // الحكم: من التسليم (إن كان السؤال فيه) وإلا من «تحقّق من إجابتي»
  const verdict = (id) => (resAns(id) ? resAns(id).is_correct : checks[id]);
  const valueOf = (id) => (ans[id] !== undefined ? ans[id] : resAns(id)?.answer ?? undefined);

  // المجموعات
  const lessonQs = all.map((q, k) => [q, k]).filter(([q]) => LESSON_ROLE_ORDER[roleOf(q)] !== undefined)
    .sort((a, b) => LESSON_ROLE_ORDER[roleOf(a[0])] - LESSON_ROLE_ORDER[roleOf(b[0])] || a[1] - b[1]).map(x => x[0]);
  const byRole = (r) => all.filter(q => roleOf(q) === r);
  const graded = (list) => list.filter(q => verdict(q.id) === true || verdict(q.id) === false);
  const pctOf = (list) => { const g = graded(list); return g.length ? Math.round(g.filter(q => verdict(q.id) === true).length / g.length * 100) : null; };
  const exitQs = byRole('exit_ticket').length ? byRole('exit_ticket') : lessonQs;
  const exitDone = exitQs.length > 0 && exitQs.every(q => verdict(q.id) !== undefined);
  const exitPct = pctOf(exitQs);
  const anyWrong = lessonQs.some(q => verdict(q.id) === false);
  // أقل من 50% في بطاقة الخروج ← دعم، 50% فأكثر ← تحدٍّ — والإجابة الخطأ قبل بطاقة الخروج تفتح الدعم
  const stepKind = exitDone && exitPct !== null ? (exitPct < 50 ? 'support' : 'challenge') : anyWrong ? 'support' : null;
  const hasNext = !quiz && (byRole('support').length + byRole('challenge').length) > 0;
  const stepQs = stepKind ? byRole(stepKind) : [];
  const groups = quiz ? [{ k: 'lesson', list: all }] : [
    { k: 'lesson', list: lessonQs },
    hasNext && { k: 'next', list: stepQs, locked: !stepQs.length },
    byRole('extra').length > 0 && { k: 'extra', list: byRole('extra') },
  ].filter(Boolean);
  const G = groups.find(g => g.k === grp) || groups[0];
  const scope = groups.flatMap(g => g.list);   // كل ما يحق للطالب حله الآن
  const wrongList = scope.filter(q => verdict(q.id) === false);
  const qs = wrongOnly && wrongList.length ? wrongList : G.locked ? [] : G.list;

  const check = (q) => {
    if (checking || !isAnswered(q, ans[q.id])) return;
    setChecking(true);
    api.checkLessonAnswer(P.lesson.id, q.id, ans[q.id]).then(r => {
      setChecks(c => ({ ...c, [q.id]: r.is_correct }));
      if (r.is_correct === false) setWrongTries(t => ({ ...t, [q.id]: (t[q.id] || 0) + 1 }));
      if (r.review) setReviews(x => ({ ...x, [q.id]: r.review }));
      if (r.is_correct === true) dingSound(); else if (r.is_correct === false) buzzSound();
    }, ex => showToast(ex.message, '⚠️')).finally(() => setChecking(false));
  };
  const autoT = useRef({});
  const answer = (q, val) => {
    setAns(a => ({ ...a, [q.id]: val }));
    clearTimeout(autoT.current[q.id]);
    autoT.current[q.id] = setTimeout(() => api.checkLessonAnswer(P.lesson.id, q.id, val ?? null, true).catch(() => {}), 700);
  };
  const tryAgain = (q) => { clickSound(); setChecks(c => { const n = { ...c }; delete n[q.id]; return n; }); setAns(a => { const n = { ...a }; delete n[q.id]; return n; }); };
  const submitList = quiz ? all : scope;
  const answeredCount = submitList.filter(q => isAnswered(q, ans[q.id])).length;

  const scrollTop = () => {
    const top = topRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 80) window.scrollBy({ top: top - 90, behavior: 'smooth' });
  };
  const go = (n) => { clickSound(); setI(Math.max(0, Math.min(qs.length - 1, n))); scrollTop(); };
  const pickGroup = (k) => { clickSound(); setWrongOnly(false); setGrp(k); setI(0); scrollTop(); };
  const openSupport = () => { if (!stepQs.length) return; pickGroup('next'); };
  const jumpTo = (q) => {
    clickSound(); setWrongOnly(false);
    const g = groups.find(x => x.list.some(y => y.id === q.id));
    if (!g) return;
    setGrp(g.k); setI(g.list.findIndex(y => y.id === q.id)); scrollTop();
  };
  const submit = () => {
    if (busy) return;
    const left = submitList.length - answeredCount;
    if (left > 0 && !window.__lpConfirmed) {
      window.__lpConfirmed = true;
      return showToast(`باقي ${left} سؤال بدون إجابة — اضغط «سلّم» مرة ثانية للتسليم`, '📝');
    }
    window.__lpConfirmed = false;
    setBusy(true);
    api.submitLessonTask(P.lesson.id, submitList.map(x => ({ question_id: x.id, answer: ans[x.id] ?? null })), quiz ? 'quiz' : undefined).then(r => {
      setRes(r); setI(0); setWrongOnly(false);
      if (r.reviews) setReviews(x => ({ ...x, ...r.reviews }));
      if (!quiz) onDone?.();
      if (!quiz && (r.correct_count ?? 0) > 0) markPartDone(P.lesson.id);
      setTimeout(() => finishRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      r.percentage >= 60 ? dingSound() : buzzSound();
      if (r.reward?.level_up) showToast(`مبروك! وصلت إلى المستوى ${r.reward.level}`, '🎉');
      else if (r.reward?.points_earned) showToast(`+${r.reward.points_earned} نقطة! أُضيفت لرصيدك`, '⭐');
      else showToast(`أجبت ${r.correct_count} من ${r.questions_count} إجابات صحيحة`, '✅');
      reloadHome();
    }, ex => showToast(ex.message, '⚠️')).finally(() => setBusy(false));
  };
  const retry = () => { clickSound(); setRes(null); setAns({}); setChecks({}); setWrongTries({}); setI(0); setGrp('lesson'); setWrongOnly(false); if (quiz) setStarted(false); };
  const toggleCheck = (idx) => {
    clickSound();
    const next = checked.includes(idx) ? checked.filter(x => x !== idx) : [...checked, idx];
    setChecked(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => api.saveSelfCheck(P.lesson.id, next).catch(ex => showToast(ex.message, '⚠️')), 500);
  };
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  if (quiz) {
    // «الاختبار القصير | Quiz»: يُفتح بعد أسئلة الجزء — شاشة بداية، ثم الأسئلة، ثم نتيجة مستقلة
    const pts = all.reduce((a, q) => a + (Number(q.points) || 0), 0);
    if (!started) return (
      <div className="lp-panel">
        <div className="lp-quiz-start">
          <span className="ic" aria-hidden="true">📝</span>
          <b>الاختبار القصير</b><small data-tr-en>Quiz</small>
          <div className="lp-quiz-facts">
            <span>{all.length} أسئلة <small data-tr-en>{all.length} questions</small></span>
            {pts > 0 && <span>{pts} درجة <small data-tr-en>{pts} marks</small></span>}
          </div>
          <p>أجب عن كل الأسئلة ثم اضغط «سلّم الاختبار» — تظهر نتيجتك بعد التسليم.<small data-tr-en>Answer all the questions, then submit. Your result appears after you submit.</small></p>
          {unlocked
            ? <button className="lp-check-btn" onClick={() => { clickSound(); setStarted(true); }}>ابدأ الاختبار ←</button>
            : <div className="lp-quiz-lock">🔒 يُفتح بعد إنهاء أسئلة «تدرّب» في هذا الجزء <small data-tr-en>Opens after you finish the practice questions of this part</small></div>}
        </div>
      </div>
    );
  }

  if (!all.length && !P.self_check?.items?.length) return <Empty t="لا توجد أسئلة تدريب لهذا الدرس" e="No practice for this lesson" />;
  const q = qs[Math.min(i, Math.max(0, qs.length - 1))];
  const at = q ? qs.indexOf(q) : 0;
  const skill = q ? (skillNames.get(q.skill_id ?? null) ?? null) : null;
  const listDone = qs.filter(x => isAnswered(x, ans[x.id]) || verdict(x.id) !== undefined).length;
  const pct = qs.length ? Math.round((listDone / qs.length) * 100) : 0;
  const v = q ? verdict(q.id) : undefined;
  const last = at === qs.length - 1;
  const scored = res ? (res.correct_count ?? res.answers?.filter(a => a.is_correct).length ?? 0) : 0;   // لا «أحسنت» لو الدرجة صفر
  const partNo = P.part?.number || P.lesson?.number || 1;
  // ملخّص بعد التسليم: أخطائي · بانتظار المعلم · الصحيحة
  const sumWrong = scope.filter(x => verdict(x.id) === false);
  const sumWait = scope.filter(x => verdict(x.id) === null);
  const sumOk = scope.filter(x => verdict(x.id) === true);
  const qLabel = (x) => { const g = groups.find(y => y.list.some(z => z.id === x.id)); return (g ? g.list.findIndex(z => z.id === x.id) : 0) + 1; };
  const showSubmit = !res && (quiz || G.k === 'lesson') && !wrongOnly;
  const lockedNext = !quiz && G.k === 'next' && G.locked;

  return (
    <div className="lp-panel" ref={topRef}>
      {all.length > 0 && (
        <>
          {!quiz && groups.length > 1 && !wrongOnly && (
            <div className="lp-groups" role="tablist">
              {groups.map((g, n) => {
                const [ar0, en0, ico] = GROUP_LOOK[g.k];
                // اسم المهمة من لوحة الإدارة إن اشتركت فيه كل أسئلة المجموعة، وإلا اسم الدور
                const tnOf = (gr) => (gr.list.length && gr.list.every(x => x.task_name && x.task_name === gr.list[0].task_name) ? gr.list[0] : null);
                const tn0 = tnOf(g);
                const tn = tn0 && !groups.some(o => o !== g && o.list.some(x => x.task_name === tn0.task_name)) ? tn0 : null;
                const ar = tn ? tn.task_name : ar0;
                const en = tn ? (g.list.every(x => x.task_name_en === tn.task_name_en) && tn.task_name_en) || en0 : en0;
                const kind = g.k === 'next' && stepKind ? ROLE_LABEL[stepKind] : null;
                const done = g.list.filter(x => verdict(x.id) !== undefined || isAnswered(x, ans[x.id])).length;
                return (
                  <button key={g.k} role="tab" aria-selected={G.k === g.k} className={'lp-group' + (G.k === g.k ? ' on' : '') + (g.locked ? ' locked' : '')} onClick={() => pickGroup(g.k)}>
                    <span className="n">{n + 1}</span>
                    <span className="tx"><b>{ico} {ar}{kind && <em> · {kind[0]}</em>}</b><small data-tr-en>{en}{kind ? ` · ${kind[1]}` : ''}</small></span>
                    <span className="c">{g.locked ? '🔒' : `${done}/${g.list.length}`}</span>
                    {!g.locked && <i className="bar"><i style={{ width: (g.list.length ? Math.round(done / g.list.length * 100) : 0) + '%' }} /></i>}
                  </button>
                );
              })}
            </div>
          )}
          <div className="lp-quiz-top">
            <div className="lp-quiz-title">
              {quiz ? <b>📝 الاختبار القصير <small data-tr-en>Quiz</small></b> : <b><Bi text={task.title} /></b>}
              {!quiz && task.instruction && <small><Bi text={task.instruction} /></small>}
            </div>
            <button className="lp-map-btn" onClick={() => { clickSound(); setMap(!map); }}>🗺️ خريطة الأسئلة {map ? '▲' : '▼'}</button>
          </div>
          {wrongOnly && (
            <div className="lp-wrong-bar">
              <b>تراجع أخطاءك فقط ({wrongList.length}) <small data-tr-en>Reviewing my mistakes only</small></b>
              <button className="lp-check-btn ghost" onClick={() => { clickSound(); setWrongOnly(false); setI(0); }}>عرض كل الأسئلة</button>
            </div>
          )}
          <div className="lp-quiz-bar"><i style={{ width: pct + '%' }} /></div>
          {qs.length > 0 && (
            <div className="lp-quiz-meta">
              <span>{res ? 'مراجعة الإجابات' : `أجبت ${listDone} من ${qs.length}`}</span>
              <span>سؤال <b>{at + 1}</b> من {qs.length}</span>
            </div>
          )}

          {res && (res.percentage ?? 0) < 50 && !quiz && (() => {
            const steps = [...new Map(scope.filter(x => verdict(x.id) === false && x.intervention?.text).map(x => [x.intervention.text, x.intervention])).values()];
            return steps.length > 0 && (
              <div className="lp-practice-list">
                <b>🎯 خطوتي التالية <small data-tr-en>My next step</small></b>
                {steps.map((iv, k) => <PracticeThis key={k} iv={iv} bare />)}
                {stepKind === 'support' && stepQs.length > 0 && <button type="button" className="lp-check-btn" onClick={openSupport}>▶ ابدأ أسئلة الدعم ({stepQs.length})</button>}
              </div>
            );
          })()}
          {res && scored > 0 && !quiz && (
            <div className="lp-finish" ref={finishRef}>
              <span className="lp-done-ic big" aria-hidden="true"><DoneIcon /></span>
              <div className="tx">
                <b>أحسنت! أنهيت الجزء {partNo}</b>
                <small dir="ltr">Well done! You have finished Part {partNo}</small>
                <span className="lp-done-chip"><DoneIcon /> مكتمل <small>Completed</small></span>
              </div>
              {(nextPart || next) && <button className="lp-next-btn" onClick={(nextPart || next).go}><span className="tx"><b>{(nextPart || next).ar}</b><small>{(nextPart || next).en}</small></span><span className="a">←</span></button>}
            </div>
          )}
          {res && (
            <div className={'lp-score' + ((res.percentage ?? 0) >= 60 ? ' good' : '')} ref={scored > 0 && !quiz ? undefined : finishRef}>
              <span>{quiz ? 'نتيجة الاختبار القصير: ' : scored > 0 ? '' : '💪 استمر في التدريب! '}{res.correct_count ?? res.answers?.filter(a => a.is_correct).length} من {(res.questions_count ?? all.length) - (res.answers?.filter(a => a.is_correct === null).length || 0)}{res.percentage != null && <> · <b dir="ltr">{res.percentage}%</b></>}{res.answers?.some(a => a.is_correct === null) && <small> · {res.answers.filter(a => a.is_correct === null).length} بانتظار تقييم المعلم</small>}</span>
              <button className="lp-retry" onClick={retry}>↻ حاول مرة أخرى</button>
              {scored === 0 && nextPart && !quiz && <button className="lp-next-btn" onClick={nextPart.go}><span className="tx"><b>{nextPart.ar}</b><small>{nextPart.en}</small></span><span className="a">←</span></button>}
            </div>
          )}
          {/* ملخّص بعد آخر سؤال: أخطائي (قائمة قابلة للنقر) · بانتظار المعلم · الصحيحة */}
          {res && (
            <div className="lp-summary">
              <div className="lp-sum-box no">
                <b>✗ أخطائي ({sumWrong.length}) <small data-tr-en>My mistakes</small></b>
                {sumWrong.length > 0
                  ? <div className="lp-sum-list">{sumWrong.map(x => <button key={x.id} type="button" onClick={() => jumpTo(x)}>سؤال {qLabel(x)}{ROLE_LABEL[roleOf(x)] ? ` · ${ROLE_LABEL[roleOf(x)][0]}` : ''}</button>)}</div>
                  : <small>لا أخطاء 🎉</small>}
              </div>
              <div className="lp-sum-box wait"><b>📝 بانتظار المعلم ({sumWait.length}) <small data-tr-en>Waiting for the teacher</small></b></div>
              <div className="lp-sum-box ok"><b>✓ الصحيحة ({sumOk.length}) <small data-tr-en>Correct</small></b></div>
              {sumWrong.length > 0 && !wrongOnly && <button type="button" className="lp-check-btn" onClick={() => { clickSound(); setWrongOnly(true); setI(0); scrollTop(); }}>↺ راجع أخطائي فقط <small data-tr-en>Review my mistakes only</small></button>}
            </div>
          )}

          {map && (
            <div className="lp-map">
              {qs.map((x, k) => {
                const vv = verdict(x.id);
                // أخضر صحيح · أحمر خطأ · رمادي عند المعلم
                const cls = vv === true ? ' ok' : vv === false ? ' no' : vv === null ? ' wait' : isAnswered(x, ans[x.id]) ? ' done' : '';
                return <button key={x.id} className={'lp-dotq' + cls + (k === at ? ' on' : '')} onClick={() => go(k)}>{k + 1}</button>;
              })}
            </div>
          )}

          {lockedNext && (
            <div className="lp-next-lock">
              <b>🔒 تُفتح «خطوتي التالية» بعد بطاقة الخروج <small data-tr-en>My next step opens after the exit ticket</small></b>
              <p>أقل من 50% ← أسئلة الدعم · 50% فأكثر ← أسئلة التحدي<small data-tr-en>Below 50% → support questions · 50% or more → challenge questions</small></p>
            </div>
          )}

          {q && (
            <div className={'lp-qcard' + (v === true ? ' correct' : v === false ? ' wrong' : '')} key={q.id}>
              <div className="lp-qcard-head">
                <span className="lp-qlabel">سؤال</span>
                <span className="n">{at + 1}</span>
                {ROLE_LABEL[roleOf(q)] && <span className="lp-role">{ROLE_LABEL[roleOf(q)][0]} <small data-tr-en>{ROLE_LABEL[roleOf(q)][1]}</small></span>}
                {skill && <span className="lp-skill">{skill}</span>}
                {v === null ? <span className="lp-verdict wait">📝 بانتظار تقييم المعلم</span> : v !== undefined && <span className={'lp-verdict' + (v ? ' ok' : '')}>{v ? '✓ إجابة صحيحة' : '✗ إجابة غير صحيحة'}</span>}
              </div>
              <div className="lp-qbody"><QuestionBody q={q} value={valueOf(q.id)} onChange={(val) => !resAns(q.id) && v === undefined && answer(q, val)} readOnly={!!resAns(q.id) || v !== undefined} model={v === true || v === false ? reviews[q.id]?.model || null : null} /></div>
              {!(v === false && !resAns(q.id) && wrongTries[q.id] === 1) && <AnswerReview rv={reviews[q.id]} v={v} />}
              {resAns(q.id) && v === false && !quiz && <PracticeThis iv={q.intervention} onSupport={roleOf(q) !== 'support' && stepKind === 'support' && stepQs.length ? openSupport : null} />}
              {!resAns(q.id) && (
                <div className={'lp-check' + (v === true ? ' ok' : v === false ? ' no' : v === null ? ' wait' : '')}>
                  {v === undefined && !quiz && <button className="lp-check-btn" disabled={checking || !isAnswered(q, ans[q.id])} onClick={() => check(q)}>{checking ? '…' : 'تحقّق من إجابتي ✓'}</button>}
                  {v === undefined && quiz && <small>{isAnswered(q, ans[q.id]) ? '✓ حُفظت إجابتك — تظهر النتيجة بعد التسليم' : 'اختر إجابتك'}</small>}
                  {v === true && <><b>🎉 إجابة صحيحة! أحسنت</b>{!last && <button className="lp-check-btn" onClick={() => go(at + 1)}>السؤال التالي ←</button>}</>}
                  {v === false && wrongTries[q.id] === 1 && <><b>✗ إجابة غير صحيحة — حاول مرة أخرى <small data-tr-en>Not correct — try again</small></b><button className="lp-check-btn ghost" onClick={() => tryAgain(q)}>↻ أعد المحاولة</button></>}
                  {v === false && wrongTries[q.id] !== 1 && <b>{reviews[q.id]?.text ? <>✗ إجابة غير صحيحة — انظر الإجابة الصحيحة <small data-tr-en>Not correct — see the correct answer</small></> : <>✗ إجابة غير صحيحة <small data-tr-en>Not correct</small></>}</b>}
                  {v === false && <PracticeThis iv={q.intervention} onSupport={roleOf(q) !== 'support' && stepKind === 'support' && stepQs.length ? openSupport : null} />}
                  {v === null && !(task.teacher_reviews?.[q.id]?.status === 'graded') && <b>📝 حُفظت إجابتك — يقيّمها معلمك</b>}
                </div>
              )}
              {/* graded by the teacher (GET page → task.teacher_reviews) */}
              {task.teacher_reviews?.[q.id]?.status === 'graded' && (
                <div className="lp-check ok">
                  <b>✅ صحّحها معلمك: {task.teacher_reviews[q.id].points} من {task.teacher_reviews[q.id].max_points}</b>
                  {task.teacher_reviews[q.id].feedback && <small style={{ display: 'block' }}>ملاحظة المعلم: {task.teacher_reviews[q.id].feedback}</small>}
                  {task.teacher_reviews[q.id].rubric?.criteria?.length > 0 && <div style={{ width: '100%', marginTop: 8 }}><RubricTable t={{ ...task.teacher_reviews[q.id].rubric, choices: task.teacher_reviews[q.id].rubric.choices || {} }} /></div>}
                </div>
              )}
            </div>
          )}

          {qs.length > 0 && (
            <div className="lp-quiz-nav">
              <button className="lp-qbtn" disabled={at === 0} onClick={() => go(at - 1)}>→ السابق</button>
              <div className="lp-mini">
                {qs.slice(Math.max(0, at - 3), Math.max(0, at - 3) + 7).map((x, k) => {
                  const idx = Math.max(0, at - 3) + k;
                  return <i key={x.id} className={(idx === at ? 'on ' : '') + (isAnswered(x, ans[x.id]) || verdict(x.id) !== undefined ? 'done' : '')} />;
                })}
              </div>
              {!last && <button className="lp-qbtn primary" onClick={() => go(at + 1)}>التالي ←</button>}
              {last && showSubmit && <button className="lp-qbtn submit" disabled={busy} onClick={submit}>{busy ? '…' : quiz ? 'سلّم الاختبار ✓' : 'سلّم إجاباتك ✓'}</button>}
              {last && !showSubmit && !quiz && G.k === 'lesson' && hasNext && stepQs.length > 0 && !wrongOnly && <button className="lp-qbtn primary" onClick={() => pickGroup('next')}>خطوتي التالية ←</button>}
              {last && !showSubmit && !(G.k === 'lesson' && hasNext && stepQs.length > 0 && !wrongOnly) && <button className="lp-qbtn primary" onClick={() => go(0)}>من البداية ↺</button>}
            </div>
          )}
        </>
      )}

      {!quiz && P.self_check?.items?.length > 0 && (
        <div className="lp-selfcheck">
          <b>{P.self_check.title}</b>{!/[A-Za-z]/.test(P.self_check.title || "") && <small>Check yourself</small>}
          <div className="lp-checks">
            {P.self_check.items.map(c => (
              <label key={c.index} className={checked.includes(c.index) ? 'on' : ''}>
                <input type="checkbox" checked={checked.includes(c.index)} onChange={() => toggleCheck(c.index)} />
                <span className="box">✓</span><span><Bi text={c.text} />{c.text_en && <span className="bi-en" dir="ltr" data-tr-en>{c.text_en}</span>}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* بطاقة مفردة مدمجة: صورة (الوجه، أو الظهر إن لم توجد) + الكلمة + المعنى الإنجليزي + صوت — وتنقلب عند الضغط كما في نشاط البطاقات */
function VocabCard({ v, on, play }) {
  const [flip, setFlip] = useState(false);
  const photo = photoOnly(v.front_image) || photoOnly(v.back_image);
  const backPhoto = photoOnly(v.back_image) || photo;
  const meaning = v.back_text_en || v.front_text_en || (/[A-Za-z]/.test(v.back_text || '') ? v.back_text : null);
  const backAr = v.back_text && v.back_text !== meaning ? v.back_text : null;
  const snd = v.front_audio || v.back_audio;
  return (
    <div className={'tk-word tk-flip' + (on ? ' on' : '') + (flip ? ' flipped' : '')} role="button" tabIndex={0} aria-pressed={flip}
      onClick={() => { clickSound(); setFlip(f => !f); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip(f => !f); } }}>
      {!flip ? (
        <>
          {photo && <span className="pic"><Picture src={photo} alt="" zoom={false} /></span>}
          <b>{v.front_text}</b>
          {meaning && <small dir="ltr" data-tr-en>{meaning}</small>}
        </>
      ) : (
        <>
          {backPhoto && <span className="pic"><Picture src={backPhoto} alt="" zoom={false} /></span>}
          {meaning && <b className="en" dir="ltr" data-tr-en>{meaning}</b>}
          {backAr && <small>{backAr}</small>}
          {!meaning && !backAr && <b>{v.front_text}</b>}
          {(v.example_text || v.example_text_en) && (
            <span className="tk-example" style={{ display: 'block', marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--line)', fontSize: 12, lineHeight: 1.6 }}>
              <span style={{ display: 'block', fontSize: 10, color: 'var(--mute2)', fontWeight: 700 }}>مثال<span data-tr-en dir="ltr" style={{ marginInlineStart: 4 }}>Example</span></span>
              {v.example_text && <span style={{ display: 'block', fontWeight: 700 }}>{v.example_text}</span>}
              {v.example_text_en && <span data-tr-en dir="ltr" style={{ display: 'block', fontSize: 11, color: 'var(--mute2)' }}>{v.example_text_en}</span>}
            </span>
          )}
        </>
      )}
      <span className="tk-flip-hint" aria-hidden="true">↻</span>
      {snd && <button type="button" className="snd" aria-label={'استمع: ' + v.front_text} onClick={(e) => { e.stopPropagation(); play(); }}>🔊</button>}
    </div>
  );
}

function Tools({ P, only }) {
  const H = P.helpers || {};
  const phrases = H.phrases || [];
  const vocab = H.vocabulary || [];
  const pron = H.pronunciation || [];
  const g = H.grammar;
  const [playing, setPlaying] = useState(null);
  const play = (id, src) => { if (!src) return; setPlaying(id); playClip(src); setTimeout(() => setPlaying(p => (p === id ? null : p)), 1600); };

  const vt = H.vocab_table;
  if (only === 'vocab') return (
    <>
      {vocab.length > 0 && (
        <div className="tk-grid tk-vocab tk-vocab2">
          {vocab.map(v => <VocabCard key={v.id} v={v} on={playing === 'v' + v.id} play={() => play('v' + v.id, v.front_audio || v.back_audio)} />)}
        </div>
      )}
      {vt?.rows?.length > 0 && (
        <div className="qt-table-wrap" style={vocab.length > 0 ? { marginTop: 14 } : undefined}>
          <table className="qt-table">
            <thead><tr>{vt.columns.map((c, i) => <th key={i}>{c}</th>)}{vt.audios.some(Boolean) && <th aria-label="صوت" />}</tr></thead>
            <tbody>
              {vt.rows.map((r, ri) => (
                <tr key={ri}>
                  <td><b>{r[0]}</b></td>
                  <td dir="ltr" data-tr-en>{r[1]}</td>
                  <td>{r[2]}</td>
                  {vt.audios.some(Boolean) && (
                    <td className={'tk-pr' + (playing === 't' + ri ? ' on' : '')} style={{ display: 'table-cell' }}>
                      {vt.audios[ri] && <button type="button" className="play" onClick={() => play('t' + ri, vt.audios[ri])} aria-label={'استمع: ' + (r[0] || '')}>🔊</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );

  if (only === 'phrases') return (
    <div className="tk-grid tk-phrases">
      {phrases.map((p, i) => (
        <button type="button" key={p.ar + i} className={'tk-phrase' + (playing === 'p' + i ? ' on' : '')} disabled={!p.audio} onClick={() => play('p' + i, p.audio)}>
          <span className="snd">{p.audio ? '🔊' : '💬'}</span>
          <span className="tx"><b>{p.ar}</b>{p.en && <small>{p.en}</small>}</span>
        </button>
      ))}
    </div>
  );

  if (only === 'pron') return (
    <div className="tk-grid tk-pron">
      {pron.map((w, i) => (
        <div key={w.id || i} className={'tk-pr' + (playing === 'r' + i ? ' on' : '')}>
          <button type="button" className="play" disabled={!w.reference_audio} onClick={() => play('r' + i, w.reference_audio)} aria-label={'استمع: ' + w.text}>🔊</button>
          <b>{w.text}</b>
          {w.phonetic && String(w.phonetic).trim() && <span className="ph">/{w.phonetic}/</span>}
          {w.hint && <small>🗣 {w.hint}</small>}
        </div>
      ))}
    </div>
  );

  if (only === 'grammar' && g) return (
    <div className="tk-gram">
      <div className="rule"><span className="ic">📐</span><div><small>{g.title || 'القاعدة'}</small><p>{g.rule}</p></div></div>
      {(g.correct?.length > 0 || g.wrong?.length > 0) && (
        <div className="ex">
          {g.correct?.length > 0 && <div className="col ok"><h4>✔ صحيح</h4>{g.correct.map(c => <div key={c} className="it">{c}</div>)}</div>}
          {g.wrong?.length > 0 && <div className="col no"><h4>✘ خطأ</h4>{g.wrong.map(c => <div key={c} className="it">{c}</div>)}</div>}
        </div>
      )}
      {g.common_mistake && <div className="warn"><span>⚠️</span><div><b>خطأ شائع</b><p>{g.common_mistake}</p></div></div>}
    </div>
  );
  return null;
}

/* التنقل بين الدروس */
function LessonNav({ P }) {
  const nav = useNavigate();
  const prev = P.previous_lesson, next = P.next_lesson;
  const go = (l) => {
    clickSound();
    if (!l) return;
    if (l.is_locked) return showToast(`«${l.name}» يُفتح بعد إنهاء هذا الدرس`, '🔒');
    nav('/lesson?id=' + l.id);
  };
  return (
    <div className="lp-nav">
      <button className="lp-nav-btn" disabled={!prev} onClick={() => go(prev)}>
        <span className="a">→</span><span><small>الدرس السابق</small><b>{prev?.name || '—'}</b></span>
      </button>
      <button className="lp-nav-btn next" disabled={!next} onClick={() => go(next)}>
        <span><small>الدرس التالي</small><b>{next?.name || 'آخر درس في الوحدة 🏁'}</b></span><span className="a">←</span>
      </button>
    </div>
  );
}


/* زر «التالي» الكبير في نهاية كل خطوة — وفي نهاية آخر خطوة «الجزء التالي» باسم الجزء */
function StepNext({ next }) {
  if (!next) return null;
  return (
    <div className="lp-stepnext">
      <button className={'lp-next-btn' + (next.part ? ' part' : '')} onClick={next.go}>
        <span className="tx"><b>{next.ar}</b><small>{next.en}</small></span><span className="a">←</span>
      </button>
    </div>
  );
}

function LessonBody({ P, onDone, finished }) {
  const [sp] = useSearchParams();
  const quizN = quizQuestions(P).length;
  const practiceN = practiceQuestions(P).length;
  const nav = useNavigate();
  const pass = P.passage;
  const H = P.helpers || {};
  const hasTools = (H.phrases?.length || 0) + (H.vocabulary?.length || 0) + (H.vocab_table?.rows?.length || 0) + (H.pronunciation?.length || 0) > 0 || !!H.grammar || P.learning_outcomes?.length > 0;
  // الخطوات المرقّمة: 1 شاهد · 2 اقرأ واستمع · 3 تدرّب · 4 العب
  const steps = [
    (P.videos?.length > 0 || showPics(P)) && { k: 'watch', ico: '🎬', t: 'شاهد', e: 'Watch', n: P.videos?.length || lessonPics(P).length },
    (pass?.paragraphs?.length > 0 || pass?.audio) && { k: 'read', ico: '📖', t: 'اقرأ واستمع', e: 'Read and listen' },
    (practiceN > 0 || P.self_check?.items?.length > 0) && { k: 'practice', ico: '✍️', t: 'تدرّب', e: 'Practise', n: practiceN },
    // «الاختبار القصير | Quiz»: خطوة مستقلة بعد أسئلة الجزء (أسئلة «سؤال اختبار قصير» في الإدارة)
    quizN > 0 && { k: 'quiz', ico: '📝', t: 'الاختبار القصير', e: 'Quiz', n: quizN },
    P.journey?.length > 0 && { k: 'play', ico: '🧩', t: 'العب', e: 'Play', n: P.journey.length },
  ].filter(Boolean).map((t, i) => ({ ...t, step: i + 1 }));
  const extras = [
    hasTools && { k: 'tools', ico: '🧰', t: 'أدواتي', e: 'My Toolkit' },
    P.stories?.length > 0 && { k: 'stories', ico: '📚', t: 'قصص', e: 'Stories', n: P.stories.length },
  ].filter(Boolean);
  const tabs = [...steps, ...extras];
  const [tab, setTab] = useState(() => (sp.get('quiz') && quizN ? 'quiz' : tabs[0]?.k));
  const barRef = useRef();
  useStuck(barRef);
  const pick = (k, toTop) => {
    clickSound(); setTab(k);
    const y = barRef.current?.getBoundingClientRect().top + window.scrollY - 70;
    if (barRef.current && (toTop || barRef.current.getBoundingClientRect().top < 60)) window.scrollTo({ top: y, behavior: 'smooth' });
  };
  // بطاقات الهيرو (فيديو · سؤال · أنشطة إضافية) تنقل إلى خطوتها
  useEffect(() => {
    const on = (e) => { if (tabs.some(t => t.k === e.detail)) pick(e.detail, true); };
    window.addEventListener('lp-goto', on);
    return () => window.removeEventListener('lp-goto', on);
  });
  // ما بعد الخطوة k: الخطوة التالية، أو بعد آخر خطوة الجزء التالي (الدرس التالي في الوحدة)
  const nextOf = (k) => {
    const at = steps.findIndex(s => s.k === k);
    if (at < 0) return null;
    const ns = steps[at + 1];
    if (ns) return { ar: `التالي: ${ns.t}`, en: `Next: ${ns.e}`, go: () => pick(ns.k, true) };
    return nextPartOf();
  };
  // الجزء التالي (الدرس التالي في الوحدة) — الأنشطة الإضافية اختيارية ولا تحلّ محلّه
  const nextPartOf = () => {
    const nl = P.next_lesson;
    if (nl) return {
      part: true, ar: `الجزء التالي: ${nl.name}`, en: 'Next part',
      go: () => { clickSound(); if (nl.is_locked) return showToast(`«${nl.name}» يُفتح بعد إنهاء هذا الجزء`, '🔒'); nav('/lesson?id=' + nl.id); window.scrollTo({ top: 0 }); },
    };
    return P.unit?.id ? { part: true, ar: 'العودة إلى الوحدة', en: 'Back to the unit', go: () => { clickSound(); nav('/unit?id=' + P.unit.id); } } : null;
  };
  const poster = realImg(P.gallery?.[0]?.url);
  const part = P.part?.total > 0 ? P.part : null;
  // «ماذا أفعل؟ | What do I do?» — سطر واحد لكل جزء (تلميح الزر، بلا تغيير في الشكل)
  const WHAT = {
    watch: ['شَاهِدِ الْفِيدِيُو.', 'Watch the video.'],
    read: ['اِقْرَأِ النَّصَّ وَاسْتَمِعْ إِلَيْهِ.', 'Read the text and listen to it.'],
    practice: ['أَجِبْ عَنِ الْأَسْئِلَةِ ثُمَّ اضْغَطْ «تَحَقَّقْ».', 'Answer the questions, then press "Check".'],
    quiz: ['أَجِبْ عَنْ كُلِّ الْأَسْئِلَةِ ثُمَّ سَلِّمْ.', 'Answer all the questions, then submit.'],
    play: ['اِلْعَبْ وَتَعَلَّمْ.', 'Play and learn.'],
    tools: ['كَلِمَاتُكَ وَأَدَوَاتُكَ هُنَا.', 'Your words and tools are here.'],
  };
  const stepTab = (t) => (
    <button key={t.k} title={WHAT[t.k] ? `ماذا أفعل؟ ${WHAT[t.k][0]} | What do I do? ${WHAT[t.k][1]}` : undefined} className={'lp-tab' + (t.step ? ' step' : ' extra') + (tab === t.k ? ' on' : '')} onClick={() => pick(t.k)}>
      {t.step ? <span className="lp-step-n">{t.step}</span> : <span className="i">{t.ico}</span>}
      <span className="tx"><b>{t.t}</b><small>{t.e}</small></span>
      {t.n > 0 && <span className="c">{t.n}</span>}
    </button>
  );
  return (
    <>
      <div className="lp-core-head" id="lesson-core">
        <span className="ic">📘</span>
        <div><b>خطوات الدرس الأساسية</b><small>{steps.map(s => `${s.step} ${s.t}`).join(' ← ') || 'ابدأ من هنا'}</small></div>
        {part ? <em className="lp-part-ind">الجزء {part.number} من {part.total} <small dir="ltr">Part {part.number} of {part.total}</small></em> : <em>أساسي</em>}
      </div>
      <div className="lp-tabs" ref={barRef}>
        {steps.map(stepTab)}
        {extras.length > 0 && steps.length > 0 && <span className="lp-tabs-sep" aria-hidden="true" />}
        {extras.map(stepTab)}
      </div>
      <div className="lp-layout">
        <div className="lp-content" key={tab}>
          {tab === 'watch' && <WatchPanel videos={P.videos || []} poster={poster} pics={showPics(P) ? lessonPics(P) : []} next={tabs.filter(t => t.k !== 'watch')} onPick={pick} />}
          {tab === 'read' && <ReadPanel P={P} />}
          {tab === 'practice' && <PracticePanel P={P} next={nextOf('practice')} nextPart={quizN ? null : P.next_lesson ? nextPartOf() : null} onDone={onDone} />}
          {tab === 'quiz' && <PracticePanel quiz P={P} unlocked={!!(P.task?.submitted || finished || !practiceN)} />}
          {tab === 'play' && <JourneyRoad P={P} />}
          {tab === 'tools' && <ToolsPanel P={P} />}
          {tab === 'stories' && (
            <div className="lp-panel">
              <div className="stations-grid lp-stories">{P.stories.map(s => <StoryCard key={s.id} s={s} />)}</div>
              <Link to="/library" className="lp-more" style={{ display: 'inline-block', marginTop: 14 }}>مكتبة القصص ←</Link>
            </div>
          )}
          <StepNext next={nextOf(tab)} />
          {!tabs.length && <Empty t="محتوى الدرس قيد الإعداد" e="Lesson content coming soon" />}
        </div>
        <aside className="lp-aside">
          {P.mascot?.text && <div className="lp-mascot"><img src="/img/owl.png" alt="" /><div>{P.mascot.text}</div></div>}
          <Outcomes list={P.learning_outcomes} />
          {P.hint && <button className="lp-hint" onClick={() => showToast(P.hint, '💡')}>💡 هل تحتاج إلى تلميح؟</button>}
        </aside>
      </div>
    </>
  );
}

export default function Lesson() {
  const [qs] = useSearchParams();
  const id = qs.get('id');
  const { data: P, error } = useApi(() => (id ? api.lessonPage(id) : Promise.resolve(null)), [id]);
  usePageTitle(P?.lesson?.name, P?.unit?.title);
  const [finished, setFinished] = useState(false);   // سلّم أسئلة هذا الجزء الآن
  useEffect(() => setFinished(false), [id]);
  if (!id) return <Navigate to="/path" replace />;
  return (
    <div className="page lp-page tr-js">
      <TrTip />
      <FocusBar P={P} />
      <div className="container">
        {P && <Crumbs items={[{ label: 'مساري', to: '/path' }, { label: P.unit?.title, to: P.unit?.id ? '/unit?id=' + P.unit.id : '/path' }]} />}
        {/* صفحة الدرس مقفلة في المسار (403) → نعرض أنشطة الدرس من مكتبة المنصة (لا تُقفل) بدل رسالة القفل */}
        {error && error.status === 403 && (
          <div style={{ marginTop: 26 }}>
            <div className="page-head" style={{ padding: 0 }}>
              <div><h1 style={{ fontSize: 26 }}>أنشطة الدرس</h1><div className="en">Lesson Activities</div></div>
              <Link to="/activities?tab=library" className="btn btn-ghost" style={{ padding: '9px 20px', fontSize: 13.5 }}>كل أنشطة المنصة</Link>
            </div>
            <ActivityLibrary lessonId={id} />
          </div>
        )}
        {error && error.status !== 403 && <Empty t={error.message} e="Could not load lesson" />}
        {P && <div key={P.lesson.id}>
          <LessonHero P={P} finished={finished} />
          <LessonBody P={P} finished={finished} onDone={() => setFinished(true)} />
          <LessonNav P={P} />
        </div>}
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
