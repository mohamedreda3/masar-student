import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QuestionBody, { isAnswered } from '../QuestionBody.jsx';
import { liveQuiz } from '../liveQuizApi.js';
import { clickSound } from '../sounds.js';

/* اختبار مباشر للفصل | Live class quiz
   #/live-quiz            → إدخال رمز الانضمام (+ اختبارات فصلي الجارية)
   #/live-quiz?code=123456 → انضمام مباشر (رابط QR من شاشة المعلم)
   #/live-quiz?id=7       → اللعب: السؤال الحالي + المؤقت، إجابة فورية التصحيح، ترتيبي ولوحة المتصدرين.
   استطلاع الحالة كل 1.5 ث (?since=version → { unchanged }) — بلا websockets. */

const box = { maxWidth: 760, margin: '0 auto', padding: '18px 16px 40px' };
const center = { textAlign: 'center' };
const Bi = ({ ar, en, big }) => (
  <div style={center}>
    <div style={{ fontWeight: 900, fontSize: big ? 26 : 18 }}>{ar}</div>
    {en && <small data-tr-en style={{ opacity: .7 }}>{en}</small>}
  </div>
);

/* نص الإجابة الصحيحة بعد إغلاق السؤال */
function correctText(q, c) {
  if (!q || !c) return '';
  if (q.type === 'tf') return c.value === 'true' ? 'صح' : 'خطأ';
  if (c.option_ids) return (q.options || []).filter(o => c.option_ids.map(String).includes(String(o.id))).map(o => o.text).join('، ');
  if (c.order) { const m = new Map((q.items || []).map(i => [i.id, i.text])); return c.order.map(id => m.get(id)).join(' ← '); }
  if (c.pairs) {
    const r = new Map((q.right_items || []).map(i => [i.id, i.text])), l = new Map((q.left_items || []).map(i => [i.id, i.text]));
    return c.pairs.map(p => `${r.get(p.right_id)} = ${l.get(p.left_id)}`).join(' · ');
  }
  if (c.answers) return c.answers.join(' / ');
  return '';
}

function Board({ rows, meId }) {
  return (
    <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
      {rows.map(r => (
        <div key={r.student_id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', margin: 0, fontWeight: 800, outline: r.student_id === meId ? '2px solid var(--green, #22c55e)' : undefined }}>
          <span style={{ width: 30, textAlign: 'center' }}>{r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank}</span>
          <span style={{ flex: 1 }}>{r.name}</span>
          <span>{r.score}</span>
        </div>
      ))}
    </div>
  );
}

function Join() {
  const [qs, setQs] = useSearchParams();
  const [code, setCode] = useState(qs.get('code') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState([]);
  const tried = useRef(false);
  const join = async (c = code) => {
    setError(''); setBusy(true);
    try {
      const { session_id } = await liveQuiz.join(c);
      setQs({ id: String(session_id) }, { replace: true });
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  useEffect(() => {
    liveQuiz.active().then(d => setActive(Array.isArray(d) ? d : [])).catch(() => {});
    if (qs.get('code') && !tried.current) { tried.current = true; join(qs.get('code')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div style={box}>
      <div className="card" style={{ padding: 24, ...center }}>
        <div style={{ fontSize: 44 }} aria-hidden>🎯</div>
        <Bi big ar="انضم إلى اختبار مباشر" en="Join live quiz" />
        <p style={{ opacity: .8, margin: '10px 0 16px' }}>اكتب الرمز الظاهر على شاشة الفصل<br /><small data-tr-en>Type the code shown on the class screen</small></p>
        <input
          inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" value={code} aria-label="رمز الانضمام"
          onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onKeyDown={e => e.key === 'Enter' && code.length === 6 && join()}
          style={{ fontSize: 34, letterSpacing: 10, textAlign: 'center', width: '100%', maxWidth: 300, padding: '10px 12px', borderRadius: 16, border: '2px solid #cbd5e1', fontWeight: 900 }}
        />
        {error && <div style={{ color: '#e11d48', marginTop: 10, fontWeight: 700 }}>{error}</div>}
        <div style={{ marginTop: 16 }}>
          <button className="btn btn-primary btn-col" disabled={busy || code.length !== 6} onClick={() => join()}>
            <span>{busy ? 'جارٍ الانضمام…' : 'انضم'}</span><span className="sub" data-tr-en>Join</span>
          </button>
        </div>
      </div>
      {active.length > 0 && (
        <div className="card" style={{ padding: 18, marginTop: 14 }}>
          <Bi ar="اختبارات فصلك الجارية الآن" en="Live now in your class" />
          {active.map(a => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <span style={{ flex: 1, fontWeight: 800 }}>🔴 {a.title}</span>
              <button className="btn btn-primary" onClick={() => join(a.code)} disabled={busy}>انضم</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Play({ id }) {
  const [st, setSt] = useState(null);
  const [error, setError] = useState('');
  const [value, setValue] = useState(undefined);
  const [sent, setSent] = useState(null); // { index, is_correct, points }
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  const version = useRef(null);
  const offset = useRef(0);
  const index = st?.session?.current_index;

  useEffect(() => {
    let alive = true, t;
    const poll = async () => {
      try {
        const d = await liveQuiz.state(id, version.current);
        if (!alive) return;
        if (d?.server_now) offset.current = d.server_now - Date.now();
        if (d && !d.unchanged) { version.current = d.version; setSt(d); }
        setError('');
      } catch (e) {
        if (alive) setError(e.message);
        if (e.status === 403 || e.status === 404) return; // ليس مشاركاً / غير موجود
      }
      if (alive) t = setTimeout(poll, document.hidden ? 4000 : 1500);
    };
    poll();
    const tick = setInterval(() => force(n => n + 1), 300);
    return () => { alive = false; clearTimeout(t); clearInterval(tick); };
  }, [id]);
  // سؤال جديد → إجابة فارغة
  useEffect(() => { setValue(undefined); }, [index]);

  const s = st?.session;
  const status = s?.status;
  const remaining = status === 'question' && st.question_ends_at ? Math.max(0, st.question_ends_at - (Date.now() + offset.current)) : null;
  const secs = remaining !== null ? Math.ceil(remaining / 1000) : null;
  const mine = st?.my_answer || (sent && sent.index === index ? { submitted: true } : null);
  const feedback = sent && sent.index === index ? sent : st?.my_answer?.is_correct != null ? { is_correct: st.my_answer.is_correct, points: st.my_answer.points } : null;

  const submit = async () => {
    if (busy) return;
    clickSound?.();
    setBusy(true);
    try {
      const r = await liveQuiz.answer(id, index, value);
      setSent({ index, ...r });
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!st) return <div style={{ ...box, ...center }}>{error ? <><p style={{ color: '#e11d48', fontWeight: 800 }}>{error}</p><Link to="/live-quiz" className="btn">رجوع</Link></> : 'جارٍ التحميل…'}</div>;

  const Head = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, fontWeight: 900 }}>{s.title}</div>
      {status !== 'lobby' && status !== 'ended' && <span className="chip">سؤال {index + 1} / {s.questions_count}</span>}
      {st.me && <span className="chip">⭐ {st.me.score} · المركز {st.me.rank}</span>}
      {secs !== null && <span className="chip" style={{ background: secs <= 5 ? '#fecdd3' : undefined, fontWeight: 900 }}>⏱ {secs}</span>}
    </div>
  );

  return (
    <div style={box}>
      {Head}
      {error && <div style={{ color: '#e11d48', fontWeight: 700, marginBottom: 8, ...center }}>{error}</div>}

      {status === 'lobby' && (
        <div className="card" style={{ padding: 28, ...center }}>
          <div style={{ fontSize: 44 }} aria-hidden>⏳</div>
          <Bi big ar="انضممت! بانتظار أن يبدأ المعلم" en="You're in! Waiting for the teacher to start" />
        </div>
      )}

      {status === 'question' && st.question && (
        mine ? (
          <div className="card" style={{ padding: 28, ...center }}>
            {feedback ? (
              <>
                <div style={{ fontSize: 54 }} aria-hidden>{feedback.is_correct ? '✅' : '❌'}</div>
                <Bi big ar={feedback.is_correct ? `إجابة صحيحة! +${feedback.points}` : 'إجابة غير صحيحة'} en={feedback.is_correct ? `Correct! +${feedback.points}` : 'Not correct'} />
              </>
            ) : <Bi big ar="تم إرسال إجابتك" en="Answer sent" />}
            <p style={{ opacity: .75, marginTop: 10 }}>بانتظار بقية الطلاب…<br /><small data-tr-en>Waiting for the others…</small></p>
          </div>
        ) : (
          <div className="lp-qcard ar-card solo">
            <div className="lp-qbody">
              <QuestionBody q={st.question} value={value} onChange={setValue} timed readOnly={secs === 0} />
            </div>
            <div style={{ ...center, padding: '8px 0 16px' }}>
              <button className="btn btn-primary btn-col" disabled={busy || secs === 0 || !isAnswered(st.question, value)} onClick={submit}>
                <span>{busy ? 'جارٍ الإرسال…' : 'أرسل الإجابة'}</span><span className="sub" data-tr-en>Submit</span>
              </button>
            </div>
          </div>
        )
      )}

      {status === 'reveal' && (
        <div className="card" style={{ padding: 24, ...center }}>
          {st.my_answer ? (
            <>
              <div style={{ fontSize: 54 }} aria-hidden>{st.my_answer.is_correct ? '✅' : '❌'}</div>
              <Bi big ar={st.my_answer.is_correct ? `أحسنت! +${st.my_answer.points}` : 'إجابة غير صحيحة'} en={st.my_answer.is_correct ? `Well done! +${st.my_answer.points}` : 'Not correct'} />
            </>
          ) : <Bi big ar="انتهى الوقت ولم تُجب" en="Time's up — no answer" />}
          {correctText(st.question, st.correct) && (
            <p style={{ marginTop: 14, fontWeight: 800 }}>الإجابة الصحيحة: <span style={{ color: '#059669' }}>{correctText(st.question, st.correct)}</span><br /><small data-tr-en style={{ fontWeight: 400 }}>Correct answer</small></p>
          )}
          {st.me && <p style={{ marginTop: 8 }}>ترتيبك الآن: <b>{st.me.rank}</b> من {st.me.of} · نقاطك <b>{st.me.score}</b><br /><small data-tr-en>Your rank now</small></p>}
        </div>
      )}

      {(status === 'leaderboard' || status === 'ended') && (
        <div className="card" style={{ padding: 22 }}>
          <Bi big ar={status === 'ended' ? 'انتهى الاختبار 🎉' : 'لوحة المتصدرين 🏆'} en={status === 'ended' ? 'Quiz over' : 'Leaderboard'} />
          {st.me && (
            <p style={{ ...center, marginTop: 10, fontSize: 18 }}>
              مركزك <b>{st.me.rank}</b> من {st.me.of} · <b>{st.me.score}</b> نقطة · {st.me.correct_count} / {s.questions_count} صحيحة
              <br /><small data-tr-en>Your rank · points · correct</small>
            </p>
          )}
          <Board rows={st.leaderboard} meId={st.me?.student_id} />
          {status === 'ended' && <div style={{ ...center, marginTop: 16 }}><Link to="/" className="btn btn-primary btn-col"><span>الرئيسية</span><span className="sub" data-tr-en>Home</span></Link></div>}
        </div>
      )}
    </div>
  );
}

export default function LiveQuiz() {
  const [qs] = useSearchParams();
  const id = qs.get('id');
  return <div className="page">{id ? <Play key={id} id={id} /> : <Join />}</div>;
}
