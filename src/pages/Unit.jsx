import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { showToast } from '../toast.js';
import { openFile } from '../FileViewer.jsx';
import { StatsBar, SecHead, Crumbs, FooterStrip } from '../components.jsx';
import api from '../api/client.js';
import { useApi, ST as toStatus, activityLink, unitArt, enOnce, lessonArt, usePageTitle } from '../api/useApi.js';
import { clickSound } from '../sounds.js';
import { MAP_THEMES, THEME_KEY } from './Path.jsx';
import { LessonVideo, groupBySkill, SkillTabs, useStuck, DoneIcon, partDoneIds } from './Lesson.jsx';

/* مودال الفيديو التمهيدي — فيديو الوحدة (مولّد بستايل مسار)، يُدار لاحقاً من لوحة المعلم */
const DEMO_VIDEO = '/media/unit-intro.mp4';

/* رابط يوتيوب/فيميو → رابط embed، وغير ذلك null (يُشغَّل بـ <video>) */
export function embedUrl(url) {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be') return 'https://www.youtube.com/embed/' + u.pathname.slice(1) + '?autoplay=1&rel=0';
    if (h.endsWith('youtube.com')) {
      const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop();
      return 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0';
    }
    if (h.endsWith('vimeo.com')) return 'https://player.vimeo.com/video/' + u.pathname.split('/').filter(Boolean).pop() + '?autoplay=1';
  } catch { /* رابط غير صالح */ }
  return null;
}

function VideoModal({ onClose, poster, src, U, title }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return createPortal(
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="الفيديو التمهيدي للوحدة">
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="t">{title || 'الفيديو التمهيدي'} — {U.ar}</div>
            <div className="e">{['Unit Intro Video', U.en].filter(Boolean).join(' · ')}</div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>
        {embedUrl(src)
          ? <iframe src={embedUrl(src)} title={title || 'video'} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ width: '100%', aspectRatio: '16 / 9', maxHeight: '68vh', display: 'block', border: 0, borderRadius: 14, background: '#000' }} />
          : <video src={src || DEMO_VIDEO} poster={poster} controls autoPlay playsInline style={{ width: '100%', aspectRatio: '16 / 9', maxHeight: '68vh', display: 'block', borderRadius: 14, background: '#000' }} />}
        <div className="modal-foot">
          🍿 شاهد ثم ابدأ درسك — <b>ستعرف بالضبط ماذا ستتعلم!</b>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* عنوان الدرس داخل البطاقة — رقم الدرس يظهر في الشارة، فلا نكرّره في النص */
const lessonTitle = (l) => String(l.ar || '').replace(/^\s*الدرس\s+[^—–-]{1,14}[—–-]\s*/, '').trim() || l.ar;

export default function Unit() {
  const [qs] = useSearchParams();
  const unitId = qs.get('id');
  const lessonParam = qs.get('lesson');
  const [uTab, setUTab] = useState(null);
  const [ocSkill, setOcSkill] = useState(null);
  const tabsRef = useRef(null);
  useStuck(tabsRef);
  const [themeKey, setThemeKey] = useState(() => { try { return localStorage.getItem(THEME_KEY) || 'desert'; } catch { return 'desert'; } });
  const nav = useNavigate();
  /* «تابع» / «راجع» يفتحان صفحة الدرس (المحتوى + شريط خطواته) */
  const openLesson = (lessonId) => { clickSound(); nav('/lesson?id=' + lessonId); };
  const { data: u, error } = useApi(() => (unitId ? api.unit(unitId) : Promise.resolve(null)), [unitId]);
  // الدرس المختار (من الرابط) أو الدرس الجاري — نجلب أنشطته لرحلة الدرس
  const selId = lessonParam || u?.continue_lesson?.id;
  usePageTitle(u?.title && `الوحدة: ${u.title}`);
  if (!unitId) return <Navigate to="/path" replace />;
  if (error) return <div className="page"><StatsBar /><div className="container"><SecHead ar={error.message} en="" /></div></div>;
  if (!u) return <div className="page"><StatsBar /></div>;

  const U = {
    ar: u.title, en: enOnce(u.title, u.title_en), img: unitArt(u.title, u.image), mapBg: u.map_background || null, mapSt: Array.isArray(u.map_stations) ? u.map_stations : [], desc: u.description,
    stage: u.grade?.year_code || u.level?.code, grade: u.grade?.name || u.level?.name,
    lessons: (u.lessons || []).map(l => ({ id: l.id, n: l.number, ar: l.name, en: l.description, status: toStatus(l.status), pct: Math.round(l.progress_percentage || 0), img: lessonArt(l.thumbnail, l.id), done: l.activities_completed, of: l.activities_count, why: l.locked_reason_label })),
  };
  // الأهداف: items لكل درس (عربي/إنكليزي) — نسطّحها
  const unitObjectives = (u.objectives || []).flatMap(o => {
    const it = o.items?.items || (o.content ? o.content.split(/\r?\n/).filter(Boolean) : []);
    const en = o.items?.items_en || [];
    return it.map((ar, i) => ({ ar, en: en[i] || '' }));
  });
  const myOutcomes = (u.learning_outcomes || []).map(o => ({ id: o.id, ar: o.can_do || o.title, en: o.can_do_en || o.title_en || '', done: !!o.is_achieved, skill_id: o.skill_id, skill_name: o.skill_name, skill_color: o.skill_color }));
  const unitResources = (u.resources || []).map(r => ({ id: r.id, ar: r.title ?? r.name, en: r.title_en ?? r.type ?? '', d: r.description ?? '', url: r.file_url ?? r.url ?? r.file }));
  const exam = u.summative_exam;   // يظهر فقط لو المعلم كلّف به
  const lessonBars = (u.lessons_progress || []).map(l => ({ id: l.id, ar: l.name, pct: Math.round(l.progress_percentage || 0), status: toStatus(l.status) }));
  const nextUnit = u.next_unit;
  const iv = u.intro_video;
  const vids = [
    ...(iv?.url ? [{ id: iv.id, url: iv.url, title: iv.name || 'الفيديو التمهيدي', duration: iv.duration, thumb: iv.thumbnail, intro: true }] : []),
    ...(u.videos || []).filter(v => v.is_active !== false && v.url && v.id !== iv?.id)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(v => ({ id: v.id, url: v.url, title: v.title, titleEn: v.title_en, desc: v.description, duration: v.duration_formatted, thumb: v.thumbnail })),
  ];
  // صفحة الدرس الجاري — ولو كل الدروس مقفلة/بلا محتوى نعطّل الزر بدل ما نرجّع الطالب
  // الدرس الجاري، وإلا (الوحدة مكتملة) أول درس مفتوح للمراجعة — والقفل فقط لو مفيش ولا درس مفتوح
  const curRow = U.lessons.find(l => String(l.id) === String(selId) && l.status !== 'locked');
  const reviewMode = !curRow && U.lessons.some(l => l.status === 'done');
  const openLessonRow = curRow || (reviewMode ? U.lessons.find(l => l.status !== 'locked') : null);
  const resume = openLessonRow ? '/lesson?id=' + openLessonRow.id : null;
  const ST = { current: 'الدرس الجاري', open: 'متاح', locked: 'يُفتح لاحقاً', done: 'مكتمل' };

  const totalPct = U.lessons.length ? Math.round(U.lessons.reduce((t, l) => t + l.pct, 0) / U.lessons.length) : 0;
  const doneLessons = U.lessons.filter(l => l.status === 'done').length;
  const achieved = myOutcomes.filter(o => o.done).length;
  const ocGroups = groupBySkill(myOutcomes);
  const ocCur = ocGroups.find(g => g.id === ocSkill) || ocGroups[0] || { id: 0, items: [] };
  const R = 34, C = 2 * Math.PI * R;
  const tabs = [
    vids.length > 0 && { k: 'videos', ico: '🎬', t: 'الفيديوهات', e: 'Videos', n: vids.length },
    (unitObjectives.length > 0 || myOutcomes.length > 0) && { k: 'goals', ico: '🎯', t: 'الأهداف والنواتج', e: 'Goals', n: myOutcomes.length || unitObjectives.length },
    lessonBars.length > 0 && { k: 'progress', ico: '📈', t: 'تقدمي', e: 'My Progress' },
    exam && { k: 'exam', ico: '📝', t: 'اختبار الوحدة', e: 'Unit Exam' },
    unitResources.length > 0 && { k: 'res', ico: '🖨️', t: 'المصادر', e: 'Resources', n: unitResources.length },
  ].filter(Boolean);
  const tab = tabs.some(t => t.k === uTab) ? uTab : tabs[0]?.k;
  const theme = MAP_THEMES.find(t => t.key === themeKey) || MAP_THEMES[0];
  const pickTheme = (k) => { clickSound(); setThemeKey(k); try { localStorage.setItem(THEME_KEY, k); } catch { /* private mode */ } };
  const here = U.lessons.findIndex(l => l.status === 'current');
  const W = Math.max(U.lessons.length * 150 + 160, 760);

  return (
    <div className="page lp-page">
      <StatsBar />
      <div className="container">
        <Crumbs items={[{ label: 'مساري', to: '/path' }, { label: u.level?.name || u.grade?.name, to: '/path' }, { label: U.ar }]} />

        <section className="lp-hero">
          <div className="lp-hero-bg" aria-hidden="true"><i /><i /><i /></div>
          <div className="lp-hero-main">
            <div className="lp-hero-badge">📚 الوحدة · {[u.grade?.display_name, u.tier?.label].filter(Boolean).join(' · ')}</div>
            <h1>{U.ar}</h1>
            {U.en && <div className="lp-hero-en">{U.en}</div>}
            {U.desc && <p className="lp-hero-desc">{U.desc}</p>}
            <div className="lp-hero-chips">
              <span>📖 {U.lessons.length} دروس</span>
              <span>✅ أنجزت {doneLessons}</span>
              {vids.length > 0 && <span>🎬 {vids.length} فيديو</span>}
              {myOutcomes.length > 0 && <span>🎯 {achieved}/{myOutcomes.length} نواتج</span>}
            </div>
            {resume ? (
              <Link to={resume} className="lp-cta" onClick={() => clickSound()}>
                {reviewMode ? '↺ راجع الوحدة' : 'تابع'}: {openLessonRow.ar} <span>←</span>
              </Link>
            ) : (
              <button className="lp-cta" style={{ opacity: .7 }} onClick={() => showToast(u.has_content ? 'دروس هذه الوحدة تُفتح بتكليف من معلمك' : 'محتوى هذه الوحدة لم يُضف بعد — سنخبرك فور جاهزيته', '🔒')}>
                🔒 {u.has_content ? 'بتكليف من معلمك' : 'المحتوى قيد الإعداد'}
              </button>
            )}
          </div>
          <div className="lp-hero-side">
            <div className="lp-hero-img"><img src={U.img} alt="" /></div>
            <div className="lp-ring" title="تقدمك في الوحدة">
              <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r={R} className="bg" /><circle cx="40" cy="40" r={R} className="fg" strokeDasharray={C} strokeDashoffset={C - (C * totalPct) / 100} /></svg>
              <div><b>{totalPct}%</b><small>الوحدة</small></div>
            </div>
          </div>
        </section>

        {/* دروس الوحدة — خريطة مغامرة */}
        <div className={'card map-card lp-map-card map-theme-' + theme.key + (U.mapBg ? ' has-bg' : '')} style={U.mapBg ? { '--map-bg': `url("${U.mapBg}")` } : undefined}>
          {!U.mapBg && <div className="map-themes" role="radiogroup" aria-label="شكل الخريطة">
            {MAP_THEMES.map(t => (
              <button key={t.key} type="button" role="radio" aria-checked={t.key === theme.key} className={'map-theme-btn' + (t.key === theme.key ? ' on' : '')} onClick={() => pickTheme(t.key)}>
                <span>{t.ico}</span> {t.ar}
              </button>
            ))}
          </div>}
          {!U.mapBg && theme.deco.map((d, i) => <span key={i} className={'map-deco d' + i} aria-hidden="true">{d}</span>)}
          <div className="sec-title" style={{ justifyContent: 'flex-start' }}><span>دروس الوحدة</span></div>
          <div className="sec-en">Unit Lessons</div>
          <div className="map-note">
            أنجزت {doneLessons} درس من {U.lessons.length}
            <div className="bar thin"><i style={{ width: totalPct + '%' }} /></div>
          </div>
          {/* صورة خريطة الوحدة مع أماكن المحطات التي حددها المسؤول (map_stations: x / y بالنسبة المئوية) */}
          <div className={'lp-map-scroll' + (U.mapBg && U.mapSt.length ? ' map-placed' : '')}>
            {U.mapBg && U.mapSt.length > 0 ? (
            <div className="map-placed-box">
              <img className="map-placed-img" src={U.mapBg} alt="" aria-hidden="true" />
              {U.lessons.map((l, i) => {
                const p = U.mapSt[i] || { x: Math.min(95, 8 + (84 / Math.max(1, U.lessons.length - 1)) * i), y: 88 };
                const body = (
                  <>
                    <span className="mark">{l.status === 'done' ? '✓' : l.status === 'locked' ? '🔒' : l.n}</span>
                    <div className="t">{lessonTitle(l)}</div>
                    <div className="e">{l.status === 'locked' ? (l.why || 'يُفتح لاحقاً') : `${l.pct}٪ · ${ST[l.status]}`}</div>
                  </>
                );
                const st = { left: p.x + '%', top: p.y + '%' };
                return l.status === 'locked'
                  ? <div key={l.id} className="map-pt locked" style={st} title={l.why || 'لم يفتح معلمك هذا الدرس بعد'}>{body}</div>
                  : <button key={l.id} type="button" className={'map-pt ' + l.status} style={st} onClick={() => openLesson(l.id)}>{body}</button>;
              })}
            </div>
            ) : (
            <div className="map-track" style={{ minWidth: W }}>
              <svg className="map-svg" viewBox="0 0 1200 150" preserveAspectRatio="none" aria-hidden="true">
                <path className="map-wave-base" d="M1155 45 C 1080 45, 1010 95, 935 95 S 790 45, 715 45 S 570 95, 495 95 S 350 45, 275 45 S 130 95, 55 95" />
              </svg>
              {U.lessons.map((l, i) => {
                const body = (
                  <>
                    <div className="pin"><img loading="lazy" decoding="async" src={l.img} alt="" /></div>
                    <span className="mark">{l.status === 'done' ? '✓' : l.status === 'locked' ? '🔒' : l.n}</span>
                    {(l.status === 'done' || partDoneIds().includes(String(l.id))) && <span className="part-done" title="مكتمل | Completed"><DoneIcon /> مكتمل <small>Completed</small></span>}
                    {i === here && theme.key !== 'classic' && <span className="map-walker" aria-hidden="true">🧒</span>}
                    <div className="t">{lessonTitle(l)}</div>
                    <div className="e">{l.status === 'locked' ? (l.why || 'يُفتح لاحقاً') : `${l.pct}٪ · ${ST[l.status]}`}</div>
                  </>
                );
                const st = { marginTop: i % 2 ? 46 : 0 };
                return l.status === 'locked'
                  ? <div key={l.id} className={'station locked'} style={st} title={l.why || 'لم يفتح معلمك هذا الدرس بعد'}>{body}</div>
                  : <button key={l.id} type="button" className="station-link lp-station-btn" onClick={() => openLesson(l.id)}><div className={'station ' + l.status} style={st}>{body}</div></button>;
              })}
              {theme.key !== 'classic' && U.lessons.length > 0 && <div className="station map-goal" aria-label="نهاية الوحدة"><div className="pin">{theme.goal}</div><div className="t">نهاية الوحدة</div></div>}
            </div>
            )}
          </div>
        </div>

        {tabs.length > 0 && <>
          <div className="lp-tabs" ref={tabsRef}>
            {tabs.map(t => (
              <button key={t.k} className={'lp-tab' + (tab === t.k ? ' on' : '')} onClick={() => { clickSound(); setUTab(t.k); }}>
                <span className="i">{t.ico}</span>
                <span className="tx"><b>{t.t}</b><small>{t.e}</small></span>
                {t.n > 0 && <span className="c">{t.n}</span>}
              </button>
            ))}
          </div>
          <div className="lp-content" key={tab} style={{ marginTop: 20 }}>
            {tab === 'videos' && (
              <div className="lp-panel lp-watch">
                <div className={'lp-watch-main lp-vgrid' + (vids.length === 1 ? ' one' : '')}>
                  {vids.map((v, vi) => <LessonVideo key={v.id ?? vi} v={{ url: v.url, name: /^[\w.\-]+$/.test(String(v.title || '').trim()) ? (v.intro ? 'شاهد قبل أن تبدأ' : null) : (v.intro ? `شاهد قبل أن تبدأ: ${v.title}` : v.title), description: v.desc, duration: v.duration }} poster={v.thumb || U.img} />)}
                </div>
                <aside className="lp-watch-side">
                  <div className="hd"><span>🧭</span><div><b>بعد المشاهدة</b><small>ابدأ رحلة الوحدة</small></div></div>
                  <ol>
                    {resume && <li><button onClick={() => openLesson(openLessonRow.id)}><span className="n">1</span><span className="ic">🚀</span><span className="tx"><b>{reviewMode ? 'راجع الدروس' : 'ابدأ الدرس'}</b><small>{openLessonRow.ar || openLessonRow.name || ''}</small></span><span className="go">←</span></button></li>}
                    {tabs.filter(t => t.k !== 'videos').map((t, i) => (
                      <li key={t.k}><button onClick={() => { clickSound(); setUTab(t.k); }}>
                        <span className="n">{i + (resume ? 2 : 1)}</span><span className="ic">{t.ico}</span>
                        <span className="tx"><b>{t.t}</b><small>{t.e}</small></span>
                        {t.n ? <em>{t.n}</em> : null}<span className="go">←</span>
                      </button></li>
                    ))}
                  </ol>
                </aside>
              </div>
            )}
            {tab === 'goals' && (
              <div className="lp-goals">
                {unitObjectives.length > 0 && (
                  <div className="lp-panel">
                    <div className="lp-bag-head"><span className="lp-bag">🧭</span><div><b>الأهداف المحورية</b><small>ما ستحققه في هذه الوحدة</small></div></div>
                    <div className="lp-obj-cards">{unitObjectives.map((o, i) => (
                      <div key={i} className="lp-obj"><span className="no">{i + 1}</span><div><p>{o.ar}</p>{o.en && <small>{o.en}</small>}</div></div>
                    ))}</div>
                  </div>
                )}
                {myOutcomes.length > 0 && (
                  <div className="lp-panel">
                    <div className="lp-bag-head"><span className="lp-bag">🏅</span><div><b>نواتج تعلمي</b><small>حققت {achieved} من {myOutcomes.length} — «أنا أستطيع أن…»</small></div></div>
                    <SkillTabs groups={ocGroups} cur={ocCur.id} setCur={setOcSkill} doneOf={o => o.done} />
                    <div className="lp-oc-sum" style={{ '--sk': ocCur.color || '#6366f1' }}>
                      <b>{ocCur.name}</b>
                      <div className="tr"><i style={{ width: (ocCur.items.length ? Math.round(ocCur.items.filter(o => o.done).length / ocCur.items.length * 100) : 0) + '%' }} /></div>
                      <small>حققت {ocCur.items.filter(o => o.done).length} من {ocCur.items.length}</small>
                    </div>
                    <div className="lp-oc-cards" style={{ '--sk': ocCur.color || '#6366f1' }}>
                      {ocCur.items.map((o, i) => (
                        <div key={o.id} className={'lp-occ' + (o.done ? ' done' : '')} title={o.en || ''}>
                          <span className="no">{o.done ? '✓' : i + 1}</span>
                          <p>{o.ar}{o.en && <small className="oc-en" data-tr-en dir="ltr" style={{ display: 'block' }}>{o.en}</small>}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {tab === 'progress' && (
              <div className="lp-panel">
                <div className="lp-prog">
                  {lessonBars.map(l => (
                    <div key={l.id} className={'lp-prog-row ' + l.status}>
                      <span className="nm">{l.ar}</span>
                      <div className="tr"><i style={{ width: Math.max(l.pct, l.pct ? 3 : 0) + '%' }} /></div>
                      <b>{l.pct}٪</b>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {tab === 'exam' && (
              <div className="lp-panel lp-exam">
                <span className="lp-exam-ico">📜</span>
                <div className="b">
                  <b>{exam.title || 'التقييم الختامي'}</b>
                  <small>{exam.title_en || 'Summative Assessment'}</small>
                  {exam.sections?.length > 0 && <div className="lp-hero-chips">{exam.sections.map(s => <span key={s.id} style={{ background: 'var(--lav-soft)' }}>{s.title} · {s.questions_count}{s.duration_minutes ? ` · ${s.duration_minutes} دقيقة | ${s.duration_minutes} min` : ''}</span>)}</div>}
                  <p>{[
                    exam.state === 'ended' ? 'انتهى الاختبار — يمكنك مراجعة نتيجتك' : 'بتكليف من معلمك',
                    exam.questions_count && exam.questions_count + ' سؤالاً',
                    /* المدة: مدة الأقسام التي حددها المشرف، وإلا المدة التقريبية — لا شيء إن لم تُحدَّد */
                    exam.duration_minutes ? `${exam.duration_minutes} دقيقة | ${exam.duration_minutes} min`
                      : exam.estimated_minutes?.from && exam.estimated_minutes?.to ? `${exam.estimated_minutes.from}–${exam.estimated_minutes.to} دقيقة`
                      : (exam.estimated_minutes?.from || exam.estimated_minutes?.to) ? `${exam.estimated_minutes.from || exam.estimated_minutes.to} دقيقة` : null,
                    exam.due_at && 'آخر موعد: ' + new Date(exam.due_at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }),
                  ].filter(Boolean).join(' · ')}</p>
                </div>
                <Link to={'/quiz?unit=' + unitId} className="lp-qbtn primary">تعليمات الاختبار ←</Link>
              </div>
            )}
            {tab === 'res' && (
              <div className="lp-panel lp-res">
                {unitResources.map(r => (
                  <div className="lp-res-row" key={r.id}>
                    <span className="i">📄</span>
                    <div className="b"><b>{r.ar}</b>{r.en && <small>{r.en}</small>}{r.d && <p>{r.d}</p>}</div>
                    <button className="lp-qbtn" onClick={() => { clickSound(); r.url ? openFile({ url: r.url, name: r.ar }) : window.print(); }}>{r.url ? '👁 فتح / طباعة' : '🖨 طباعة'}</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>}
      </div>
      <FooterStrip
        ar={!nextUnit ? 'أحسنت! هذه آخر وحدة في مستواك'
          : !nextUnit.is_locked ? `الوحدة التالية «${nextUnit.title}» مفتوحة — هيا بنا!`
          : nextUnit.lessons_left_to_unlock > 0 ? `باقي ${nextUnit.lessons_left_to_unlock} دروس لتفتح «${nextUnit.title}» – أنت قريب`
          : `«${nextUnit.title}» تُفتح بتكليف من معلمك`}
        en={nextUnit?.is_locked ? 'Keep going to unlock the next unit!' : "Great work — keep going!"}
      />
    </div>
  );
}
