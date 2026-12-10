import { Link } from 'react-router-dom';
import { Empty } from '../components.jsx';
import { SKILLS } from '../data.js';
import { MyPlanCard } from './SupportPlans.jsx';
import { useApi, useHome, SKILL_KEY, photoOnly } from '../api/useApi.js';
import api from '../api/client.js';
import { routeOf as calendarRoute } from './Calendar.jsx';
import { clickSound, playClip } from '../sounds.js';

/* ============================================================
   الرئيسية v2 — عمود تعلّم (درس اليوم، مهاراتي، مفردات، عبارات، ألعاب)
   + عمود تحفيز (تحدي، مهام، دقة، نطق، شارات، ملخص)
   ============================================================ */

const Speaker = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7" /></svg>
);
const Card = ({ title, en, link, to, extra, className = '', children }) => (
  <section className={'hv-card ' + className}>
    {title && (
      <div className="hv-head">
        <div><h2>{title}</h2>{en && <small>{en}</small>}</div>
        {link && to && <Link to={to} className="hv-link">{link}</Link>}
        {extra}
      </div>
    )}
    {children}
  </section>
);

/* ---------- الترحيب + شرائط الإحصائيات ---------- */
function Welcome() {
  const h = useHome().home;
  const st = h?.stats || {};
  const first = h?.student?.name?.split(' ')[0] || '';
  const span = (st.level_points_to ?? 0) - (st.level_points_from ?? 0);
  const inLvl = st.points_in_level ?? 0;
  const lvlPct = Math.round(st.next_level_progress ?? (span ? (inLvl / span) * 100 : 0));
  const lvl = st.current_level?.name ?? st.current_level ?? '—';
  const date = new Date().toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <header className="hv-welcome">
      <div>
        <span className="hv-date">{date}</span>
        <h1>مرحبًا بعودتك{first ? ` يا ${first}` : ' يا بطل'}</h1>
        <small className="hv-en">Welcome back — ready for today?</small>
      </div>
      <div className="hv-pills">
        <Link to="/challenges" className="hv-pill"><span>🔥</span>{st.streak_days ?? 0} أيام متتالية</Link>
        <Link to="/badges" className="hv-pill"><span>⭐</span>{(st.points ?? 0).toLocaleString('en')} نقطة</Link>
        <Link to="/reports" className="hv-pill">
          المستوى {lvl}
          <i className="hv-mini-bar"><b style={{ width: lvlPct + '%' }} /></i>
          {span > 0 && <em dir="ltr">{inLvl}/{span}</em>}
        </Link>
        <Link to="/notifications" className="hv-bell" aria-label={`التنبيهات (${st.notifications_count ?? 0})`}>
          🔔{(st.notifications_count ?? 0) > 0 && <span>{st.notifications_count}</span>}
        </Link>
      </div>
    </header>
  );
}

/* ---------- درس اليوم ---------- */
function TodayLesson() {
  const c = useHome().home?.continue_learning;
  const pct = Math.round(c?.progress || 0);
  const lessonTo = c?.lesson?.id ? '/lesson?id=' + c.lesson.id : c?.unit?.id ? '/unit?id=' + c.unit.id : '/path';
  const R = 40, C = 2 * Math.PI * R;
  return (
    <section className="hv-hero">
      <div className="hv-hero-tx">
        <span className="hv-tag">درس اليوم{c?.activity?.type_label ? ' · ' + c.activity.type_label : ''}</span>
        <h2>{c?.lesson?.name || 'ابدأ رحلتك في مسار'}</h2>
        {c?.unit?.title && <small className="hv-hero-en">{c.unit.title}{c.activity?.title_en ? ' · ' + c.activity.title_en : ''}</small>}
        <p>{!c ? 'افتح مساري لتختار أول درس.' : pct >= 50 ? 'أنت في منتصف الطريق. أكمل الدرس لتربح النقاط وتقترب من شارتك القادمة.' : pct > 0 ? 'بداية رائعة! تابع خطوة بخطوة.' : 'هيا نبدأ — خطوة صغيرة كل يوم تصنع الفرق.'}</p>
        {c && (
          <div className="hv-hero-bar"><i><b style={{ width: pct + '%' }} /></i><span dir="ltr">{pct}%</span></div>
        )}
        <div className="hv-hero-btns">
          <Link to={lessonTo} className="hv-btn-gold" onClick={() => clickSound()}>{pct > 0 ? 'تابع الدرس' : 'ابدأ الدرس'} <small>Resume</small></Link>
          <Link to="/path" className="hv-btn-line">عرض رحلة اليوم <small>Today's path</small></Link>
        </div>
      </div>
      <div className="hv-hero-ring">
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
          <circle cx="48" cy="48" r={R} fill="none" stroke="#14704A" strokeWidth="10" />
          <circle cx="48" cy="48" r={R} fill="none" stroke="#F2B544" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * C} ${C}`} transform="rotate(-90 48 48)" />
          <text x="48" y="55" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">{pct}%</text>
        </svg>
        <span>تقدّم الدرس</span>
      </div>
    </section>
  );
}

/* ---------- مهاراتي ---------- */
const noteOf = (p, has) => (!has ? 'ابدأ لتظهر نتيجتك' : p >= 85 ? 'ممتاز' : p >= 70 ? 'جيد جدًا' : p >= 50 ? 'جيد' : 'يحتاج تطويرًا');
function Skills() {
  const list = (useHome().home?.skills || []).map(s => {
    const key = SKILL_KEY[s.name];
    const has = s.score !== null && s.score !== undefined;
    const pct = Math.round(s.score || 0);
    return { key, name: s.name, en: s.name_en || SKILLS[key]?.en, pct, has, note: noteOf(pct, has) };
  }).filter(s => s.name);
  if (!list.length) return null;
  const weak = [...list].sort((a, b) => a.pct - b.pct)[0];
  return (
    <Card title="مهاراتي" en="My Skills" link="مركز المهارات" to="/skills">
      <div className="hv-suggest">
        <span className="ic">✨</span>
        <p><b>مقترح لك:</b> نشاط في {weak.name} — أقل مهاراتك هذا الأسبوع. تدريب قصير يرفعها.</p>
        <Link to={'/skills' + (weak.key ? '?skill=' + weak.key : '')} className="hv-btn-dark" onClick={() => clickSound()}>ابدأ الآن</Link>
      </div>
      <div className="hv-skills">
        {list.map(s => {
          const good = s.pct >= 70;
          return (
            <Link key={s.name} to={'/skills' + (s.key ? '?skill=' + s.key : '')} className="hv-skill">
              <div className="row"><span className="n">{s.name}{s.en && <small>{s.en}</small>}</span><span className={'b ' + (good ? 'ok' : 'low')} dir="ltr">{s.pct}%</span></div>
              <i className="hv-bar"><b className={good ? 'ok' : 'low'} style={{ width: Math.max(s.pct, 2) + '%' }} /></i>
              <span className="note">{s.note}</span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------- مفردات اليوم ---------- */
function Words() {
  const words = useHome().home?.vocabulary || [];
  return (
    <Card title="مفردات اليوم" en="Today's Words" link="عرض الكل" to="/activities">
      {!words.length ? <Empty t="لا مفردات اليوم" e="No words today" /> : (
        <div className="hv-words">
          {words.map(w => (
            <button type="button" key={w.id || w.word} className="hv-word" disabled={!w.audio} onClick={() => playClip(w.audio)} aria-label={'استمع إلى ' + w.word}>
              <span className="tx"><b>{w.word}</b>{w.word_en && <small dir="ltr">{w.word_en}</small>}</span>
              {w.audio && <span className="sp"><Speaker /></span>}
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------- عبارات مفيدة ---------- */
function Phrases() {
  const list = (useHome().home?.useful_phrases || []).map(p => ({ ar: p.phrase ?? p.text ?? p.ar, en: p.phrase_en ?? p.text_en ?? p.en, audio: p.audio }));
  return (
    <Card title="عبارات مفيدة" en="Useful Phrases">
      {!list.length ? <Empty t="لا عبارات بعد" e="No phrases yet" /> : (
        <div className="hv-phrases">
          {list.map(p => (
            <div className="hv-phrase" key={p.ar}>
              <button type="button" className="sp" disabled={!p.audio} onClick={() => playClip(p.audio)} aria-label={'استمع: ' + p.ar}><Speaker /></button>
              <div className="tx"><b>{p.ar}</b>{p.en && <small dir="ltr">{p.en}</small>}</div>
            </div>
          ))}
        </div>
      )}
      <div className="hv-tip"><b>نصيحة لغوية:</b> استخدم «من فضلك» و«شكرًا» في طلباتك — الكلمات المهذبة تفتح القلوب. <small dir="ltr">Polite words open hearts.</small></div>
    </Card>
  );
}

/* ---------- الألعاب ---------- */
const GAME_ICON = { memory_match: '🃏', word_builder: '🧱', drag_drop: '🖐️', puzzle: '🧩', speed_quiz: '⚡', scenes: '🎬', custom: '🎬', word_search: '🔎', story_order: '📖' };
const GAME_TINT = [['#E3F1EA', '#0E7A4F'], ['#E6ECF8', '#2F5DAA'], ['#FDF3E1', '#A35F0A'], ['#EFE8F6', '#6B3FA0']];
function Games() {
  const games = (useHome().home?.games || []).slice(0, 4);
  if (!games.length) return null;
  return (
    <section>
      <div className="hv-head hv-head-out">
        <div><h2>الألعاب التعليمية</h2><small>Educational Games</small></div>
        <Link to="/challenges" className="hv-link">كل الألعاب</Link>
      </div>
      <div className="hv-games">
        {games.map((g, i) => {
          const [bg, fg] = GAME_TINT[i % GAME_TINT.length];
          const img = photoOnly(g.image);
          return (
            <Link to={'/play?game=' + g.id} key={g.id} className="hv-game" onClick={() => clickSound()}>
              <span className="art" style={{ background: bg, color: fg }}>
                {img ? <img src={img} alt="" loading="lazy" /> : <b className="emo">{GAME_ICON[g.game_type] || '🧩'}</b>}
              </span>
              <b className="t">{g.title}</b>
              <small>{g.game_type_label}{g.title_en ? ' · ' + g.title_en : ''}</small>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- العمود الجانبي ---------- */
const DAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
function Challenge() {
  const ch = useHome().home?.daily_challenge;
  if (!ch) return null;
  const dots = ch.target > 0 && ch.target <= 7;
  return (
    <Card title={ch.title || 'تحدي الأسبوع'} en={ch.title_en || 'Weekly Challenge'} className="hv-ch" extra={<span className="hv-count" dir="ltr">{ch.current} / {ch.target}</span>}>
      <p className="hv-muted">{ch.goal}{ch.reward_points ? ` — واربح ${ch.reward_points} نقطة.` : ''}</p>
      {dots ? (
        <div className="hv-dots">
          {Array.from({ length: ch.target }, (_, i) => <span key={i} className={i < ch.current ? 'on' : ''}><i />{DAYS[i % 7]}</span>)}
        </div>
      ) : <i className="hv-bar"><b className="gold" style={{ width: Math.round(ch.progress_percentage || 0) + '%' }} /></i>}
      <Link to="/challenges" className="hv-btn-soft">{ch.status === 'completed' ? `🎉 أكملته (+${ch.reward_points})` : ch.status === 'in_progress' ? 'تابع التحدي' : 'ابدأ التحدي'}</Link>
    </Card>
  );
}

function TodayTasks() {
  const tasks = useHome().home?.today_tasks || [];
  const { data: C, loading } = useApi(() => api.calendar({}), []);
  const titles = new Set(tasks.map(t => t.title));
  const events = (C?.today_schedule || []).filter(e => !titles.has(e.title));
  const rows = [
    ...events.map(e => ({ k: 'e' + e.id, t: e.title, s: e.kind_label || e.type_label || 'موعد اليوم', to: calendarRoute(e.open_api) || '/calendar' })),
    ...tasks.map(t => ({ k: 't' + (t.id || t.title), t: t.title, s: t.type_label, to: t.type === 'activity' ? '/activities' : '/assignments' })),
  ];
  return (
    <Card title="مهام اليوم" en="Today's Tasks">
      {!rows.length ? (
        !loading && (
          <div className="hv-empty">
            <span className="ok">✓</span>
            <b>لا مهام اليوم</b>
            <p className="hv-muted">استغل وقتك في لعبة أو مراجعة المفردات.</p>
            <Link to="/calendar" className="hv-link">فتح التقويم</Link>
          </div>
        )
      ) : (
        <div className="hv-tasks">
          {rows.map(r => (
            <Link key={r.k} to={r.to} className="hv-task"><span className="d" /><div><b>{r.t}</b>{r.s && <small>{r.s}</small>}</div><span className="go">←</span></Link>
          ))}
        </div>
      )}
    </Card>
  );
}

function Accuracy() {
  const { data } = useApi(() => api.reports({ tab: 'overview' }).catch(() => null), []);
  const A = data?.sidebar?.accuracy;
  const ok = A?.correct_percentage;
  if (ok === null || ok === undefined) return null;
  const R = 36, C = 2 * Math.PI * R, n = A.answers_count || 0;
  const right = Math.round((ok / 100) * n);
  return (
    <Card title="دقّتك في الإجابات" en="Answer Accuracy">
      <div className="hv-acc">
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
          <circle cx="48" cy="48" r={R} fill="none" stroke="#F6E3DA" strokeWidth="10" />
          <circle cx="48" cy="48" r={R} fill="none" stroke="#0E7A4F" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(ok / 100) * C} ${C}`} transform="rotate(-90 48 48)" />
          <text x="48" y="55" textAnchor="middle" fontSize="20" fontWeight="800" fill="#16241D">{Math.round(ok)}%</text>
        </svg>
        <div>
          {n > 0 && <p><b className="g">{right}</b> إجابة صحيحة</p>}
          {n > 0 && <p><b className="r">{n - right}</b> إجابات خاطئة</p>}
          <Link to="/reports" className="hv-link">التقرير المفصل</Link>
        </div>
      </div>
    </Card>
  );
}

function Pronounce() {
  const w = (useHome().home?.vocabulary || []).find(v => v.audio);
  if (!w) return null;
  return (
    <Card title="دعم النطق" en="Pronunciation" className="hv-pron">
      <div className="hv-pron-box">
        <div><b>{w.word}</b>{w.word_en && <small dir="ltr">{w.word_en}</small>}</div>
        <button type="button" onClick={() => playClip(w.audio)} aria-label="استمع للنطق"><Speaker /></button>
      </div>
      <p className="hv-muted">استمع ثم ردّدها بصوت واضح.</p>
    </Card>
  );
}

function Badges() {
  const list = (useHome().home?.recent_badges || []).slice(0, 3);
  const empty = Math.max(0, 3 - list.length);
  return (
    <Card title="شاراتي" en="My Badges" link="عرض الكل" to="/badges">
      <div className="hv-badges">
        {list.map(b => (
          <div key={b.id || b.name} className="on">
            <span>{b.image ? <img src={b.image} alt="" /> : (b.icon || '🏅')}</span>
            <small>{b.name ?? b.title}</small>
          </div>
        ))}
        {Array.from({ length: empty }, (_, i) => <div key={'e' + i}><span /><small>قريبًا</small></div>)}
      </div>
    </Card>
  );
}

function Journey() {
  const j = useHome().home?.journey_summary || {};
  const st = useHome().home?.stats || {};
  const m = j.total_study_minutes || 0;
  return (
    <section className="hv-journey">
      <h2>ملخص رحلتك <small>Journey Summary</small></h2>
      <div className="g">
        <div><small>المستوى</small><b>{j.level?.code || '—'}</b></div>
        <div><small>مدة التعلم</small><b>{Math.floor(m / 60)}س {m % 60}د</b></div>
        <div><small>الشارات</small><b>{j.badges_count ?? 0}</b></div>
        <div><small>النقاط</small><b>{(st.points ?? 0).toLocaleString('en')}</b></div>
      </div>
      <Link to="/reports" className="hv-link light">عرض التفاصيل ←</Link>
    </section>
  );
}

function TeacherNote() {
  const note = useHome().home?.teacher_note;
  if (!note) return null;
  return (
    <Card title="ملاحظة معلمتك" en="Teacher's Note">
      <p className="hv-note">{note.text ?? note.note ?? note.content ?? note}</p>
      {(note.teacher_name ?? note.teacher?.name) && <small className="hv-muted">— {note.teacher_name ?? note.teacher?.name}</small>}
    </Card>
  );
}

export default function Home() {
  return (
    <div className="page hv-page">
      <main className="hv-main">
        <Welcome />
        <div className="hv-grid">
          <div className="hv-col-main">
            <TodayLesson />
            <Skills />
            <Words />
            <Phrases />
            <Games />
          </div>
          <aside className="hv-col-side">
            <Challenge />
            <MyPlanCard side />
            <TodayTasks />
            <TeacherNote />
            <Accuracy />
            <Pronounce />
            <Badges />
            <Journey />
          </aside>
        </div>
      </main>
    </div>
  );
}
