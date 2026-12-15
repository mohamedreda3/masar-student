import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Logo, Empty } from '../components.jsx';
import api from '../api/client.js';
import { useApi, useHome, activityLink, usePageTitle } from '../api/useApi.js';
import { dingSound, winSound, clickSound, stopAudio } from '../sounds.js';
import { showToast } from '../toast.js';

import QuestionBody, { realImg, isAnswered } from '../QuestionBody.jsx';
import { Picture, SoundButton } from '../media.jsx';
import { GoalsIntro } from '../QuestionGoals.jsx';
import QMap from '../QMap.jsx';
import GamePlayer from '../games.jsx';
import TeacherReviewBox from '../TeacherReviewBox.jsx';

/* تشغيل نشاط من الباك اند داخل تصميم الاختبار القصير:
   أسئلة (mcq / tf / نصية) → submit · نطق (تسجيل لكل كلمة) → complete · بطاقات → complete */
function buildItems(A, only) {
  // «راجع الكلمات الباقية»: البطاقات التي اختار فيها «لم أعرفها بعد» فقط
  if (only?.length && A.flashcards?.length) return A.flashcards.filter(f => only.includes(String(f.id))).map(f => ({ kind: 'card', ...f }));
  const qs = (A.questions || []).map(q => ({ kind: 'question', ...q }));
  const ps = (A.pronunciations || []).map(p => ({ kind: 'pron', ...p }));
  const fs = (A.flashcards || []).map(f => ({ kind: 'card', ...f }));
  const gs = (A.games || []).map(g => ({ kind: 'game', ...g }));
  return [...qs, ...ps, ...fs, ...gs];
}

function FocusBar({ A, back }) {
  return (
    <div className="focus-bar">
      <div className="container in">
        <Logo h={50} />
        <div className="title">
          <div className="t">{A ? `${A.type_label} · ${A.title}` : '…'}</div>
          <div className="e">{A?.title_en}</div>
        </div>
        <Link to={back} className="focus-exit">خروج ⎋</Link>
      </div>
    </div>
  );
}

/* زر تسجيل صوت بالمايك — يعيد Blob */
function Recorder({ onDone, has }) {
  const [rec, setRec] = useState(null);
  const chunks = useRef([]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: false, echoCancellation: false, autoGainControl: true, channelCount: 1, sampleRate: 48000 } });
      const mr = new MediaRecorder(stream, { audioBitsPerSecond: 128000 });
      chunks.current = [];
      mr.ondataavailable = e => chunks.current.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        onDone(new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' }));
        setRec(null);
      };
      mr.start();
      setRec(mr);
    } catch {
      showToast('اسمح للمتصفح باستخدام الميكروفون لتسجيل صوتك', '🎙');
    }
  };
  return rec
    ? <button className="btn btn-primary" onClick={() => rec.stop()} style={{ background: 'var(--pink)' }}>⏹ إيقاف التسجيل</button>
    : <button className="btn btn-ghost" onClick={start}>{has ? '🎙 أعد التسجيل' : '🎙 سجّل صوتك'}</button>;
}

/* مصدر النشاط: مسار الطالب، أو تكليف من المعلم (يعمل حتى لو درسه مقفل في المسار) */
const sourceOf = (lessonId, activityId, viaActivities, assignment) => (viaActivities ? {
  get: () => api.aActivity(activityId, lessonId, assignment),
  start: () => api.aStartActivity(activityId, lessonId, assignment),
  submit: (a, t) => api.aSubmitActivity(activityId, lessonId, a, t, assignment),
  complete: (b) => api.aCompleteActivity(activityId, lessonId, b, assignment),
} : {
  get: () => api.activity(lessonId, activityId),
  start: () => api.startActivity(lessonId, activityId),
  submit: (a, t) => api.submitActivity(lessonId, activityId, a, t),
  complete: (b) => api.completeActivity(lessonId, activityId, b),
});

export default function ActivityRun({ lessonId, activityId, assignment, library }) {
  // تكليف أو مكتبة → مسارات /activities/:id (لا تُقفل)، وإلا مسار الطالب
  const src = sourceOf(lessonId, activityId, assignment || library, assignment);
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const reviewIds = (sp.get('cards') || '').split(',').filter(Boolean);   // مراجعة بطاقات محددة (لا تُسجَّل كمحاولة جديدة)
  const { reload: reloadHome } = useHome();
  const back = assignment ? '/assignment?id=' + assignment : library ? '/activities?tab=library' : '/path';
  const { data, error } = useApi(() => src.get(), [lessonId, activityId, assignment, library]);
  usePageTitle(data?.activity?.title, data?.activity?.type_label);
  const [i, setI] = useState(0);
  // إجابات لم تُسلَّم بعد تُحفظ على الجهاز — لا تضيع إذا خرج الطالب ورجع
  const draftKey = `ar-draft:${assignment || ''}:${lessonId || ''}:${activityId}`;
  const [answers, setAnswers] = useState(() => { try { return JSON.parse(localStorage.getItem(draftKey)) || {}; } catch { return {}; } });   // question_id → answer
  useEffect(() => { try { Object.keys(answers).length ? localStorage.setItem(draftKey, JSON.stringify(answers)) : localStorage.removeItem(draftKey); } catch { /* storage full / private */ } }, [answers, draftKey]);
  const [audios, setAudios] = useState({});     // pronunciation_id → Blob
  const [skipped, setSkipped] = useState({});   // pronunciation_id → تخطّاها الطالب (تُحتسب 0)
  const [busy, setBusy] = useState(false);
  const [intro, setIntro] = useState(true);    // بطاقة «في هذا النشاط ستتعلم» قبل أول خطوة
  const [flipped, setFlipped] = useState({});  // flashcard id → مقلوبة؟
  const [flags, setFlags] = useState({});      // أسئلة مُعلَّمة للمراجعة
  const [known, setKnown] = useState({});      // flashcard id → أعرفها؟
  const [gameRes, setGameRes] = useState({});  // game id → { score, max_score, mistakes, time_spent_seconds }
  const startedAt = useRef(Date.now());   // لحساب «الوقت المستغرق»

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { src.start().catch(() => {}); }, [lessonId, activityId, assignment]);

  const A = data?.activity;
  if (error) return (
    <div className="page" style={{ background: 'var(--wash)' }}>
      <FocusBar A={null} back={back} />
      <div className="container"><Empty t={(error.status === 403 ? '🔒 ' : '') + error.message} e={error.status === 403 ? 'Locked — finish the previous step first' : 'Could not load activity'} /></div>
    </div>
  );
  if (!A) return <div className="page" style={{ background: 'var(--wash)' }}><FocusBar A={null} back={back} /></div>;

  const items = buildItems(A, reviewIds);
  if (!items.length) return (
    <div className="page" style={{ background: 'var(--wash)' }}>
      <FocusBar A={A} back={back} />
      <div className="container"><Empty t="لا يوجد محتوى في هذا النشاط بعد" e="No content yet" /></div>
    </div>
  );

  const it = items[i];
  const last = i === items.length - 1;
  const ans = it.kind === 'question' ? answers[it.id] : undefined;
  const setAns = (v) => { clickSound(); setAnswers(a => ({ ...a, [it.id]: v })); };
  const canNext =
    it.kind === 'question' ? isAnswered(it, ans) :
    it.kind === 'pron' ? !!audios[it.id] || !!skipped[it.id] :
    it.kind === 'card' ? known[it.id] !== undefined :
    it.kind === 'game' ? !!gameRes[it.id] : true;
  const totalPts = (A.questions || []).reduce((s, q) => s + (q.points || 0), 0);

  const finish = async () => {
    setBusy(true);
    try {
      let pct = 100, reward = null, correct = null, nextStep = null, unitId = null, interventions = [], cards = null, teacherReviews = [];
      const sec0 = Math.round((Date.now() - startedAt.current) / 1000);
      if (reviewIds.length && A.flashcards?.length) {
        // مراجعة الكلمات الباقية: نتيجة على الجهاز فقط
        const list = items.filter(x => x.kind === 'card');
        const k = list.filter(c => known[c.id]).length;
        winSound();
        const base = activityLink(lessonId, activityId) + (assignment ? '&assignment=' + assignment : library ? '&library=1' : '');
        nav('/result', { state: { pct: list.length ? Math.round(k / list.length * 100) : 100, correct: `${k} من ${list.length}`, time: String(Math.floor(sec0 / 60)).padStart(2, '0') + ':' + String(sec0 % 60).padStart(2, '0'),
          next: '/lesson?id=' + lessonId, retry: base, cards: { known: k, total: list.length, unknown: list.filter(c => !known[c.id]).map(c => c.id), review: true } } });
        return;
      }
      if (A.questions?.length) {
        const r = await src.submit(A.questions.map(q => ({ question_id: q.id, answer: answers[q.id] ?? null })), Math.round((Date.now() - startedAt.current) / 1000));
        try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
        pct = Math.round(r.result?.percentage ?? 0);
        reward = r.reward;
        interventions = r.interventions || [];
        nextStep = r.next_step; unitId = r.lesson?.unit_id;
        correct = `${r.result?.correct_count ?? 0} من ${r.result?.questions_count ?? A.questions.length}`;
        // answers the teacher grades by hand → shown on the result (pending now, graded later)
        teacherReviews = Object.entries(r.teacher_reviews || {}).map(([qid, rv]) => ({ ...rv, question_id: Number(qid), question: A.questions.find(q => q.id === Number(qid))?.text || A.questions.find(q => q.id === Number(qid))?.question_text || null }));
      } else {
        let fd;
        if (A.flashcards?.length) fd = { flashcards: A.flashcards.map(c => ({ id: c.id, known: !!known[c.id] })) };
        if (A.games?.length) fd = { ...(fd || {}), games: A.games.map(g => ({ id: g.id, ...(gameRes[g.id] || { score: 0, max_score: 0, mistakes: 0, time_spent_seconds: 0 }) })) };
        if (A.pronunciations?.length) {
          fd = new FormData();
          fd.append('pronunciations', JSON.stringify(A.pronunciations.map(p => ({ id: p.id, ...(!audios[p.id] && skipped[p.id] ? { skipped: true } : {}) }))));
          A.pronunciations.filter(p => audios[p.id]).forEach(p => fd.append('audio_' + p.id, audios[p.id], `audio_${p.id}.${/mp4|m4a|aac/.test(audios[p.id]?.type || '') ? 'm4a' : /ogg/.test(audios[p.id]?.type || '') ? 'ogg' : /wav/.test(audios[p.id]?.type || '') ? 'wav' : 'webm'}`));
        }
        const r = await src.complete(fd);
        pct = Math.round(r?.result?.percentage ?? r?.percentage ?? 100);
        reward = r?.reward;
        nextStep = r?.next_step; unitId = r?.lesson?.unit_id;
        const known_n = A.flashcards?.filter(c => known[c.id]).length;
        const n = A.pronunciations?.length || A.flashcards?.length || 0;
        if (A.flashcards?.length) { correct = known_n + ' من ' + n; cards = { known: known_n, total: n, unknown: A.flashcards.filter(c => !known[c.id]).map(c => c.id) }; }
        else if (n) correct = `${n} من ${n}`;
      }
      winSound();
      reloadHome();
      const sec = Math.round((Date.now() - startedAt.current) / 1000);
      const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      // روابط أزرار النتيجة: النشاط التالي من next_step، وإعادة نفس النشاط
      const na = nextStep?.activity, nl = nextStep?.lesson;
      const next = assignment || library ? back : na && nl ? activityLink(nl.id, na.activity_id) : '/unit?id=' + (nextStep?.unit?.id || unitId || data.unit?.id || '');
      const retry = activityLink(lessonId, activityId) + (assignment ? '&assignment=' + assignment : library ? '&library=1' : '');
      // inside a teacher task: back to the task to submit it (the task decides on retries — no retry / practice here)
      nav('/result', { state: { pct, reward, correct, time, next, retry: assignment ? null : retry, inTask: !!assignment, interventions, cards, lessonId, teacherReviews } });
    } catch (ex) {
      showToast(ex.message, '⚠️');
      setBusy(false);
    }
  };
  // البطاقات: بعد «أعرفها/لم أعرفها» انتقل للبطاقة التالية تلقائياً (الأخيرة تنتظر «إنهاء»)
  const autoNext = () => { if (!last) setTimeout(() => setI(x => x + 1), 350); };
  // "Next" moves on even without an answer (the student can look at every question first); finishing needs the last one answered
  const next = () => {
    if (busy) return;
    if (last) return canNext ? finish() : null;
    dingSound();
    setI(i + 1);
  };

  return (
    <div className="page lp-page">
      <FocusBar A={A} back={back} />
      <div className="container ar-wrap">
        {/* رأس النشاط: العنوان + التعليمات الصوتية + التقدم */}
        <div className="ar-head">
          <div className="lp-hero-bg" aria-hidden="true"><i /><i /><i /></div>
          {realImg(A.thumbnail) && <div className="ar-thumb"><Picture src={realImg(A.thumbnail)} alt={A.title} zoom={false} /></div>}
          <div className="ar-head-main">
            <span className="ar-type">{A.type_label}</span>
            <h1>{A.title}</h1>
            {A.title_en && <div className="ar-en">{A.title_en}</div>}
            {/* البطاقتان جنب بعض: التعليمات الصوتية + الخطوة والنقاط */}
            <div className="ar-head-cards">
              {A.voice && (
                <div className="ar-voice">
                  <SoundButton src={A.voice} size="md" label="تعليمات النشاط" />
                  <span>اسمع التعليمات <small>Listen to the instructions</small></span>
                </div>
              )}
              <div className="ar-score">
                <b>{i + 1}<small>/{items.length}</small></b>
                <span>{it.kind === 'question' ? 'السؤال' : 'الخطوة'}</span>
                <em>⭐ {it.kind === 'question' ? `${it.points} من ${totalPts}` : `${A.points} نقطة`}</em>
              </div>
            </div>
          </div>
          <div className="ar-bar"><i style={{ width: ((i + (canNext ? 1 : 0)) / items.length) * 100 + '%' }} /></div>
        </div>

        {items.length > 1 && items.every(x => x.kind === 'question') && (
          <QMap
            cells={items.map(x => ({ answered: isAnswered(x, answers[x.id]), flagged: !!flags[x.id] }))}
            current={i} onJump={setI}
            onFlag={(k) => setFlags(f => ({ ...f, [items[k].id]: !f[items[k].id] }))}
          />
        )}

        {i === 0 && intro && <GoalsIntro questions={A.questions || []} onStart={() => setIntro(false)} />}

        <div className={'lp-qcard ar-card' + (items.length === 1 ? ' solo' : '')} key={it.id}>
          {/* خطوة واحدة فقط: لا نكرر «لعبة 1» — رأس النشاط فوق يكفي */}
          {items.length === 1 ? (it.hint && <div className="ar-solo-hint"><button className="ar-hint" onClick={() => showToast(it.hint, '💡')}>💡 تلميح</button></div>) : <div className="lp-qcard-head">
            <span className="lp-qlabel">{it.kind === 'question' ? 'سؤال' : it.kind === 'card' ? 'بطاقة' : it.kind === 'pron' ? 'نطق' : it.kind === 'game' ? 'لعبة' : 'خطوة'}</span>
            <span className="n">{i + 1}</span>
            {it.hint && <button className="ar-hint" onClick={() => showToast(it.hint, '💡')}>💡 تلميح</button>}
          </div>}
          <div className="lp-qbody">

          {it.kind === 'question' && (
            <>
              <QuestionBody q={it} value={ans} onChange={(v) => setAnswers(a => ({ ...a, [it.id]: v }))} />
              {/* graded by the teacher inside this activity (GET activity → activity.teacher_reviews) */}
              <TeacherReviewBox rv={A.teacher_reviews?.[it.id]} />
            </>
          )}

          {it.kind === 'pron' && (
            <div className={'ar-pron' + (it.reference_image ? '' : ' noimg')}>
              {it.reference_image && <div className="ar-pron-img"><Picture src={it.reference_image} alt={it.text || 'صورة الكلمة'} /></div>}
              <div className="ar-pron-body">
                <div className="q-title">{it.text}</div>
                {(it.text_en || it.phonetic) && <div className="q-en">{it.text_en}{it.text_en && it.phonetic ? ' · ' : ''}{it.phonetic && <span dir="ltr">/{it.phonetic}/</span>}</div>}
                {it.reference_audio && (
                  <div className="ar-pron-step"><span className="n">1</span><SoundButton src={it.reference_audio} size="lg" label={it.text} /><span>اسمع النطق الصحيح</span></div>
                )}
                <div className="ar-pron-step"><span className="n">{it.reference_audio ? 2 : 1}</span>
                  <Recorder has={!!audios[it.id]} onDone={(b) => { dingSound(); setSkipped(x => ({ ...x, [it.id]: false })); setAudios(a => ({ ...a, [it.id]: b })); }} />
                  {audios[it.id] && <button className="btn btn-ghost" onClick={() => new Audio(URL.createObjectURL(audios[it.id])).play()}>🔊 استمع لتسجيلك</button>}
                  {!audios[it.id] && !skipped[it.id] && <button className="btn btn-ghost" onClick={() => { clickSound(); setSkipped(x => ({ ...x, [it.id]: true })); if (!last) setI(x => x + 1); }}>تخطَّ <small dir="ltr" data-tr-en>Skip</small></button>}
                </div>
              </div>
            </div>
          )}

          {it.kind === 'game' && <GamePlayer key={it.id} game={it} hideTitle={items.length === 1} onDone={(r) => setGameRes(g => ({ ...g, [it.id]: r }))} />}

          {it.kind === 'card' && (
            <>
              {/* بطاقة فلاش حقيقية: اضغط عليها لتنقلب (وجه = الكلمة، ظهر = المعنى) */}
              <div className={"fcard" + (flipped[it.id] ? " flipped" : "")} key={it.id} role="button" tabIndex={0}
                aria-label={flipped[it.id] ? "اضغط لرؤية الكلمة" : "اضغط لرؤية المعنى"}
                onClick={() => { clickSound(); stopAudio(); setFlipped(f => ({ ...f, [it.id]: !f[it.id] })); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlipped(f => ({ ...f, [it.id]: !f[it.id] })); } }}>
                <div className="fcard-in">
                  <div className="fcard-face front">
                    <span className="fcard-tag">الكلمة · Word</span>
                    {it.front_image && <div className="fcard-stage"><Picture src={it.front_image} alt={it.front_text || 'صورة'} zoom={false} /></div>}
                    <div className="fcard-body">
                      <SoundButton src={it.front_audio} size="sm" label={it.front_text} className="fcard-snd" />
                      <div className="w">{it.front_text}</div>
                      {it.front_text_en && <div className="e">{it.front_text_en}</div>}
                    </div>
                    <span className="fcard-hint">👆 اِضْغَطْ لِتَقْلِبَ الْبِطَاقَةَ <small dir="ltr" data-tr-en>Tap to flip the card</small></span>
                  </div>
                  <div className="fcard-face back">
                    <span className="fcard-tag">المعنى · Meaning</span>
                    {it.back_image && <div className="fcard-stage"><Picture src={it.back_image} alt={it.back_text || 'صورة'} zoom={false} /></div>}
                    <div className="fcard-body">
                      <SoundButton src={it.back_audio} size="sm" label={it.back_text} className="fcard-snd" />
                      <div className="w">{it.back_text}</div>
                      {it.back_text_en && it.back_text_en !== it.front_text_en && <div className="e">{it.back_text_en}</div>}
                      {(it.example_text || it.example_text_en) && (
                        <div className="fcard-example" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
                          <span style={{ fontSize: 10, opacity: .7, fontWeight: 700 }}>مثال <span data-tr-en dir="ltr">Example</span></span>
                          {it.example_text && <div style={{ fontWeight: 700 }}>{it.example_text}</div>}
                          {it.example_text_en && <div data-tr-en dir="ltr" style={{ fontSize: 11, opacity: .75 }}>{it.example_text_en}</div>}
                        </div>
                      )}
                    </div>
                    <span className="fcard-hint">👆 اضغط للعودة للكلمة <small dir="ltr" data-tr-en>Tap to go back to the word</small></span>
                  </div>
                </div>
              </div>
              <div className="fcard-dots">{A.flashcards.map(c => <i key={c.id} className={c.id === it.id ? "on" : known[c.id] === true ? "ok" : known[c.id] === false ? "no" : ""} />)}</div>
              {/* تقييم الطالب لنفسه — يُرسل للباك اند: flashcards: [{ id, known }] */}
              <div className="fc-rate">
                <button className={'fc-yes' + (known[it.id] === true ? ' on' : '')} onClick={() => { dingSound(); setKnown(k => ({ ...k, [it.id]: true })); autoNext(); }}>
                  <span className="key">✓</span>أَعْرِفُهَا <small dir="ltr" data-tr-en>I know it</small>
                </button>
                <button className={'fc-no' + (known[it.id] === false ? ' on' : '')} onClick={() => { clickSound(); setKnown(k => ({ ...k, [it.id]: false })); autoNext(); }}>
                  <span className="key">✗</span>أَحْتَاجُ إِلَى تَدْرِيبٍ <small dir="ltr" data-tr-en>I need more practice</small>
                </button>
              </div>
            </>
          )}

          </div>
        </div>
        <div className="lp-quiz-nav ar-nav">
          <button className="lp-qbtn" disabled={i === 0} onClick={() => { clickSound(); setI(i - 1); }}>→ السابق</button>
          <div className="lp-mini">
            {items.slice(Math.max(0, i - 3), Math.max(0, i - 3) + 7).map((x, k) => <i key={k} className={Math.max(0, i - 3) + k === i ? 'on' : ''} />)}
          </div>
          <button className={'lp-qbtn ' + (last ? 'submit' : 'primary')} onClick={next} style={{ opacity: (canNext || !last) && !busy ? 1 : 0.5 }}>
            {busy ? '…' : last ? 'إنهاء وعرض النتيجة ✓' : 'التالي ←'}
          </button>
        </div>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
