import { useState, Fragment } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatsBar, SecHead, Empty } from '../components.jsx';
import api from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { realImg } from '../QuestionBody.jsx';
import { clickSound } from '../sounds.js';
import { Icon } from '../icons.jsx';
import { GAMES } from '../games.jsx';
import { catColor, starsOf } from '../gameMeta.js';

/* التحديات والألعاب — GET /challenges?category= (تحدي الأسبوع + التحديات + الألعاب + الإحصائيات)
   تفاصيل التحدي: GET /challenges/:key · اللعب: /play?game=:id */

const CH_LOOK = {
  weekly_tasks:     { icon: 'trophy', ico: '/img/trophy.png',     color: 'var(--brand)' },
  daily_vocabulary: { icon: 'layers', ico: '/img/flashcards.png', color: 'var(--green)' },
  focus:            { icon: 'target', ico: '/img/target2.png',    color: 'var(--purple)' },
  consistency:      { icon: 'flame', ico: '/img/flame.png',      color: 'var(--orange)' },
  games:            { icon: 'puzzle', ico: '/img/puzzle.png',    color: 'var(--pink)' },
};
const GAME_IMG = { memory_match: '/img/scene-cards.png', word_builder: '/img/needs-words.png', drag_drop: '/img/scene-market.png', puzzle: '/img/scene-story.png', speed_quiz: '/img/scene-discover.png', custom: '/img/scene-garden.png' };
const gameImg = (g) => realImg(g?.image) || GAME_IMG[g?.game_type] || '/img/scene-cards.png';
const ST_AR = { completed: 'اكتمل', in_progress: 'جارٍ', not_started: 'لم يبدأ', unavailable: 'غير متاح بعد' };

/* تفاصيل تحدٍّ — طريقة الحساب + أنشطة مقترحة + آخر 4 أسابيع */
function ChallengeDetails({ k, onClose }) {
  const nav = useNavigate();
  const { data: D, error } = useApi(() => api.challenge(k), [k]);
  const L = CH_LOOK[k] || CH_LOOK.weekly_tasks;
  const open = (s) => {
    clickSound();
    if (s.game_id) return nav('/play?game=' + s.game_id);
    nav(`/quiz/run?lesson=${s.lesson_id ?? ''}&activity=${s.activity_id}&library=1`);
  };
  return (
    <div className="card" style={{ marginTop: 18, borderTop: `4px solid ${L.color}`, padding: '22px 26px' }}>
      {error && <Empty t={error.message} e="Could not load challenge" />}
      {!D ? null : <>
        <div className="badges-head">
          <div>
            <h3>{D.challenge.title}</h3>
            <div className="en">{D.challenge.goal} · باقي {D.week.days_left} أيام في الأسبوع</div>
          </div>
          <button className="btn-sm" onClick={() => { clickSound(); onClose(); }}>إغلاق <small data-tr-en>Close</small></button>
        </div>
        {D.challenge.status !== 'unavailable' && <div className="lesson-foot" style={{ paddingTop: 14 }}>
          <span className="pct">{D.challenge.status === 'unavailable' ? '—' : `${D.challenge.current}/${D.challenge.target}`}</span>
          <div className="bar"><i style={{ width: D.challenge.progress_percentage + '%', background: L.color }} /></div>
          <span className="pct"><Icon n="gift" size={14} /> {D.challenge.reward_points} نقطة{D.challenge.reward_given ? ' ✓' : ''}</span>
        </div>}
        {D.challenge.accuracy_percentage != null && <div className="eng-note" style={{ marginTop: 6 }}>دقتك هذا الأسبوع: {D.challenge.accuracy_percentage}٪ (المطلوب {D.challenge.required_accuracy}٪)</div>}
        {D.how_it_counts && <div className="tip-strip" style={{ marginTop: 14 }}><img src="/img/bulb.png" alt="" /><div><div className="t">كيف يُحسب؟</div><div className="e">{D.how_it_counts}</div></div></div>}

        {D.suggestions?.length > 0 && <>
          <SecHead ico="/img/target.png" ar="ابدأ من هنا" en="Suggested to move this challenge" />
          {D.suggestions.map(s => (
            <div className="act-row" key={(s.game_id ? 'g' : 'a') + (s.game_id || s.activity_id)} style={{ '--edge': L.color }}>
              <div className="ico" style={{ background: 'var(--lav-soft)' }}><img src={s.game_id ? '/img/puzzle.png' : '/img/clipboard.png'} alt="" /></div>
              <div className="body">
                <h4>{s.title}</h4>
                <div className="d">{[({ game: 'لعبة', flashcard: 'بطاقات مفردات', exercise: 'تمرين', pronunciation: 'نطق' })[s.type] || s.type, s.duration_minutes && s.duration_minutes + ' دقيقة'].filter(Boolean).join(' · ')}</div>
              </div>
              <div className="act" style={{ minWidth: 84, textAlign: 'center' }}><button className="btn-sm pink" onClick={() => open(s)}>ابدأ</button></div>
            </div>
          ))}
        </>}

        {!D.suggestions?.length && (
          <div className="tip-strip" style={{ marginTop: 14 }}><img src="/img/clipboard.png" alt="" /><div>
            <div className="t">{D.challenge.status === 'unavailable' ? 'هذا التحدي غير متاح لك الآن' : 'لا توجد أنشطة مقترحة الآن'}</div>
            <div className="e">{D.challenge.status === 'unavailable' ? 'سيُفتح عندما يضيف معلمك محتوى مناسبًا لدروسك.' : 'أكملت كل الأنشطة المتاحة لهذا التحدي، تابع دروسك في «مساري».'}</div>
          </div></div>
        )}
        {D.history?.length > 0 && (
          <div className="unit-meta-chips" style={{ marginTop: 16 }}>
            {D.history.map(h => (
              <span key={h.week_start} className="chip" style={h.completed ? { background: 'var(--green-soft)', color: 'var(--green-deep)' } : undefined}>
                أسبوع {new Date(h.week_start).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' })}: {h.completed ? `✓ +${h.points}` : '—'}
              </span>
            ))}
          </div>
        )}
      </>}
    </div>
  );
}

export default function Challenges() {
  const nav = useNavigate();
  const [category, setCategory] = useState('all');
  const [openKey, setOpenKey] = useState(null);
  const { data: D, error } = useApi(() => api.challenges({ category }), [category]);
  const W = D?.weekly_challenge;
  const G = D?.games || {};
  const S = D?.stats || {};
  const play = (g) => { clickSound(); nav('/play?game=' + g.id); };
  const stats = [
    { ar: 'ألعاب لعبتها', en: 'Games Played', n: S.games_played ?? 0, ico: '/img/target.png' },
    { ar: 'أفضل نتيجة', en: 'Best Score', n: S.best_percentage != null ? Math.round(S.best_percentage) + '%' : '—', ico: '/img/badge-reader.png' },
    { ar: 'نقاط مكتسبة', en: 'Points Earned', n: Math.round(S.points_earned ?? 0), ico: '/img/points.png' },
  ];

  return (
    <div className="page calm-page">
      <StatsBar />
      <div className="container">
        <header className="calm-head">
          <span className="sec-ico"><Icon n="games" size={22} /></span>
          <div className="calm-title">
            <h1>التحديات والألعاب</h1>
            <div className="calm-en" data-tr-en>Challenges &amp; Games</div>
          </div>
          <div className="calm-stats">
            {stats.map(s => <div key={s.ar}><b>{s.n}</b><span>{s.ar}</span><small data-tr-en>{s.en}</small></div>)}
          </div>
        </header>
        {error && <Empty t={error.message} e="Could not load challenges" />}

        {W && (
          <button type="button" className="ch-week" onClick={() => { clickSound(); setOpenKey(W.key); }} title="تفاصيل التحدي">
            <span className="sec-ico"><Icon n="trophy" size={20} /></span>
            <span className="tx"><b>{W.title}</b>{W.title_en && <small data-tr-en>{W.title_en}</small>}</span>
            <span className="ch-week-bar"><span className="bar thin"><i style={{ width: W.progress_percentage + '%' }} /></span>
              <em>{W.status === 'completed' ? `أكملته! +${W.reward_points}` : `أنجزت ${W.current} من ${W.target} مهمة`}{D?.week ? ` · باقي ${D.week.days_left} أيام` : ''}</em></span>
          </button>
        )}

        <h2 className="calm-h2">التحديات الحالية <small data-tr-en>Current challenges</small></h2>
        <div className="ch-list">
          {(D?.challenges || []).map(c => {
            const L = CH_LOOK[c.key] || CH_LOOK.weekly_tasks;
            return (
              <button type="button" className={'ch-row' + (openKey === c.key ? ' on' : '')} key={c.key} style={{ '--c': L.color }}
                onClick={() => { clickSound(); setOpenKey(openKey === c.key ? null : c.key); }}>
                <span className="sec-ico"><Icon n={L.icon} size={20} /></span>
                <span className="tx">
                  <b>{c.title}</b>
                  {c.title_en && <small data-tr-en>{c.title_en}</small>}
                  <span className="meta">{c.goal}</span>
                  <span className="bdg-bar"><span className="bar thin"><i style={{ width: c.progress_percentage + '%', background: L.color }} /></span>
                    <em>{c.status === 'unavailable' ? '—' : `${c.current}/${c.target}`} · {ST_AR[c.status]}</em></span>
                  <span className="pts"><Icon n="gift" size={14} /> {c.reward_points} نقطة {c.reward_given ? '— حصلت عليها' : 'عند الاكتمال'}</span>
                </span>
              </button>
            );
          })}
        </div>
        {openKey && <ChallengeDetails k={openKey} onClose={() => setOpenKey(null)} />}

        <h2 className="calm-h2">الألعاب التعليمية <small data-tr-en>Educational games</small></h2>
        {G.new_game && (
          <button type="button" className="ch-new" onClick={() => play(G.new_game)}>
            <Icon n="puzzle" size={18} /> <b>لعبة جديدة</b> <small data-tr-en>New game</small>
            <span>{G.new_game.message || G.new_game.title}</span><em>العب ←</em>
          </button>
        )}
        <div className="calm-tabs scroll">
          {(G.categories || []).map(f => (
            <button key={f.key} className={category === f.key ? 'on' : ''} style={{ '--cat': catColor(f.key) }} onClick={() => { clickSound(); setCategory(f.key); }}>
              <b>{f.label} <em>{f.count}</em></b><small data-tr-en>{f.label_en}</small>
            </button>
          ))}
        </div>
        {D && !G.items?.length && <p className="calm-note">ألعاب هذا القسم قادمة قريباً — جرّب قسماً آخر. <small data-tr-en>New games are on the way</small></p>}
        <div className="gm-grid">
          {(G.items || []).map((g, gi, arr) => {
            const known = !!GAMES[g.game_type];
            const stars = starsOf(g.my_best_percentage);
            const newUnit = gi === 0 || (arr[gi - 1].unit?.id || 0) !== (g.unit?.id || 0);
            return (
              <Fragment key={g.id}>
                {newUnit && (
                  <div className="gm-unit">
                    <Icon n="book" size={18} /> <b>{g.unit ? g.unit.title : 'ألعاب عامة'}</b>
                    <small data-tr-en>{g.unit ? 'Unit games' : 'General games'}</small>
                    {g.unit?.is_current && <span className="gm-cur">وحدتك الحالية <small data-tr-en>Current unit</small></span>}
                  </div>
                )}
                <div className={'gm-card' + (known ? '' : ' soon')} style={{ '--cat': catColor(g.category) }} onClick={() => known && play(g)}>
                  <img loading="lazy" decoding="async" src={gameImg(g)} alt="" />
                  <div className="bd">
                    <b>{g.title}</b>
                    <small>{g.game_type_label} · {g.category_label}</small>
                    <span className="gm-stars" title={g.my_best_percentage != null ? 'أفضل نتيجة: ' + Math.round(g.my_best_percentage) + '%' : 'لم تلعبها بعد'}>{[0, 1, 2].map(k => <i key={k} className={k < stars ? 'on' : ''}>★</i>)}{g.is_new && <em>جديدة</em>}</span>
                  </div>
                  {known
                    ? <button className="gm-play" onClick={(e) => { e.stopPropagation(); play(g); }}><Icon n="play" size={14} /> {g.my_plays ? 'العب مجدداً' : 'العب'}</button>
                    : <span className="gm-soon">قريباً <small data-tr-en>Soon</small></span>}
                </div>
              </Fragment>
            );
          })}
        </div>
        <Link to="/activities?tab=library" className="calm-link"><Icon n="book" size={16} /> كل أنشطة المنصة <small data-tr-en>All platform activities</small> ←</Link>
      </div>
    </div>
  );
}
