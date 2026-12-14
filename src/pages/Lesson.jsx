import { useEffect, useRef, useState } from 'react';
import { Picture } from '../media.jsx';
import { Logo, Empty, Crumbs } from '../components.jsx';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client.js';
import { useApi, useHome, activityLink, ST, photoOnly, usePageTitle } from '../api/useApi.js';
import { playClip, dingSound, buzzSound, clickSound } from '../sounds.js';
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
    H.vocabulary?.length > 0 && { k: 'vocab', ico: '🃏', t: 'المفردات', n: H.vocabulary.length },
    H.phrases?.length > 0 && { k: 'phrases', ico: '💬', t: 'العبارات', n: H.phrases.length },
    H.pronunciation?.length > 0 && { k: 'pron', ico: '🎤', t: 'النطق', n: H.pronunciation.length },
    H.grammar && { k: 'grammar', ico: '📐', t: 'القاعدة' },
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
      <div className="lp-tool-one" key={k}><Tools P={{ ...P, mascot: null }} only={k} /></div>
    </div>
  );
}

/* الهيرو: اسم الدرس + التقدم + زر المتابعة */
function LessonHero({ P }) {
  const nav = useNavigate();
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
        {P.lesson.description && <p className="lp-hero-desc">{P.lesson.description}</p>}
        <div className="lp-hero-chips">
          {P.videos?.length > 0 && <span>🎬 {P.videos.length} فيديو</span>}
          {P.task?.questions?.length > 0 && <span>✍️ {P.task.questions.length} سؤال</span>}
          {steps.length > 0 && <span>🧩 {steps.length} أنشطة إضافية</span>}
          {P.stories?.length > 0 && <span>📚 {P.stories.length} قصة</span>}
        </div>
        <div className="lp-hero-ctas">
          <button className="lp-cta" onClick={() => { clickSound(); document.getElementById('lesson-core')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
            {P.task?.submitted ? 'راجع الدرس' : 'ابدأ الدرس'} <span>←</span>
          </button>
          {nextAct && (
            <button className="lp-cta ghost" onClick={() => { clickSound(); nav(activityLink(P.lesson.id, nextAct.activity_id)); }}>
              🧩 نشاط إضافي: {nextAct.title || nextAct.type_label}
            </button>
          )}
        </div>
      </div>
      <div className="lp-hero-side">
        {img ? <div className="lp-hero-img"><img src={img} alt="" /></div> : <div className="lp-hero-img ph">📘</div>}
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

/* خطوة علاجية مرتبطة بالسؤال (نص فقط بالعربية والإنكليزية — الرمز للمعلم) */
function PracticeThis({ iv, bare }) {
  if (!iv?.text && !iv?.text_en && !iv?.activities?.length) return null;
  return (
    <div className={'lp-practice' + (bare ? ' bare' : '')}>
      {!bare && <b>🎯 خطوتي التالية <small>My next step</small></b>}
      {iv.text && <p>{iv.text}</p>}
      {iv.text_en && <p dir="ltr" className="en">{iv.text_en}</p>}
      {iv.activities?.length > 0 && (
        <div className="lp-support">
          <span>أسئلة الدعم <small>Support questions</small></span>
          {iv.activities.map(a => (
            <Link key={a.id} className="btn small" to={activityLink(a.lesson_id || '', a.id) + '&library=1'}>▶ {a.title || 'نشاط دعم'}</Link>
          ))}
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

/* نواتج التعلم — مقسّمة حسب المهارة */
function Outcomes({ list }) {
  const groups = groupBySkill(list);
  const [cur, setCur] = useState(null);
  const [all, setAll] = useState(false);
  if (!groups.length) return null;
  const g = groups.find(x => x.id === cur) || groups[0];
  const shown = all ? g.items : g.items.slice(0, 4);
  return (
    <div className="lp-outcomes">
      <div className="lp-outcomes-head"><img src="/img/target2.png" alt="" /><div><b>ماذا ستتعلم؟</b><small>Learning Outcomes</small></div></div>
      <SkillTabs groups={groups} cur={g.id} setCur={(id) => { setCur(id); setAll(false); }} />
      <ul>{shown.map(o => <li key={o.id}>{o.title}</li>)}</ul>
      {g.items.length > 4 && <button className="lp-more" onClick={() => setAll(!all)}>{all ? 'عرض أقل ▲' : `عرض الكل (${g.items.length}) ▼`}</button>}
    </div>
  );
}

/* فيديوهات الدرس مقسّمة: القراءة / النحو / أخرى */
const VIDEO_GROUPS = [
  { k: 'reading', ico: '📖', t: 'فيديو القراءة', e: 'Reading' },
  { k: 'grammar', ico: '📐', t: 'فيديو النحو', e: 'Grammar' },
  { k: null, ico: '🎬', t: 'فيديوهات الدرس', e: 'Lesson videos' },
];
function WatchPanel({ videos, poster, next = [], onPick }) {
  const groups = VIDEO_GROUPS.map(g => ({ ...g, list: videos.filter(v => (v.category || null) === g.k) })).filter(g => g.list.length);
  const titled = groups.length > 1 || groups[0]?.k;
  return (
    <div className="lp-panel lp-watch">
      <div className="lp-watch-main">
        {groups.map(g => (
          <section key={g.k || 'other'} className="lp-vsec">
            {titled && <div className="lp-vsec-head"><span>{g.ico}</span><b>{g.t}</b><small>{g.e}</small></div>}
            {g.list.map(v => <LessonVideo key={v.id} v={v} poster={poster} />)}
          </section>
        ))}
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

/* تبويب «اقرأ»: الحوار + الصوت */
function ReadPanel({ P }) {
  const [speed, setSpeed] = useState('1.0x');
  const pass = P.passage;
  if (!pass?.paragraphs?.length && !pass?.audio && !pass?.instruction) return <Empty t="لا يوجد نص قرائي لهذا الدرس" e="No reading for this lesson" />;
  return (
    <div className="lp-panel">
      {pass?.instruction && <p className="lp-note">💡 {pass.instruction} مرّر الماوس فوق أي جملة لترى ترجمتها.</p>}
      {(pass?.audio || pass?.paragraphs?.length > 0) && (
        <div className="lp-audio">
          <button className="lp-audio-play" onClick={() => pass.audio ? playClip(pass.audio, parseFloat(speed)) : playClip(pass.paragraphs[0].audio, parseFloat(speed))}>▶</button>
          <div className="lp-audio-txt"><b>استمع للحوار كاملاً</b><small>Listen to the whole dialogue</small></div>
          <div className="speed-pills">
            {['0.75x', '1.0x', '1.25x'].map(s => <button key={s} className={'speed-pill' + (speed === s ? ' active' : '')} onClick={() => setSpeed(s)}>{s}</button>)}
          </div>
        </div>
      )}
      {pass?.paragraphs?.length > 0 && (
        <div className="lp-chat">
          {pass.paragraphs.map((p, i) => (
            <div className={'lp-msg' + (i % 2 ? ' alt' : '')} key={p.index}>
              <span className="av">{p.icon}</span>
              <div className="body">
                <div className="who">{p.speaker}{p.audio && <button className="sound-btn" onClick={() => playClip(p.audio, parseFloat(speed))} aria-label={'استمع: ' + p.speaker}>🔊</button>}</div>
                <div className="bubble"><span className="tr-hover" data-tr={p.text_en}>{p.text}</span></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* تبويب «تدرّب»: سؤال واحد في المرة (كل الأنواع) + خريطة الأسئلة + تحقق من نفسك */
function PracticePanel({ P }) {
  const { reload: reloadHome } = useHome();
  const task = P.task;
  const qs = task?.questions || [];
  const skillNames = new Map((P.skills || []).map(s => [s.skill_id, s.name]));
  const draft = task?.draft || {};
  const [ans, setAns] = useState(() => Object.fromEntries(Object.entries(draft).map(([k, d]) => [k, d?.answer])));
  const [checks, setChecks] = useState(() => Object.fromEntries(Object.entries(draft).filter(([, d]) => d && d.is_correct !== undefined).map(([k, d]) => [k, d.is_correct])));
  const [checking, setChecking] = useState(false);
  const [i, setI] = useState(0);
  const [map, setMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(task?.result || null);
  const [checked, setChecked] = useState(() => (P.self_check?.items || []).filter(x => x.checked).map(x => x.index));
  const saveTimer = useRef();
  const topRef = useRef();
  const verdict = (id) => (res ? res.answers?.find(a => a.question_id === id)?.is_correct : checks[id]);
  // تحقق فوري من سؤال واحد (يُحفظ كمسودة على الخادم — لا يضيع عند الخروج)
  const check = (q) => {
    if (checking || !isAnswered(q, ans[q.id])) return;
    setChecking(true);
    api.checkLessonAnswer(P.lesson.id, q.id, ans[q.id]).then(r => {
      setChecks(c => ({ ...c, [q.id]: r.is_correct }));
      if (r.is_correct === true) dingSound(); else if (r.is_correct === false) buzzSound();
    }, ex => showToast(ex.message, '⚠️')).finally(() => setChecking(false));
  };
  // حفظ تلقائي للإجابة (بلا تصحيح) — حتى لا تضيع عند الخروج من الدرس
  const autoT = useRef({});
  const answer = (q, val) => {
    setAns(a => ({ ...a, [q.id]: val }));
    clearTimeout(autoT.current[q.id]);
    autoT.current[q.id] = setTimeout(() => api.checkLessonAnswer(P.lesson.id, q.id, val ?? null, true).catch(() => {}), 700);
  };
  const tryAgain = (q) => { clickSound(); setChecks(c => { const n = { ...c }; delete n[q.id]; return n; }); setAns(a => { const n = { ...a }; delete n[q.id]; return n; }); };
  const answeredCount = qs.filter(q => isAnswered(q, ans[q.id])).length;

  const go = (n) => {
    clickSound();
    setI(Math.max(0, Math.min(qs.length - 1, n)));
    const top = topRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 80) window.scrollBy({ top: top - 90, behavior: 'smooth' });
  };
  const submit = () => {
    if (busy) return;
    const left = qs.length - answeredCount;
    if (left > 0 && !window.__lpConfirmed) {
      window.__lpConfirmed = true;
      return showToast(`باقي ${left} سؤال بدون إجابة — اضغط «سلّم» مرة ثانية للتسليم`, '📝');
    }
    window.__lpConfirmed = false;
    setBusy(true);
    api.submitLessonTask(P.lesson.id, qs.map(x => ({ question_id: x.id, answer: ans[x.id] ?? null }))).then(r => {
      setRes(r); setI(0);
      r.percentage >= 60 ? dingSound() : buzzSound();
      if (r.reward?.level_up) showToast(`مبروك! وصلت إلى المستوى ${r.reward.level}`, '🎉');
      else if (r.reward?.points_earned) showToast(`+${r.reward.points_earned} نقطة! أُضيفت لرصيدك`, '⭐');
      else showToast(`أجبت ${r.correct_count} من ${r.questions_count} إجابات صحيحة`, '✅');
      reloadHome();
    }, ex => showToast(ex.message, '⚠️')).finally(() => setBusy(false));
  };
  const retry = () => { clickSound(); setRes(null); setAns({}); setChecks({}); setI(0); };
  const toggleCheck = (idx) => {
    clickSound();
    const next = checked.includes(idx) ? checked.filter(x => x !== idx) : [...checked, idx];
    setChecked(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => api.saveSelfCheck(P.lesson.id, next).catch(ex => showToast(ex.message, '⚠️')), 500);
  };
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  if (!qs.length && !P.self_check?.items?.length) return <Empty t="لا توجد أسئلة تدريب لهذا الدرس" e="No practice for this lesson" />;
  const q = qs[i];
  const skill = q ? (skillNames.get(q.skill_id ?? null) ?? null) : null;
  const pct = qs.length ? Math.round(((res ? qs.length : answeredCount) / qs.length) * 100) : 0;
  const v = q ? verdict(q.id) : undefined;
  const last = i === qs.length - 1;

  return (
    <div className="lp-panel" ref={topRef}>
      {qs.length > 0 && (
        <>
          <div className="lp-quiz-top">
            <div className="lp-quiz-title"><b>{task.title}</b>{task.instruction && <small>{task.instruction}</small>}</div>
            <button className="lp-map-btn" onClick={() => { clickSound(); setMap(!map); }}>🗺️ خريطة الأسئلة {map ? '▲' : '▼'}</button>
          </div>
          <div className="lp-quiz-bar"><i style={{ width: pct + '%' }} /></div>
          <div className="lp-quiz-meta">
            <span>{res ? 'مراجعة الإجابات' : `أجبت ${answeredCount} من ${qs.length}`}</span>
            <span>سؤال <b>{i + 1}</b> من {qs.length}</span>
          </div>

          {res && (res.percentage ?? 0) < 75 && (() => {
            const steps = [...new Map(qs.filter(x => verdict(x.id) === false && x.intervention?.text).map(x => [x.intervention.text, x.intervention])).values()];
            return steps.length > 0 && (
              <div className="lp-practice-list">
                <b>🎯 خطوتي التالية <small>My next step</small></b>
                {steps.map((iv, k) => <PracticeThis key={k} iv={iv} bare />)}
              </div>
            );
          })()}
          {res && (
            <div className={'lp-score' + ((res.percentage ?? 0) >= 60 ? ' good' : '')}>
              <span>{(res.percentage ?? 0) >= 60 ? '🎉 أحسنت!' : '💪 استمر في التدريب!'} نتيجتك {res.correct_count ?? res.answers?.filter(a => a.is_correct).length} من {res.questions_count ?? qs.length}</span>
              <button className="lp-retry" onClick={retry}>↻ حاول مرة أخرى</button>
            </div>
          )}

          {map && (
            <div className="lp-map">
              {qs.map((x, k) => {
                const vv = verdict(x.id);
                const cls = vv === true ? ' ok' : vv === false ? ' no' : isAnswered(x, ans[x.id]) ? ' done' : '';
                return <button key={x.id} className={'lp-dotq' + cls + (k === i ? ' on' : '')} onClick={() => go(k)}>{k + 1}</button>;
              })}
            </div>
          )}

          {q && (
            <div className={'lp-qcard' + (v === true ? ' correct' : v === false ? ' wrong' : '')} key={q.id}>
              <div className="lp-qcard-head">
                <span className="lp-qlabel">سؤال</span>
                <span className="n">{i + 1}</span>
                {skill && <span className="lp-skill">{skill}</span>}
                {v !== undefined && <span className={'lp-verdict' + (v ? ' ok' : '')}>{v ? '✓ إجابة صحيحة' : '✗ إجابة غير صحيحة'}</span>}
              </div>
              <div className="lp-qbody"><QuestionBody q={q} value={ans[q.id]} onChange={(val) => !res && v === undefined && answer(q, val)} readOnly={!!res || v !== undefined} /></div>
              {res && v === false && <PracticeThis iv={q.intervention} />}
              {!res && (
                <div className={'lp-check' + (v === true ? ' ok' : v === false ? ' no' : v === null ? ' wait' : '')}>
                  {v === undefined && <button className="lp-check-btn" disabled={checking || !isAnswered(q, ans[q.id])} onClick={() => check(q)}>{checking ? '…' : 'تحقّق من إجابتي ✓'}</button>}
                  {v === true && <><b>🎉 إجابة صحيحة! أحسنت</b>{!last && <button className="lp-check-btn" onClick={() => go(i + 1)}>السؤال التالي ←</button>}</>}
                  {v === false && <><b>✗ إجابة غير صحيحة — حاول مرة أخرى</b><button className="lp-check-btn ghost" onClick={() => tryAgain(q)}>↻ أعد المحاولة</button></>}
                  {v === false && <PracticeThis iv={q.intervention} />}
                  {v === null && <b>📝 حُفظت إجابتك — يقيّمها معلمك</b>}
                </div>
              )}
            </div>
          )}

          <div className="lp-quiz-nav">
            <button className="lp-qbtn" disabled={i === 0} onClick={() => go(i - 1)}>→ السابق</button>
            <div className="lp-mini">
              {qs.slice(Math.max(0, i - 3), Math.max(0, i - 3) + 7).map((x, k) => {
                const idx = Math.max(0, i - 3) + k;
                return <i key={x.id} className={(idx === i ? 'on ' : '') + (isAnswered(x, ans[x.id]) || verdict(x.id) !== undefined ? 'done' : '')} />;
              })}
            </div>
            {!last && <button className="lp-qbtn primary" onClick={() => go(i + 1)}>التالي ←</button>}
            {last && !res && <button className="lp-qbtn submit" disabled={busy} onClick={submit}>{busy ? '…' : 'سلّم إجاباتك ✓'}</button>}
            {last && res && <button className="lp-qbtn primary" onClick={() => go(0)}>من البداية ↺</button>}
          </div>
        </>
      )}

      {P.self_check?.items?.length > 0 && (
        <div className="lp-selfcheck">
          <b>{P.self_check.title}</b>{!/[A-Za-z]/.test(P.self_check.title || "") && <small>Check yourself</small>}
          <div className="lp-checks">
            {P.self_check.items.map(c => (
              <label key={c.index} className={checked.includes(c.index) ? 'on' : ''}>
                <input type="checkbox" checked={checked.includes(c.index)} onChange={() => toggleCheck(c.index)} />
                <span className="box">✓</span>{c.text}
              </label>
            ))}
          </div>
        </div>
      )}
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

  if (only === 'vocab') return (
    <div className="tk-grid tk-vocab">
      {vocab.map(v => {
        const photo = photoOnly(v.front_image);
        return (
          <button type="button" key={v.id} className={'tk-word' + (playing === 'v' + v.id ? ' on' : '')} disabled={!v.front_audio} onClick={() => play('v' + v.id, v.front_audio)}>
            <span className="pic">{photo ? <Picture src={photo} alt="" zoom={false} /> : <span className="ph">🃏</span>}</span>
            <b>{v.front_text}</b>
            {v.front_text_en && <small>{v.front_text_en}</small>}
            {v.front_audio && <span className="snd">🔊</span>}
          </button>
        );
      })}
    </div>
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


function LessonBody({ P }) {
  const pass = P.passage;
  const H = P.helpers || {};
  const hasTools = (H.phrases?.length || 0) + (H.vocabulary?.length || 0) + (H.pronunciation?.length || 0) > 0 || !!H.grammar;
  const tabs = [
    P.videos?.length > 0 && { k: 'watch', ico: '🎬', t: 'شاهد', e: 'Watch', n: P.videos.length },
    (pass?.paragraphs?.length > 0 || pass?.audio) && { k: 'read', ico: '📖', t: 'اقرأ واستمع', e: 'Read & Listen' },
    (P.task?.questions?.length > 0 || P.self_check?.items?.length > 0) && { k: 'practice', ico: '✍️', t: 'تدرّب', e: 'Practice', n: P.task?.questions?.length },
    hasTools && { k: 'tools', ico: '🧰', t: 'أدواتي', e: 'My Toolkit' },
    P.stories?.length > 0 && { k: 'stories', ico: '📚', t: 'قصص', e: 'Stories', n: P.stories.length },
  ].filter(Boolean);
  const [tab, setTab] = useState(tabs[0]?.k);
  const barRef = useRef();
  useStuck(barRef);
  const pick = (k) => {
    clickSound(); setTab(k);
    const y = barRef.current?.getBoundingClientRect().top + window.scrollY - 70;
    if (barRef.current && barRef.current.getBoundingClientRect().top < 60) window.scrollTo({ top: y, behavior: 'smooth' });
  };
  const poster = realImg(P.gallery?.[0]?.url);
  return (
    <>
      <div className="lp-core-head" id="lesson-core">
        <span className="ic">📘</span>
        <div><b>خطوات الدرس الأساسية</b><small>ابدأ من هنا: شاهد ← اقرأ واستمع ← تدرّب على أسئلة الدرس</small></div>
        <em>أساسي</em>
      </div>
      <div className="lp-tabs" ref={barRef}>
        {tabs.map(t => (
          <button key={t.k} className={'lp-tab' + (tab === t.k ? ' on' : '')} onClick={() => pick(t.k)}>
            <span className="i">{t.ico}</span>
            <span className="tx"><b>{t.t}</b><small>{t.e}</small></span>
            {t.n > 0 && <span className="c">{t.n}</span>}
          </button>
        ))}
      </div>
      <div className="lp-layout">
        <div className="lp-content" key={tab}>
          {tab === 'watch' && <WatchPanel videos={P.videos} poster={poster} next={tabs.filter(t => t.k !== 'watch')} onPick={pick} />}
          {tab === 'read' && <ReadPanel P={P} />}
          {tab === 'practice' && <PracticePanel P={P} />}
          {tab === 'tools' && <ToolsPanel P={P} />}
          {tab === 'stories' && (
            <div className="lp-panel">
              <div className="stations-grid lp-stories">{P.stories.map(s => <StoryCard key={s.id} s={s} />)}</div>
              <Link to="/library" className="lp-more" style={{ display: 'inline-block', marginTop: 14 }}>مكتبة القصص ←</Link>
            </div>
          )}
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
  if (!id) return <Navigate to="/path" replace />;
  return (
    <div className="page lp-page">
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
          <LessonHero P={P} />
          <LessonBody P={P} />
          <JourneyRoad P={P} />
          <LessonNav P={P} />
        </div>}
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
