import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { StatsBar, Empty } from '../components.jsx';
import { Sparkline, SPARK_VARIANT } from '../Sparkline.jsx';
import { SKILLS, skillFooters } from '../data.js';
import api from '../api/client.js';
import { useApi, SKILL_KEY } from '../api/useApi.js';
import { realImg } from '../QuestionBody.jsx';
import { clickSound } from '../sounds.js';
import { showToast } from '../toast.js';
import { Icon } from '../icons.jsx';

const SK_ICON = { reading: 'book', listening: 'listen', speaking: 'mic', writing: 'pen' };

/* مركز المهارات — GET /skills?skill_id=&tab=&days=30 (بطاقات المهارات + الشارت + التبويبات + العناصر) */


/* action.api (رابط الباك اند) → شاشة الفرونت المقابلة */
function routeOf(apiUrl) {
  if (!apiUrl) return null;
  const u = new URL(apiUrl, 'http://x');
  const p = u.pathname.replace(/^\/(backend\/)?api\/student/, '');
  let m;
  if ((m = p.match(/^\/path\/lessons\/(\d+)\/page/))) return '/lesson?id=' + m[1];
  if ((m = p.match(/^\/path\/lessons\/(\d+)\/activities\/(\d+)/))) return `/quiz/run?lesson=${m[1]}&activity=${m[2]}`;
  if ((m = p.match(/^\/activities\/(\d+)/))) return `/quiz/run?lesson=${u.searchParams.get('lesson_id') ?? ''}&activity=${m[1]}&library=1`;
  if ((m = p.match(/^\/(assignments|exams)\/(\d+)/))) return '/assignment?id=' + m[2];
  if ((m = p.match(/^\/path\/units\/(\d+)\/exam\/sections\/(\d+)/))) return `/exam?unit=${m[1]}&section=${m[2]}`;
  if ((m = p.match(/^\/path\/units\/(\d+)\/exam/))) return '/quiz?unit=' + m[1];
  if ((m = p.match(/^\/path\/units\/(\d+)/))) return '/unit?id=' + m[1];
  return null;
}

/* شكل المهارة في التصميم (أيقونة/إنكليزي) — اللون من الـAPI أولاً */
const look = (s) => {
  const K = SKILLS[SKILL_KEY[s.name]] || {};
  return { key: SKILL_KEY[s.name] || 'reading', color: s.color || K.color || 'var(--brand)', ico: K.ico || '/img/book.png', en: s.name_en || K.en || '' };
};

export default function SkillsHub() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [skillId, setSkillId] = useState(null);   // null = الافتراضي من الباك اند
  const [tab, setTab] = useState('all');
  const { data: D, error } = useApi(() => api.skills({ skill_id: skillId, tab, days: 30 }), [skillId, tab]);

  /* القادم من الرئيسية: /skills?skill=listening → نحدّد المهارة التي دخل منها (مرة واحدة) */
  const wanted = params.get('skill');
  const applied = useRef(false);
  useEffect(() => {
    if (applied.current || !wanted || !D?.skills?.length) return;
    applied.current = true;
    const m = D.skills.find(s => SKILL_KEY[s.name] === wanted || String(s.id) === wanted);
    if (m && !m.is_selected) { setSkillId(m.id); setTab('all'); }
    setParams({}, { replace: true });
  }, [wanted, D]);

  if (error) return <div className="page"><StatsBar /><div className="container"><Empty t={error.message} e="Could not load skills" /></div></div>;
  const skills = D?.skills || [];
  const sel = skills.find(s => s.is_selected) || skills[0];
  const S = sel ? look(sel) : { color: 'var(--brand)', ico: '/img/book.png', en: '' };
  const foot = skillFooters[S.key] || { ar: 'كل نشاط تنجزه يقوّي مهارتك — واصل!', en: 'Every activity builds your skill — keep going!' };

  const open = (it) => {
    clickSound();
    if (it.status === 'locked') return showToast(it.locked_reason || 'هذا العنصر مقفل — يُفتح بتكليف من معلمك', '🔒');
    const to = routeOf(it.action?.api);
    to ? nav(to) : showToast('لا يمكن فتح هذا العنصر الآن', 'ℹ️');
  };

  return (
    <div className="page calm-page">
      <StatsBar />
      <div className="container">
        <header className="calm-head">
          <span className="sec-ico"><Icon n="skills" size={22} /></span>
          <div className="calm-title">
            <h1>{skills.length === 4 ? 'مهاراتي الأربع' : 'مهاراتي'}</h1>
            <div className="calm-en" data-tr-en>My Skills</div>
          </div>
          <p className="calm-sub">اختر مهارة لترى مهامها وأسئلتها واختباراتها.<small data-tr-en>Pick a skill to see its tasks, questions and tests.</small></p>
        </header>

        {/* شريط المهارات: صف واحد هادئ قابل للاختيار */}
        <div className="skc-row" style={{ '--n': Math.max(skills.length, 1) }}>
          {skills.map(s => {
            const K = look(s);
            const has = s.score != null;
            return (
              <button type="button" key={s.id} className={'skc' + (s.is_selected ? ' on' : '')} style={{ '--sc': K.color }}
                onClick={() => { clickSound(); setSkillId(s.id); setTab('all'); }}>
                <span className="ic"><Icon n={SK_ICON[K.key] || 'book'} size={22} /></span>
                <span className="nm"><b>{s.name}</b><small data-tr-en>{K.en}</small></span>
                <span className="pc">{has ? Math.round(s.score) + '%' : '—'}</span>
                <span className="bar thin"><i style={{ width: (s.score ?? 0) + '%' }} /></span>
                <span className="lv">{s.level?.label || 'لا توجد بيانات بعد'}</span>
              </button>
            );
          })}
        </div>

        {/* المهارة المختارة: ملخص + منحنى التفاعل */}
        {sel && (() => {
          const pts = (sel.chart?.points || []).map(p => p.score).filter(v => v !== null && v !== undefined);
          const data = pts.length > 1 ? pts : pts.length === 1 ? [pts[0], pts[0]] : [0, 0];
          const gained = sel.points_gained ?? 0;
          return (
            <div className="skc-focus" style={{ '--sc': S.color }}>
              <div className="sum">
                <b>{sel.name} <small data-tr-en>{S.en}</small></b>
                <span>{sel.level?.label || 'ابدأ أول نشاط لتظهر نتيجتك'}</span>
                <span className={'delta ' + (gained >= 0 ? 'up' : 'down')}>{gained >= 0 ? '▲' : '▼'} {Math.abs(gained)} نقطة هذا الشهر <small data-tr-en>points this month</small></span>
              </div>
              <div className="chart">
                {pts.length
                  ? <><span className="lbl">تفاعلك اليومي · آخر {sel.chart?.days === 30 ? 'شهر' : `${sel.chart?.days ?? 30} يوماً`}</span><Sparkline data={data} color={S.color} id={'hub-' + sel.id} variant={SPARK_VARIANT[S.key] || 'wave'} /></>
                  : <p className="calm-note"><Icon n="chart" size={18} /> لا توجد نتائج في هذه المهارة بعد — أكمل درساً أو تدريباً من القائمة. <small data-tr-en>No results in this skill yet</small></p>}
              </div>
            </div>
          );
        })()}

        {sel && <>
          <h2 className="calm-h2">أنشطتي ومهامي في مهارة {sel.name} <small data-tr-en>My activities &amp; tasks in {S.en}</small></h2>
          <div className="calm-tabs" style={{ '--sc': S.color }}>
            {(D?.tabs || []).map(t => (
              <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => { clickSound(); setTab(t.key); }}>
                <b>{t.label} <em>{t.count}</em></b>{t.label_en && <small data-tr-en>{t.label_en}</small>}
              </button>
            ))}
          </div>

          {D && !D.items?.length && <p className="calm-note">لا توجد عناصر هنا بعد. <small data-tr-en>Nothing here yet</small></p>}
          <div className="skc-list" style={{ '--sc': S.color }}>
            {(D?.items || []).map(r => {
              const p = Math.round(r.progress_percentage || 0);
              const locked = r.status === 'locked';
              return (
                <div key={r.kind + '-' + r.id} className={'skc-item st-' + r.status} onClick={() => open(r)}>
                  <img loading="lazy" decoding="async" src={realImg(r.image) || S.ico} alt="" />
                  <div className="bd">
                    <b className="nm-ar">{r.title}</b>
                    {r.title_en && r.title_en !== r.title && <small className="nm-en" dir="ltr" data-tr-en>{r.title_en}</small>}
                    <span className="meta">{r.kind_label}{r.duration_minutes ? <> · <Icon n="clock" size={14} /> {r.duration_minutes} دقيقة</> : null} · {r.status_label}</span>
                    <span className="bdg-bar"><span className="bar thin"><i style={{ width: p + '%' }} /></span><em>{p}%</em></span>
                  </div>
                  <button className="go" onClick={(e) => { e.stopPropagation(); open(r); }}>{locked ? <Icon n="lock" size={16} /> : (r.action?.label || 'ابدأ') + ' ←'}</button>
                </div>
              );
            })}
          </div>
        </>}
      </div>
    </div>
  );
}
