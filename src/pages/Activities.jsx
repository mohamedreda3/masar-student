import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ActivityLibrary from './ActivityLibrary.jsx';
import { StatsBar, Ring, SecHead, FooterStrip, Empty } from '../components.jsx';
import api from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { clickSound } from '../sounds.js';

/* أنشطتي / اختباراتي وواجباتي — تكليفات المعلم فقط
   المصدر: GET /assignments → { statuses[], items[] }
   التبويبات من statuses (مطلوب / قيد الحل / بانتظار التصحيح / تم التصحيح / فات موعده) */

/* شكل كل نوع تكليف (بدل مهارة التصميم) */
const KIND = {
  activity: { ar: 'نشاط', en: 'Activity', color: '#0891b2', ico: '/img/clipboard.png' },
  homework: { ar: 'مهمة منزلية', en: 'Homework task', color: '#db2777', ico: '/img/pencil.png' },
  paper: { ar: 'مهمة ورقية', en: 'Paper task', color: '#b45309', ico: '/img/scroll.png' },
  exam: { ar: 'اختبار', en: 'Exam', color: '#7c3aed', ico: '/img/target.png' },
  lesson_quiz: { ar: 'الاختبار القصير', en: 'Quiz', color: '#7c3aed', ico: '/img/target.png' },
  unit_exam: { ar: 'اختبار الوحدة', en: 'Unit Exam', color: '#ea580c', ico: '/img/scroll.png' },
};

const MODES = {
  activities: {
    tabs: [{ key: 'library', ar: 'كل أنشطة الدروس', en: 'All lesson activities' }, { key: 'teacher', ar: 'أنشطة المعلم', en: "Teacher's" }],
    load: () => api.assignments({ kind: 'work', type: 'activity' }),
    match: (t) => t.type === 'activity',
    title: 'أنشطتي', en: 'My Activities', tag: 'كل أنشطة دروسك، والأنشطة التي يكلّفك بها معلمك.', tagEn: 'All your lesson activities, and the ones your teacher assigns you.',
    sec: 'أنشطة المعلم', secEn: "Teacher's Activities",
    empty: 'لا توجد أنشطة من معلمك الآن', emptyEn: 'No activities from your teacher',
    other: { to: '/assignments', label: 'تقييماتي وأنشطتي', en: 'My Assessments & Tasks' },
    footer: ['كل نشاط تنجزه خطوة أقرب نحو إتقان العربية – واصل التقدّم', 'Every activity you complete brings you closer to mastering Arabic!'],
  },
  assignments: {
    tabs: [{ key: 'work', ar: 'أنشطتي', en: 'My Tasks' }, { key: 'exams', ar: 'تقييماتي', en: 'My Assessments' }],
    match: (t) => t.type !== 'activity',   // واجبات + اختبارات (exam / unit_exam / is_exam)
    title: 'تقييماتي وأنشطتي', en: 'My Assessments & Tasks', tag: 'المهام والاختبارات التي كلّفك بها معلمك.', tagEn: 'Tasks and exams your teacher assigned you.',
    sec: 'مهام واختبارات المعلم', secEn: 'Tasks & Exams',
    empty: 'لا توجد مهام أو اختبارات الآن', emptyEn: 'No tasks or exams right now',
    other: { to: '/activities', label: 'أنشطتي', en: 'My Activities' },
    footer: ['التزامك بمهامك واختباراتك يصنع تقدّمك – أنت تستطيع', 'Keeping up with tasks and exams builds your progress!'],
  },
};

const fmtDue = (d) => (d ? new Date(d).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
/* شارة الحالة (كلاسات st-chip الموجودة) + نسبة الشريط */
const ST_LOOK = { pending: ['قادمة', 0], in_progress: ['جارية', 50], submitted: ['جارية', 90], graded: ['مكتملة', 100], missed: ['مقفلة', 0] };

function toRow(t) {
  const [chip, pct] = ST_LOOK[t.status] || ['قادمة', 0];
  const left = t.due_at ? Math.ceil((new Date(t.due_at) - Date.now()) / 86400000) : null;
  return {
    key: t.type + '-' + t.id, id: t.id, link: t.link || null, kind: KIND[t.type] || (t.is_exam ? KIND.exam : KIND.activity), type: t.type,
    ar: t.title, typeAr: t.type_label || '', teacher: t.teacher?.name ? 'أ. ' + t.teacher.name : '',
    d: t.description || '',
    // شرائح المعلومات: أيقونة + عربي | English + القيمة
    info: [
      t.due_at && { ico: '📅', ar: 'التاريخ', en: 'Due date', v: fmtDue(t.due_at), ven: fmtDueEn(t.due_at) },
      left != null && left >= 0 && t.status === 'pending' && { ico: '⏳', ar: 'متبقٍ', en: 'Remaining', v: `${left} يوم`, ven: `${left} day${left === 1 ? '' : 's'}` },
      t.duration_minutes && { ico: '⏱️', ar: 'الوقت', en: 'Time', v: `${t.duration_minutes} دقيقة`, ven: `${t.duration_minutes} min` },
      t.total_grade != null && { ico: '🏅', ar: 'الدرجة', en: 'Marks', v: String(t.total_grade), ven: String(t.total_grade) },
    ].filter(Boolean),
    status: t.status, label: t.status_label, labelEn: ST_EN[t.status] || '', chip, pct,
    score: t.submission?.score,
    cta: t.status === 'graded' || t.status === 'submitted' ? 'راجع' : t.status === 'in_progress' ? 'تابع' : t.status === 'missed' ? 'عرض' : 'ابدأ',
  };
}

const fmtDueEn = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const ST_EN = { pending: 'Required', in_progress: 'In progress', submitted: 'Awaiting grading', graded: 'Graded', missed: 'Missed' };
const CTA_EN = { 'ابدأ': 'Start', 'تابع': 'Continue', 'راجع': 'Review', 'عرض': 'View' };
const TYPE_EN = { 'اختبار': 'Exam', 'اختبار الوحدة': 'Unit Exam', 'نشاط': 'Activity', 'مهمة منزلية': 'Homework task', 'مهمة ورقية': 'Paper task' };

/* كلمة عربية + ترجمة إنجليزية صغيرة تحتها + title عند المرور */
function Bi({ ar, en, style }) {
  if (!en) return <span style={style}>{ar}</span>;
  return (
    <span title={en} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.15, ...style }}>
      <span>{ar}</span><span style={{ fontSize: '0.68em', fontWeight: 500, opacity: 0.75 }}>{en}</span>
    </span>
  );
}

function PageHead({ M }) {
  return (
    <div className="container page-head">
      <div>
        <h1>{M.title}</h1>
        <div className="en" data-tr-en>{M.en}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <span className="tag">{M.tag}<small className="tag-en" data-tr-en>{M.tagEn}</small></span>
        <Link to={M.other.to} className="btn btn-ghost btn-col" style={{ padding: '9px 20px' }}><span>{M.other.label}</span><span className="sub" data-tr-en>{M.other.en}</span></Link>
      </div>
    </div>
  );
}

export default function Activities({ mode = 'activities' }) {
  const M = MODES[mode];
  const nav = useNavigate();
  // التبويب الفرعي من الرابط (?tab=) — أنشطتي: المعلم/المنصة · اختباراتي وواجباتي: واجباتي/اختباراتي
  const [qs, setQs] = useSearchParams();
  const tab = M.tabs.some(t => t.key === qs.get('tab')) ? qs.get('tab') : M.tabs[0].key;
  const setTab = (k) => { clickSound(); setQs({ tab: k }, { replace: true }); setFilter('all'); };
  const { data, loading, error } = useApi(() => (
    tab === 'library' ? Promise.resolve(null)
      : tab === 'exams' ? api.exams()
        : tab === 'work' ? api.assignments({ kind: 'work' })
          : api.assignments({ kind: 'work', type: 'activity' })), [tab]);
  const [filter, setFilter] = useState('all');

  const all = (data?.items || []).filter(tab === 'exams' ? () => true : M.match).map(toRow)
    .map(r => ({ ...r, labelEn: (data?.statuses || []).find(s => s.key === r.status)?.label_en || r.labelEn }));
  const statuses = [{ key: 'all', label: 'الكل', label_en: 'All' }, ...(data?.statuses || [])];
  const shown = all.filter(a => filter === 'all' || a.status === filter);
  const doneCount = all.filter(a => a.status === 'graded' || a.status === 'submitted').length;
  const dist = Object.values(all.reduce((m, a) => ({ ...m, [a.kind.en]: { kind: a.kind, n: (m[a.kind.en]?.n || 0) + 1 } }), {}));
  const open = (a) => { clickSound(); nav(a.link || '/assignment?id=' + a.id); };   // الاختبار القصير → صفحة الدرس

  return (
    <div className="page">
      <StatsBar />
      <PageHead M={M} />
      <div className="container">
        {/* التبديل بين القسمين */}
        <div className="unit-meta-chips" style={{ marginBottom: 14 }}>
          {M.tabs.map(t => (
            <button key={t.key} className="btn btn-ghost" onClick={() => setTab(t.key)}
              style={{ padding: '9px 22px', fontSize: 14.5, ...(tab === t.key ? { background: 'var(--brand)', color: '#fff', borderColor: 'var(--brand)' } : {}) }}>
              <span className="bi-btn">{t.ar}<small data-tr-en>{t.en}</small></span>
            </button>
          ))}
        </div>
        {tab === 'library' ? <ActivityLibrary /> : <>
          <div className="filters">
            {statuses.map(f => (
              <button key={f.key} className={'filter' + (filter === f.key ? ' active' : '')} onClick={() => setFilter(f.key)}>
                <span>{f.label} ({f.key === 'all' ? all.length : all.filter(a => a.status === f.key).length})<span className="en" data-tr-en>{f.label_en}</span></span>
              </button>
            ))}
          </div>
          <div className="grid-main">
            <div className="col">
              <SecHead ico="/img/clipboard.png" ar={M.sec} en={M.secEn} />
              {error && <Empty t={error.message} e="Could not load assignments" />}
              {!loading && !error && !shown.length && <>
                <Empty t={M.empty} e={M.emptyEn} d="سيظهر هنا كل ما يكلّفك به معلمك." />
                {mode === 'activities' && <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                  <button className="btn btn-primary" onClick={() => setTab('library')}>📚 تصفّح كل أنشطة الدروس</button>
                  <Link to="/path" className="btn btn-ghost">🗺️ تابع دروسك في مساري</Link>
                </div>}
              </>}
              {shown.map(a => (
                <div className="act-row" key={a.key} style={{ '--edge': a.kind.color }}>
                  <div className="ico" style={{ background: a.kind.color + '18' }}><img src={a.kind.ico} alt="" /></div>
                  <div className="body">
                    <h4>{a.ar}</h4>
                    <div className="en" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      {a.typeAr && <Bi ar={a.typeAr} en={TYPE_EN[a.typeAr]} style={{ fontSize: 11.5, color: 'var(--ink2)', fontWeight: 700 }} />}
                      {a.typeAr && a.teacher && <span>·</span>}
                      {a.teacher && <span>{a.teacher}</span>}
                    </div>
                    {a.d && <div className="d">{a.d}</div>}
                    {a.info.length > 0 && (
                      <div className="info-chips">
                        {a.info.map(c => (
                          <span className="info-chip" key={c.en} title={`${c.en}: ${c.ven}`}>
                            <span className="i" aria-hidden>{c.ico}</span>
                            <span className="lb"><b>{c.ar}</b><span className="sep">|</span><span className="e">{c.en}</span>:</span>
                            <span className="v">{c.v}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className={'st-chip ' + a.chip} title={a.labelEn}><Bi ar={a.label} en={a.labelEn} /></span>
                  <div className="prog">
                    {a.score != null && <div className="lab"><Bi ar={`الدرجة: ${a.score}`} en={`Score: ${a.score}`} /></div>}
                    <div className="bar thin"><i style={{ width: a.pct + '%', background: a.kind.color }} /></div>
                  </div>
                  <div className="act" style={{ minWidth: 84, textAlign: 'center' }}>
                    <button className={'btn-sm' + (a.cta === 'ابدأ' ? ' pink' : '')} onClick={() => open(a)} title={CTA_EN[a.cta]}><Bi ar={a.cta} en={CTA_EN[a.cta]} /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="col">
              <div className="side-card gradient-card">
                <Ring pct={all.length ? Math.round((doneCount / all.length) * 100) : 0} size={96} color="#f59e0b" track="rgba(255,255,255,0.25)">
                  <span style={{ color: '#fff', fontSize: 15 }}>{doneCount}/{all.length}</span>
                </Ring>
                <div>
                  <div className="t1">أدِّ أفضل ما لديك</div>
                  <div className="en">Do your best</div>
                  <div className="t2">سلّمت {doneCount} من {all.length}</div>
                  <div className="t3">{all.length - doneCount > 0 ? `باقي ${all.length - doneCount} — واصل!` : (all.length ? 'أنجزت كل شيء 🎉' : 'لا توجد مهام من معلمك بعد')}</div>
                </div>
              </div>
              {dist.length > 0 && (
                <div className="side-card">
                  <div className="badges-head">
                    <div>
                      <h3>التوزيع حسب النوع</h3>
                      <div className="en">By Type</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 16 }}>
                    {dist.map(d => {
                      const max = Math.max(...dist.map(x => x.n));
                      return (
                        <div className="dist-row" key={d.kind.en}>
                          <span className="lab"><img src={d.kind.ico} alt="" />{d.kind.ar}</span>
                          <div className="bar thin"><i style={{ width: (d.n / max) * 100 + '%', background: d.kind.color }} /></div>
                          <span className="n">{d.n}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>}
      </div>
      <FooterStrip ar={M.footer[0]} en={M.footer[1]} />
    </div>
  );
}
