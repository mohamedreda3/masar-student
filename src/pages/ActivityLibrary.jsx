import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty } from '../components.jsx';
import api from '../api/client.js';
import { useApi, unitArt } from '../api/useApi.js';
import { realImg } from '../QuestionBody.jsx';
import { clickSound } from '../sounds.js';

/* مكتبة أنشطة المنصة (من الأدمن، لا تُقفل) — GET /activities?type=&status=&search=
   الوحدات → الدروس → بطاقات الأنشطة (act-row) — نفس كلاسات صفحة أنشطتي */

const TYPE_LOOK = {
  exercise:      { color: '#2563eb', ico: '/img/clipboard.png' },
  flashcard:     { color: '#16a34a', ico: '/img/flashcards.png' },
  game:          { color: '#ea580c', ico: '/img/puzzle.png' },
  pronunciation: { color: '#db2777', ico: '/img/mic.png' },
};
const STATUS = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'not_started', ar: 'لم تبدأ', en: 'Not started' },
  { key: 'in_progress', ar: 'جارية', en: 'In progress' },
  { key: 'completed', ar: 'مكتملة', en: 'Completed' },
];
const TYPE_EN = { exercise: 'Exercise', flashcard: 'Flashcards', flashcards: 'Flashcards', game: 'Game', pronunciation: 'Pronunciation', quiz: 'Quiz', story: 'Story', video: 'Video' };
const CHIP = { completed: 'مكتملة', in_progress: 'جارية', not_started: 'قادمة' };

/* رابط النشاط داخل المكتبة: نفس مشغّل الأنشطة، بوضع «مكتبة» (مسارات /activities) */
const openLink = (a) => `/quiz/run?lesson=${a.lesson_id ?? ''}&activity=${a.activity_id}&library=1`;

/* lessonId: عرض أنشطة درس واحد (يُستخدم بدل صفحة الدرس لو كانت مقفلة في المسار) */
export default function ActivityLibrary({ lessonId }) {
  const nav = useNavigate();
  const [type, setType] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');                 // البحث بعد التوقف عن الكتابة
  const [openUnit, setOpenUnit] = useState(null); // الوحدة المفتوحة (أكورديون)
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 400); return () => clearTimeout(t); }, [search]);

  const { data: D, loading, error } = useApi(() => api.library({ lesson_id: lessonId, type, status, search: q }), [lessonId, type, status, q]);
  const S = D?.summary || {};
  const units = D?.units || [];
  useEffect(() => { if (units.length && !units.some(u => u.id === openUnit)) setOpenUnit(units[0].id); }, [D]); // eslint-disable-line react-hooks/exhaustive-deps

  const cnt = { all: S.total, not_started: S.not_started, in_progress: S.in_progress, completed: S.completed };
  const tile = (a) => {
    const L = TYPE_LOOK[a.type] || TYPE_LOOK.exercise;
    const pct = a.percentage != null ? Math.round(a.percentage) : a.status === 'completed' ? 100 : 0;
    const go = () => { clickSound(); nav(openLink(a)); };
    return (
      <div className={'al-tile st-' + a.status} key={a.activity_id + '-' + a.lesson_id} style={{ '--c': L.color }} onClick={go}>
        <div className="al-ico"><img src={realImg(a.thumbnail) || L.ico} alt="" /></div>
        <div className="al-body">
          <span className="al-type">{a.type_label}</span>
          <h4>{a.title}</h4>
          {a.title_en && <div className="al-en">{a.title_en}</div>}
          <div className="al-meta">{[a.duration_minutes && '⏱ ' + a.duration_minutes + ' د', a.points && '⭐ ' + a.points + ' نقطة'].filter(Boolean).join('   ')}</div>
        </div>
        <div className="al-foot">
          <div className="al-bar"><i style={{ width: pct + '%' }} /></div>
          <span className="al-st">{a.status === 'completed' ? (a.score != null ? `✓ ${pct}٪` : '✓ مكتمل') : a.status === 'in_progress' ? 'جارٍ' : 'لم يبدأ'}</span>
          <button className="al-btn" onClick={(e) => { e.stopPropagation(); go(); }}>{a.status === 'completed' ? 'أعد' : a.status === 'in_progress' ? 'تابع' : 'ابدأ'}</button>
        </div>
      </div>
    );
  };

  return (
    <div className="al">
      {/* شريط واحد: الحالة (بالعدد) + النوع + البحث */}
      <div className="al-toolbar">
        <div className="al-seg">
          {STATUS.map(f => (
            <button key={f.key} className={status === f.key ? 'on' : ''} onClick={() => { clickSound(); setStatus(f.key); }}>
              <span className="bi-btn">{f.ar}<small data-tr-en>{f.en}</small></span> <b>{cnt[f.key] ?? '—'}</b>
            </button>
          ))}
        </div>
        <div className="al-types">
          <button className={type === '' ? 'on' : ''} onClick={() => setType('')}><span className="bi-btn">الكل<small data-tr-en>All</small></span></button>
          {(D?.types || []).map(t => (
            <button key={t.key} className={type === t.key ? 'on' : ''} style={{ '--c': (TYPE_LOOK[t.key] || {}).color }} onClick={() => { clickSound(); setType(t.key); }}><span className="bi-btn">{t.label}<small data-tr-en>{t.label_en || TYPE_EN[t.key] || ''}</small></span></button>
          ))}
        </div>
        <input className="al-search" dir="rtl" placeholder="ابحث عن نشاط… · Search activities" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {error && <Empty t={error.message} e="Could not load activities" />}
      {!loading && !error && !units.length && <Empty t="لا توجد أنشطة بهذه الفلاتر" e="No activities match" />}

      {units.map(u => {
        const open = openUnit === u.id;
        const us = u.summary || {};
        const p = us.total ? Math.round((us.completed / us.total) * 100) : 0;
        return (
          <section key={u.id} className={'al-unit' + (open ? ' open' : '')}>
            <button className="al-unit-head" onClick={() => { clickSound(); setOpenUnit(open ? null : u.id); }}>
              <img src={unitArt(u.title, u.image)} alt="" />
              <div className="t">
                <b>{u.title}</b>
                <small>{u.title_en}</small>
              </div>
              <div className="al-unit-prog"><span>{us.completed ?? 0}/{us.total ?? 0}</span><div className="al-bar"><i style={{ width: p + '%' }} /></div></div>
              <span className="chev">{open ? '▴' : '▾'}</span>
            </button>
            {open && (
              <div className="al-unit-body">
                {(u.lessons || []).map(l => (
                  <div key={l.id} className="al-lesson">
                    <div className="al-lesson-head"><b>{l.name}</b><small>{l.activities.length} نشاط</small></div>
                    <div className="al-grid">{l.activities.map(tile)}</div>
                  </div>
                ))}
                {u.unit_activities?.length > 0 && (
                  <div className="al-lesson">
                    <div className="al-lesson-head"><b>أنشطة عامة في الوحدة</b><small>{u.unit_activities.length} نشاط</small></div>
                    <div className="al-grid">{u.unit_activities.map(tile)}</div>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
