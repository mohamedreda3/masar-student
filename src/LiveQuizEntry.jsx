import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { liveQuiz } from './liveQuizApi.js';

/* بطاقة «انضم إلى اختبار مباشر» في الرئيسية — تبرز حين يكون لفصلي اختبار جارٍ الآن */
export default function LiveQuizEntry() {
  const [active, setActive] = useState([]);
  useEffect(() => {
    let alive = true;
    const load = () => liveQuiz.active().then((d) => alive && setActive(Array.isArray(d) ? d : [])).catch(() => {});
    load();
    const t = setInterval(load, 20000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const live = active[0];
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', margin: '0 0 18px', padding: '14px 18px', border: live ? '2px solid var(--coral, #f43f5e)' : undefined }}>
      <div style={{ fontSize: 30 }} aria-hidden>{live ? '🔴' : '🎯'}</div>
      <div style={{ flex: 1, minWidth: 180 }}>
        <div style={{ fontWeight: 900 }}>{live ? `اختبار مباشر جارٍ الآن: ${live.title}` : 'انضم إلى اختبار مباشر'}</div>
        <small data-tr-en style={{ opacity: .75 }}>{live ? 'A live quiz is running for your class' : 'Join live quiz'}</small>
      </div>
      <Link to={live ? `/live-quiz?code=${live.code}` : '/live-quiz'} className="btn btn-primary btn-col">
        <span>{live ? 'انضم الآن' : 'انضم'}</span><span className="sub" data-tr-en>Join</span>
      </Link>
    </div>
  );
}
