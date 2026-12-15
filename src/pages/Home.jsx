import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatsBar, Ring, SecHead, FooterStrip, Empty } from '../components.jsx';
import { SKILLS } from '../data.js';
import { MyPlanCard } from './SupportPlans.jsx';
import { useApi, useHome, SKILL_KEY, unitArt, photoOnly } from '../api/useApi.js';
import api from '../api/client.js';
import { time12, routeOf as calendarRoute } from './Calendar.jsx';
import { clickSound, playClip } from '../sounds.js';
import { AccuracyDonut } from './Reports.jsx';
import { Sparkline, SPARK_VARIANT } from '../Sparkline.jsx';
import { Icon, splitArEn } from '../icons.jsx';
import LiveQuizEntry from '../LiveQuizEntry.jsx';

/* دعم النطق — كلمة اليوم بنقحرتها ونصيحة المخرج */
function Pronunciation() {
  const w = useHome().home?.vocabulary?.[0];
  if (!w) return null;
  return (
    <div className="side-card tool-card">
      <div className="head">
        <img src="/img/mic.png" alt="" />
        <div>
          <h3>دعم النطق</h3>
          <div className="en">Pronunciation Support</div>
        </div>
      </div>
      <div style={{ background: 'var(--lav-soft)', borderRadius: 14, padding: '16px 18px', marginTop: 12, display: 'flex', alignItems: 'center', gap: 14 }}>
        <button className="audio-play" style={{ width: 52, height: 52, flexShrink: 0 }} onClick={() => playClip(w.audio)} aria-label="استمع للنطق">🔊</button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontWeight: 900, fontSize: 22 }}>{w.word}</div>
          <div style={{ fontSize: 13, color: 'var(--mute)', direction: 'ltr' }}>{w.word_en}</div>
        </div>
      </div>
      {w.meaning && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12.5, fontWeight: 700, color: 'var(--brand-ink)', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: '10px 14px' }}>
          <span>🗣</span> {w.meaning} — استمع ثم ردّدها بصوت واضح
        </div>
      )}
    </div>
  );
}

/* مفردات اليوم — بطاقات بصوت (الكلمة مرة واحدة؛ الصورة تظهر فقط لو حقيقية) */
const VOC_TINT = ['t-green', 't-blue', 't-gold', 't-pink', 't-purple'];
function DailyVocab() {
  const lessonVocab = (useHome().home?.vocabulary || []).map(v => ({ ar: v.word, en: v.word_en, img: photoOnly(v.image), audio: v.audio }));
  return (
    <>
      <SecHead ico="/img/flashcards.png" ar="مفردات اليوم" en="Today's Words" link="عرض الكل" to="/activities" />
      {!lessonVocab.length && <Empty t="لا مفردات اليوم" e="No words today" />}
      <div className="dv-grid">
        {lessonVocab.map((v, i) => (
          <button type="button" className={'dv-card ' + VOC_TINT[i % VOC_TINT.length]} key={v.ar} disabled={!v.audio}
            onClick={() => playClip(v.audio)} aria-label={v.audio ? 'استمع: ' + v.ar : v.ar}>
            {v.img && <span className="img"><img loading="lazy" decoding="async" src={v.img} alt="" /></span>}
            <span className="ar">{v.ar}</span>
            <span className="tr">{v.en}</span>
            {v.audio && <span className="sound-btn" aria-hidden="true">🔊</span>}
          </button>
        ))}
      </div>
    </>
  );
}

/* عبارات مفيدة — بصوت ومفضلة */
function UsefulPhrases() {
  const [favs, setFavs] = useState([]);
  const usefulPhrases = (useHome().home?.useful_phrases || []).map(p => ({ ar: p.phrase ?? p.text ?? p.ar, en: p.phrase_en ?? p.text_en ?? p.en, audio: p.audio }));
  const toggleFav = (ar) => {
    clickSound();
    setFavs(f => f.includes(ar) ? f.filter(x => x !== ar) : [...f, ar]);
  };
  return (
    <>
      <SecHead ico="/img/speech.png" ar="عبارات مفيدة" en="Useful Phrases" />
      {!usefulPhrases.length && <Empty t="لا عبارات بعد" e="No phrases yet" />}
      <div className="up-grid">
        {usefulPhrases.map(p => (
          <div className="up-row" key={p.ar}>
            <button className="sound-btn" onClick={() => playClip(p.audio)} aria-label={'استمع: ' + p.ar}>🔊</button>
            <div className="txt">
              <div className="ar">{p.ar}</div>
              <div className="tr">{p.en}</div>
            </div>
            <button className={'fav-btn' + (favs.includes(p.ar) ? ' on' : '')} onClick={() => toggleFav(p.ar)}
              aria-label={favs.includes(p.ar) ? 'إزالة من المفضلة' : 'أضف للمفضلة'} title="المفضلة">
              {favs.includes(p.ar) ? '❤' : '♡'}
            </button>
          </div>
        ))}
      </div>
      <div className="tip-strip">
        <img src="/img/bulb.png" alt="" />
        <span className="l">💡 نصيحة لغوية</span>
        <div>
          <div className="t">استخدم «من فضلك» و«شكراً» في طلباتك — الكلمات المهذبة تفتح القلوب!</div>
          <div className="e">Polite words open hearts — use them in your requests.</div>
        </div>
      </div>
    </>
  );
}

/* بطاقة «تابع» الكبيرة — غلاف الوحدة الحالية بدل الصورة الكرتونية (نقطة 34) */
function Hero() {
  const h = useHome().home;
  const c = h?.continue_learning;
  const unitId = c?.unit?.id || c?.activity?.unit?.id || h?.path?.current_unit_id;
  const lessonId = c?.lesson?.id || h?.path?.current_lesson_id;
  const { data: U } = useApi(() => (unitId ? api.unit(unitId) : Promise.resolve(null)), [unitId]);
  const unit = splitArEn(U?.unit?.title || U?.title || c?.unit?.title || c?.activity?.unit?.name);
  const unitEn = U?.unit?.title_en || U?.title_en || unit.en;
  const lesson = splitArEn(c?.lesson?.name || c?.activity?.title);
  const cover = photoOnly(U?.unit?.image || U?.image) || photoOnly(c?.lesson?.thumbnail) || unitArt(unit.ar, null);
  const pct = Math.round(c?.progress || 0);
  const resume = lessonId ? '/lesson?id=' + lessonId : unitId ? '/unit?id=' + unitId : '/path';
  const wp = h?.weekly_progress || { completed_tasks: 0, total_tasks: 0, percentage: 0 };
  return (
    <div className="container">
      <section className="cont-card">
        <div className="cc-cover">{cover && <img src={cover} alt="" />}</div>
        <div className="cc-body">
          <div className="cc-kicker">تابع من حيث توقفت<small data-tr-en>Continue where you left off</small></div>
          {unit.ar && <div className="cc-unit"><b>{unit.ar}</b>{unitEn && <small data-tr-en>{unitEn}</small>}</div>}
          {lesson.ar && <h2 className="cc-lesson">{lesson.ar}{lesson.en && <small data-tr-en>{lesson.en}</small>}</h2>}
          <div className="cc-prog"><div className="bar"><i style={{ width: pct + '%' }} /></div><span dir="ltr">{pct}%</span></div>
          <div className="hero-actions">
            <Link to={resume} className="btn btn-primary btn-col"><span>تابع الدرس</span><span className="sub" data-tr-en>Resume lesson</span></Link>
            <Link to="/path" className="btn btn-ghost btn-col"><span>مساري</span><span className="sub" data-tr-en>My path</span></Link>
          </div>
          <div className="cc-week"><Icon n="calendar" size={18} /> أكملت {wp.completed_tasks} من {wp.total_tasks} مهام هذا الأسبوع<small data-tr-en>{wp.completed_tasks} of {wp.total_tasks} tasks this week</small></div>
        </div>
      </section>
    </div>
  );
}

/* تحدي اليوم — بيته الكامل في «التحديات والألعاب» */
function DailyChallenge() {
  const ch = useHome().home?.daily_challenge;
  if (!ch) return null;
  return (
    <>
      <SecHead ar="تحدي اليوم" en="Today's Challenge" link="كل التحديات" to="/challenges" />
      <div className="card ch-card">
        <div className="ch-ico"><Icon n="target" size={28} /></div>
        <div className="ch-tx">
          <b>{ch.title}</b>{ch.title_en && <small data-tr-en>{ch.title_en}</small>}
          <p>{ch.goal}{ch.goal_en && <small data-tr-en>{ch.goal_en}</small>}</p>
          <div className="cc-prog"><div className="bar"><i style={{ width: Math.round(ch.progress_percentage ?? 0) + '%' }} /></div><span dir="ltr">{ch.current} / {ch.target}</span></div>
        </div>
        <Link to="/challenges" className="btn btn-primary btn-col"><span>{ch.status === 'completed' ? 'أكملته' : ch.status === 'in_progress' ? 'تابع التحدي' : 'ابدأ التحدي'}</span><span className="sub" data-tr-en>{ch.status === 'completed' ? 'Completed' : 'Open challenge'}</span></Link>
      </div>
    </>
  );
}

function ContinueLearning() {
  const c = useHome().home?.continue_learning;
  if (!c) return null;
  const A = c.activity;
  const L = {
    unitAr: A.unit?.name, unitEn: '', unitTag: A.type_label || 'نشاط', lessonAr: A.title, lessonEn: A.description,
    pct: Math.round(c.progress || 0), img: unitArt(A.unit?.name, A.thumbnail),
    skills: A.skill ? [{ ar: A.skill.name, color: A.skill.color, soft: A.skill.color + '1f' }] : [],
  };
  const to = A.unit?.id ? '/unit?id=' + A.unit.id : '/path';
  return (
    <>
      <SecHead ico="/img/book.png" ar="تابع التعلّم" en="Continue Learning" />
      <div className="card lesson-card">
        <div className="lesson-img">
          <img src={L.img || '/img/logo-masar.svg'} alt="" />
          <span className="tag">{L.unitTag}</span>
        </div>
        <div className="lesson-body">
          <h3>{L.unitAr}</h3>
          <div className="en">{L.unitEn}</div>
          <div className="sub">{L.lessonAr}</div>
          <div className="en">{L.lessonEn}</div>
          <div className="chips">
            {L.skills.map(s => (
              <span key={s.ar} className="chip" style={{ color: s.color, background: s.soft }}>{s.ar}</span>
            ))}
          </div>
          <div className="lesson-foot">
            <Link to={to} className="btn btn-primary" style={{ padding: '10px 24px' }}>تابع الآن</Link>
            <div className="bar"><i style={{ width: L.pct + '%' }} /></div>
            <span className="pct">{L.pct}٪</span>
          </div>
        </div>
      </div>
    </>
  );
}

const TASK_LOOK = [
  { color: 'var(--teal)', soft: '#e0f4f8', ico: '/img/headphones.png' },
  { color: 'var(--orange)', soft: 'var(--orange-soft)', ico: '/img/mic.png' },
  { color: 'var(--pink)', soft: 'var(--pink-soft)', ico: '/img/pencil.png', pink: true },
];
/* مواعيد اليوم من التقويم — kind → شكل السطر */
const KIND_LOOK = {
  lesson:     { soft: 'var(--blue-soft)',   ico: '/img/book.png' },
  activity:   { soft: '#e0f4f8',            ico: '/img/target.png' },
  assignment: { soft: 'var(--orange-soft)', ico: '/img/clipboard.png' },
  exam:       { soft: 'var(--lav-soft)',    ico: '/img/medal.png' },
};
const EV_CHIP = { ongoing: 'جارية', upcoming: 'قادمة', waiting: 'جارية', completed: 'مكتملة', missed: 'مقفلة', open: 'جارية' };

function Tasks() {
  const tasks = (useHome().home?.today_tasks || []).map((t, i) => ({
    ...TASK_LOOK[i % 3], ar: t.title, en: t.type_label, d: t.description || (t.remaining_days != null ? `متبقٍ ${t.remaining_days} يوم${t.duration_minutes ? ` · ${t.duration_minutes} دقيقة` : ''}` : ''),
    done: t.completed_count, of: t.total_count, pct: Math.round(t.progress || 0), cta: t.status === 'not_started' ? 'ابدأ' : 'تابع',
    to: t.type === 'activity' ? '/activities' : '/assignments',
  }));
  /* نفس مصدر «جدول اليوم» في التقويم — دروس/تكاليف/اختبارات اليوم تظهر هنا أيضاً */
  const { data: C, loading: cLoading } = useApi(() => api.calendar({}), []);
  const titles = new Set(tasks.map(t => t.ar));
  const events = (C?.today_schedule || []).filter(e => !titles.has(e.title));
  return (
    <>
      <SecHead ico="/img/clipboard.png" ar="مهام اليوم" en="Today's Tasks" link="التقويم" to="/calendar" />
      {!tasks.length && !events.length && !cLoading && <Empty t="لا مهام اليوم" e="No tasks today" />}
      {events.map(e => {
        const K = KIND_LOOK[e.kind] || KIND_LOOK.activity;
        const to = calendarRoute(e.open_api);
        return (
          <div className="task" key={'ev-' + e.id}>
            <div className="ico" style={{ background: K.soft }}><img src={K.ico} alt="" /></div>
            <div className="body">
              <h4>{e.title}</h4>
              <div className="en">{e.kind_label || e.type_label || 'موعد اليوم'}</div>
              <div className="d">{[e.time && '⏰ ' + time12(e.time), e.teacher].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="prog" style={{ width: 'auto', textAlign: 'center' }}>
              <span className={'st-chip ' + (EV_CHIP[e.status] || 'قادمة')} style={e.color ? { color: e.color, background: e.color + '18' } : undefined}>{e.status_label}</span>
            </div>
            <div className="act">
              {to ? <Link to={to}><button className="btn-sm">افتح</button></Link>
                  : <Link to="/calendar"><button className="btn-sm">التفاصيل</button></Link>}
            </div>
          </div>
        );
      })}
      {tasks.map(t => (
        <div className="task" key={t.ar}>
          <div className="ico" style={{ background: t.soft }}><img src={t.ico} alt="" /></div>
          <div className="body">
            <h4>{t.ar}</h4>
            <div className="en" data-tr-en>{t.en}</div>
            <div className="d">{t.d}</div>
          </div>
          <div className="prog">
            <div className="lab">{!t.done ? 'لم تبدأ بعد' : `أنجزت ${t.done} من ${t.of}`}</div>
            <div className="bar thin"><i style={{ width: t.pct + '%', background: t.color }} /></div>
          </div>
          <div className="act">
            <Link to={t.to}><button className={'btn-sm' + (t.pink ? ' pink' : '')}>{t.cta}</button></Link>
          </div>
        </div>
      ))}
    </>
  );
}

/* نقطة العميل 19: نفس النسبة ونفس التسمية (سلم الإتقان من الباك اند) في الرئيسية ومهاراتي وتقاريري — ولا «0%» قبل وجود نتائج */
function MySkills() {
  const skillProgress = (useHome().home?.skills || [])
    .map(s => ({ skill: SKILL_KEY[s.name], has: s.score != null, pct: s.score != null ? Math.round(s.score) : 0, verdict: s.level?.label || 'لا توجد بيانات بعد',
      spark: (s.history || []).map(x => (typeof x === 'number' ? x : x.score ?? 0)), change: s.change || 0 }))
    .filter(s => s.skill && SKILLS[s.skill]);
  if (!skillProgress.length) return null;
  const weakest = [...skillProgress].filter(s => s.has).sort((a, b) => a.pct - b.pct)[0];
  const W = weakest ? SKILLS[weakest.skill] : null;
  return (
    <>
      <SecHead ico="/img/target2.png" ar="مهاراتي الأربع" en="My Four Skills" link="مركز المهارات" to="/skills" />
      {weakest && <Link to={'/skills?skill=' + weakest.skill} className="adaptive-strip" style={{ borderColor: W.color, marginBottom: 14 }}>
        <span className="tagA" style={{ background: W.color }}>🧭 مقترح لك اليوم</span>
        <div className="why">
          نشاط {W.ar} — لأنها مهارتك الأقل هذا الأسبوع ({weakest.pct}٪)، تدريب قصير يرفعها. <b style={{ color: W.color }}>ابدأ ←</b>
        </div>
      </Link>}
      <div className="home-skills">
        {skillProgress.map(sp => {
          const S = SKILLS[sp.skill];
          return (
            <Link to={'/skills?skill=' + sp.skill} className="home-skill" key={sp.skill} style={{ '--sc': S.color }}>
              <div className="hs-side">
                <div className="hs-head">
                  <img src={S.ico} alt="" />
                  <div>
                    <div className="t">{S.ar}</div>
                    <div className="e">{S.en}</div>
                  </div>
                </div>
                <Ring pct={sp.pct} size={96} stroke={10} color={S.color} track="var(--line2)">
                  <div style={{ color: S.color, fontWeight: 900, fontSize: 19, lineHeight: 1.1 }}>
                    {sp.has ? sp.pct + '%' : '—'}<div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--mute)' }}>{sp.verdict}</div>
                  </div>
                </Ring>
                <span className="go">تدرّب ←</span>
              </div>
              <div className="hs-chart">
                {(() => { const delta = sp.change; return (
                  <div className="hs-trend">
                    <span className="lbl">تفاعلك اليومي · آخر شهر</span>
                    <span className={'delta ' + (delta >= 0 ? 'up' : 'down')}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} نقطة</span>
                  </div>
                ); })()}
                <Sparkline data={sp.spark.length > 1 ? sp.spark : [sp.pct, sp.pct]} color={S.color} id={sp.skill} variant={SPARK_VARIANT[sp.skill] || 'wave'} />
                              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

const GAME_IMG = { memory_match: '/img/scene-cards.png', word_builder: '/img/needs-words.png', drag_drop: '/img/scene-market.png', puzzle: '/img/scene-story.png', speed_quiz: '/img/scene-discover.png', custom: '/img/scene-garden.png' };
function Games() {
  const games = (useHome().home?.games || []).slice(0, 4);
  if (!games.length) return null;
  return (
    <>
      <SecHead ico="/img/puzzle.png" ar="الألعاب التعليمية" en="Educational Games" link="كل الألعاب" to="/challenges" />
      <div className="games-grid">
        {games.map(g => (
          <Link to={'/play?game=' + g.id} className="game-card" key={g.id}>
            <img className="bg" loading="lazy" decoding="async" src={photoOnly(g.image) || GAME_IMG[g.game_type] || '/img/scene-cards.png'} alt="" />
            <div className="overlay">
              <div className="t">{g.title}</div>
              <div className="e">{g.game_type_label}</div>
            </div>
            <span className="play-btn">▶</span>
            {g.rating != null && <span className="rate">★ {g.rating}</span>}
          </Link>
        ))}
      </div>
    </>
  );
}

/* ملخص رحلتك — ودجت العميل: مستوى + XP + شارات + مدة، بجانب الرئيسية */
function JourneySummary() {
  const j = useHome().home?.journey_summary || {};
  const mins = j.total_study_minutes || 0;
  const rows = [
    { ic: '🎓', ar: 'مستواك',       en: 'Your Level',        v: j.level?.code || '—' },
    { ic: '⭐', ar: 'نقاط الخبرة',  en: 'Experience Points', v: `${j.xp ?? 0} / ${j.xp_target ?? 0} XP`, bar: j.xp_target ? Math.round((j.xp / j.xp_target) * 100) : 0 },
    { ic: '🏅', ar: 'الشارات',      en: 'Badges Earned',     v: String(j.badges_count ?? 0) },
    { ic: '⏱', ar: 'المدة الكلية', en: 'Total Study Time',  v: `${Math.floor(mins / 60)}h ${mins % 60}m` },
  ];
  return (
    <div className="side-card journey-sum">
      <div className="badges-head">
        <div>
          <h3>ملخص رحلتك</h3>
          <div className="en">Your Journey Summary</div>
        </div>
      </div>
      <div style={{ marginTop: 6 }}>
        {rows.map(r => (
          <div className="js-row" key={r.ar}>
            <span className="ic">{r.ic}</span>
            <div className="body">
              <div className="t">{r.ar}</div>
              <div className="e">{r.en}</div>
              {r.bar !== undefined && <div className="bar thin" style={{ marginTop: 6 }}><i style={{ width: r.bar + '%', background: 'var(--purple)' }} /></div>}
            </div>
            <span className="v">{r.v}</span>
          </div>
        ))}
      </div>
      <Link to="/reports" className="js-more">عرض التفاصيل · View Details ←</Link>
    </div>
  );
}

function SideColumn() {
  const h = useHome().home || {};
  const ch = h.daily_challenge;
  const note = h.teacher_note;
  const badges = (h.recent_badges || []).map(b => ({ ar: b.name ?? b.title, en: b.name_en ?? b.title_en ?? '', icon: b.icon, img: b.image }));
  return (
    <div className="col">
      <JourneySummary />
      <MyPlanCard side />
      {ch && <div className="side-card challenge">
        <div className="head">
          <img src="/img/target.png" alt="" />
          <div>
            <h3>تحدي اليوم</h3>
            <div className="en">Today's Challenge</div>
          </div>
        </div>
        <div className="goal">
          {ch.icon} {ch.title} — {ch.goal}
          <span className="en" style={{ fontSize: 11, opacity: 0.85 }}>{ch.goal_en}{ch.accuracy_percentage != null ? ` · دقتك ${ch.accuracy_percentage}٪` : ''}</span>
        </div>
        <div className="cnt" style={{ direction: 'ltr' }}>{ch.current} / {ch.target}</div>
        <div className="bar"><i style={{ width: Math.round(ch.progress_percentage ?? 0) + '%' }} /></div>
        <Link to="/challenges" className="btn">{ch.status === 'completed' ? `🎉 أكملته (+${ch.reward_points})` : ch.status === 'in_progress' ? 'تابع التحدي' : 'ابدأ التحدي'}</Link>
      </div>}

      {note && <div className="side-card note-card">
        <div className="note-head">
          <img src="/img/teacher.png" alt="" />
          <div>
            <h3>ملاحظة معلمتك</h3>
            <div className="en">Teacher's Note</div>
          </div>
        </div>
        <div className="note-body">
          {note.text ?? note.note ?? note.content ?? note}
        </div>
        <div className="note-sign">{note.teacher_name ?? note.teacher?.name}</div>
      </div>}

      {/* ابق على اطلاع — ودجت العميل: البومة تدعو لمتابعة الإشعارات */}
      <Link to="/notifications" className="side-card stay-informed">
        <span className="spark s1">✦</span>
        <span className="spark s2">🔔</span>
        <span className="spark s3">✧</span>
        <img src="/img/owl.png" alt="" className="owl" />
        <div className="t">ابقَ على اطلاع دائم!</div>
        <div className="d">لا تفوّت أي تحديث مهم.</div>
        <div className="e">Stay informed!<br />Don't miss any important updates.</div>
      </Link>

      <Pronunciation />
      <AccuracyDonut />

      <div className="side-card">
        <div className="badges-head">
          <div>
            <h3>شاراتك الأخيرة</h3>
            <div className="en">Recent Badges</div>
          </div>
          <Link to="/badges"><button className="btn-sm">عرض الكل</button></Link>
        </div>
        {!badges.length && <Empty t="لا شارات بعد" e="No badges yet" />}
        <div className="badges-grid">
          {badges.map(b => (
            <div className="badge-item" key={b.ar}>
              {b.img ? <img loading="lazy" decoding="async" src={b.img} alt="" /> : <span style={{ fontSize: 40, lineHeight: 1.3, display: 'block' }}>{b.icon || '🏅'}</span>}
              <div className="t">{b.ar}</div>
              <div className="e">{b.en}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* الرئيسية خمسة أقسام فقط (نقطة 24/38): التحية · «تابع» · مهام اليوم · مفردات اليوم · تحدي اليوم.
   المهارات في «مهاراتي»، الشارات في «الشارات»، الألعاب في «التحديات والألعاب»، الأرقام في «تقاريري». */
export default function Home() {
  return (
    <div className="page home-v3">
      <StatsBar />
      <Hero />
      <div className="container">
        <LiveQuizEntry />
        <Tasks />
        <DailyVocab />
        <DailyChallenge />
      </div>
    </div>
  );
}
