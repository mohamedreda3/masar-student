import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { StatsBar, Empty } from '../components.jsx';
import api from '../api/client.js';
import { useApi, useHome } from '../api/useApi.js';
import { winSound, clickSound } from '../sounds.js';
import { Icon } from '../icons.jsx';
import { Confetti } from './Result.jsx';

/* الشارات — GET /badges → { summary, earned, in_progress, not_started }
   الشارات يضيفها الأدمن، ويحصل عليها الطالب تلقائياً من إنجازاته أو من معلمه/مدرسته */

const TABS = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'earned', ar: 'حصلت عليها', en: 'Earned' },
  { key: 'in_progress', ar: 'قيد التقدم', en: 'In Progress' },
  { key: 'not_started', ar: 'لم تبدأ', en: 'Not Started' },
];
const SEEN_KEY = 'masar-badges-seen';
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/* صورة الشارة (أو إيموجي/أيقونة احتياطية) */
function BadgeImg({ b, size = 86, gray }) {
  const style = { width: size, height: size, objectFit: 'contain', margin: '0 auto', display: 'block', filter: gray ? 'grayscale(1)' : undefined, opacity: gray ? 0.55 : 1 };
  return b.image
    ? <img loading="lazy" decoding="async" src={b.image} alt="" style={style} />
    : <span style={{ ...style, fontSize: size * 0.62, lineHeight: size + 'px', textAlign: 'center' }}>{b.icon && !/\p{Extended_Pictographic}/u.test(b.icon) ? b.icon : <Icon n="badge" size={Math.round(size * 0.6)} />}</span>;
}

/* كيف أحصل عليها — description أو جملة من criteria_label + الهدف */
const howTo = (b) => b.description
  || (b.criteria_label ? `${b.criteria_label}${b.target_value != null ? ` ≥ ${b.target_value}${b.min_percentage != null || b.progress?.unit === '%' ? '%' : ''}` : ''}` : '')
  || 'بتكليف من معلمك';
const progressTxt = (p) => {
  if (!p) return '';
  const cur = p.current ?? 0, unit = p.unit || '';
  return `${cur}${unit} / ${p.target}${unit}${p.results_needed ? ` · ${p.results_count ?? 0} / ${p.results_needed} نتائج` : ''}`;
};
const SOURCE = { auto: 'تلقائياً حسب إنجازاتك', teacher: 'من معلمك', school: 'من مدرستك' };

/* نافذة تفاصيل الشارة — وتُستخدم للاحتفال أيضاً */
function BadgeModal({ b, celebrate, onClose }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return createPortal(
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={b.name}>
      {celebrate && <Confetti />}
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, textAlign: 'center' }}>
        <div className="modal-head">
          <div>
            <div className="t">{celebrate ? 'مبروك! شارة جديدة' : b.name}</div>
            <div className="e">{celebrate ? 'New badge earned!' : b.name_en}</div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>
        <div style={{ padding: '6px 10px 4px' }}>
          <BadgeImg b={b} size={130} gray={!b.is_earned} />
          <div style={{ fontWeight: 900, fontSize: 21, marginTop: 10 }}>{b.name}</div>
          {b.name_en && <div data-tr-en style={{ fontSize: 14, color: 'var(--en-ink, #374151)' }}>{b.name_en}</div>}
          <div style={{ fontSize: 14, color: 'var(--ink2)', marginTop: 10, lineHeight: 1.8 }}>{howTo(b)}</div>
          {b.description_en && <div data-tr-en style={{ fontSize: 14, color: 'var(--en-ink, #374151)', direction: 'ltr' }}>{b.description_en}</div>}
          <div className="unit-meta-chips" style={{ justifyContent: 'center', marginTop: 12 }}>
            {b.points_reward ? <span className="chip"><Icon n="star" size={14} /> +{b.points_reward} نقطة <small data-tr-en>points</small></span> : null}
            {b.is_earned && <span className="chip"><Icon n="calendar" size={14} /> {fmtDate(b.earned_at)}</span>}
            {b.is_earned && b.awarded_by_type && <span className="chip">{b.awarded_by_label || SOURCE[b.awarded_by_type]}{b.awarded_by_name ? ` · ${b.awarded_by_name}` : ''}</span>}
          </div>
          {!b.is_earned && b.progress && (
            <div style={{ marginTop: 14 }}>
              <div className="bar thin"><i style={{ width: (b.progress.percentage || 0) + '%', background: b.color || 'var(--brand)' }} /></div>
              <div style={{ fontSize: 14, color: 'var(--ink2)', marginTop: 6 }}>{progressTxt(b.progress)}</div>
            </div>
          )}
          {b.note && <div className="explain-box ok" style={{ marginTop: 14, textAlign: 'start' }}><div>«{b.note}»</div></div>}
        </div>
        <div className="modal-foot">
          {celebrate ? <button className="btn btn-primary" onClick={onClose}>رائع! <small data-tr-en>Great!</small></button> : <Link to="/path" className="link">واصل التعلّم لتجمع المزيد ←</Link>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function Badges() {
  const st = useHome().home?.stats || {};
  const { data: D, error, loading } = useApi(() => api.badges(), []);
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState(null);       // الشارة المفتوحة
  const [party, setParty] = useState(null);     // شارة للاحتفال

  const S = D?.summary || { earned: 0, in_progress: 0, total: 0 };
  const earned = D?.earned || [], wip = D?.in_progress || [], todo = D?.not_started || [];

  // احتفال: شارة earned_at أحدث من آخر زيارة (localStorage)
  useEffect(() => {
    if (!D) return;
    let seen = 0;
    try { seen = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { /* بلا تخزين */ }
    const fresh = earned.filter(b => b.earned_at && new Date(b.earned_at).getTime() > seen)
      .sort((a, b) => new Date(b.earned_at) - new Date(a.earned_at))[0];
    if (fresh && seen) { winSound(); setParty(fresh); }
    try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch { /* بلا تخزين */ }
  }, [D]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = (k) => tab === 'all' || tab === k;
  const pick = (b) => { clickSound(); setOpen(b); };

  const pctAll = S.total ? Math.round((S.earned / S.total) * 100) : 0;
  return (
    <div className="page calm-page">
      <StatsBar />
      <div className="container">
        <header className="calm-head">
          <span className="sec-ico"><Icon n="badge" size={22} /></span>
          <div className="calm-title">
            <h1>شاراتي</h1>
            <div className="calm-en" data-tr-en>My Badges</div>
          </div>
          <div className="calm-stats">
            <div><b>{S.earned}/{S.total}</b><span>شارة</span><small data-tr-en>Badges</small></div>
            <div><b>{(st.points ?? 0).toLocaleString('en')}</b><span>نقطة</span><small data-tr-en>Points</small></div>
            <div><b>{st.current_level ?? '—'}</b><span>المستوى</span><small data-tr-en>Level</small></div>
          </div>
        </header>
        <div className="calm-prog"><div className="bar thin"><i style={{ width: pctAll + '%' }} /></div><span>{pctAll}%</span></div>

        <div className="calm-tabs" role="tablist">
          {TABS.map(t => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : ''} onClick={() => { clickSound(); setTab(t.key); }}>
              <b>{t.ar} <em>{t.key === 'all' ? S.total : t.key === 'earned' ? earned.length : t.key === 'in_progress' ? wip.length : todo.length}</em></b>
              <small data-tr-en>{t.en}</small>
            </button>
          ))}
        </div>

        {error && <Empty t={error.message} e="Could not load badges" />}
        {!loading && !error && S.total === 0 && <Empty t="لا توجد شارات متاحة لك بعد" e="No badges available yet" d="ستظهر هنا الشارات التي تناسب مرحلتك فور إضافتها." />}

        {S.total > 0 && show('earned') && <section className="calm-sec">
          <h2 className="calm-h2">شارات حصلت عليها <small data-tr-en>Earned badges</small></h2>
          {!earned.length && <p className="calm-note">ابدأ أنشطتك لتحصل على أول شارة! <small data-tr-en>Start your activities to earn your first badge</small></p>}
          <div className="bdg-list">
            {earned.map(b => (
              <button type="button" className="bdg-row earned" key={b.id} onClick={() => pick(b)}>
                <BadgeImg b={b} size={48} />
                <span className="tx">
                  <b>{b.name}</b>
                  {b.name_en && <small data-tr-en>{b.name_en}</small>}
                  <span className="meta">{fmtDate(b.earned_at)}{b.points_reward ? ` · +${b.points_reward} نقطة` : ''}</span>
                </span>
              </button>
            ))}
          </div>
        </section>}

        {S.total > 0 && show('in_progress') && wip.length > 0 && <section className="calm-sec">
          <h2 className="calm-h2">قيد التقدم <small data-tr-en>In progress</small></h2>
          <div className="bdg-list">
            {wip.map(b => (
              <button type="button" className="bdg-row" key={b.id} onClick={() => pick(b)}>
                <BadgeImg b={b} size={48} gray />
                <span className="tx">
                  <b>{b.name}</b>
                  {b.name_en && <small data-tr-en>{b.name_en}</small>}
                  <span className="meta">{howTo(b)}</span>
                  <span className="bdg-bar"><span className="bar thin"><i style={{ width: (b.progress?.percentage ?? 0) + '%' }} /></span><em>{progressTxt(b.progress)}</em></span>
                </span>
              </button>
            ))}
          </div>
        </section>}

        {S.total > 0 && show('not_started') && todo.length > 0 && <section className="calm-sec">
          <h2 className="calm-h2">لم تبدأها بعد <small data-tr-en>Not started yet</small></h2>
          <div className="bdg-list">
            {todo.map(b => (
              <button type="button" className="bdg-row todo" key={b.id} title={howTo(b)} onClick={() => pick(b)}>
                <BadgeImg b={b} size={48} gray />
                <span className="tx">
                  <b>{b.name}</b>
                  {b.name_en && <small data-tr-en>{b.name_en}</small>}
                  <span className="meta">{howTo(b)}</span>
                </span>
                <Icon n="lock" size={16} className="bdg-lock" />
              </button>
            ))}
          </div>
        </section>}
      </div>
      {open && <BadgeModal b={open} onClose={() => setOpen(null)} />}
      {party && !open && <BadgeModal b={party} celebrate onClose={() => setParty(null)} />}
    </div>
  );
}
