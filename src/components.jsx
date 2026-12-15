import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { nav } from './data.js';
import { useHome } from './api/useApi.js';
import { logout } from './api/client.js';
import { Icon } from './icons.jsx';

/* شعار «مسار العربية» الرسمي — SVG العميل داخل لوحة بيضاء */
export function Logo({ h = 60 }) {
  return (
    <Link to="/" className="logo-plate" style={{ height: h }}>
      <img src="/img/logo-masar.svg" alt="مسار العربية — مسارك نحو إتقان العربية" />
    </Link>
  );
}

export function TopBar() {
  const [open, setOpen] = useState(false);
  const H = useHome().home;
  const me = H?.student;
  const st = H?.stats || {};
  const { pathname } = useLocation();
  return (
    <header className="topbar">
      <div className="container topbar-in">
        <Logo />
        <button className="nav-toggle" onClick={() => setOpen(o => !o)} aria-label="القائمة — Menu"><Icon n="more" /><span className="nt-l">القائمة<small data-tr-en>Menu</small></span></button>
        <nav className={'nav' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
          {nav.map(item => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"}
              className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}> 
              <span className="ico" aria-hidden="true"><Icon n={item.ico} size={20} /></span>
              <span className="ar">{item.ar}</span>
              <span className="en" data-tr-en>{item.en}</span>
            </NavLink>
          ))}
        </nav>
        <div className="top-user">
          {/* ملخص سريع ظاهر في كل الصفحات (الشريط الكامل في الرئيسية فقط) */}
          {pathname !== '/' && <div className="top-mini">
            <Link to="/notifications" title="التنبيهات" className="tm"><Icon n="bell" size={18} /><b>{st.notifications_count ?? 0}</b><span className="tm-l">التنبيهات<small data-tr-en>Alerts</small></span>{(st.notifications_count ?? 0) > 0 && <i className="tm-dot" />}</Link>
            <Link to="/challenges" title="أيام متتالية" className="tm"><Icon n="flame" size={18} /><b>{st.streak_days ?? 0}</b><span className="tm-l">أيام متتالية<small data-tr-en>Streak</small></span></Link>
            <Link to="/badges" title="النقاط" className="tm"><Icon n="star" size={18} /><b>{(st.points ?? 0).toLocaleString('en')}</b><span className="tm-l">النقاط<small data-tr-en>Points</small></span></Link>
          </div>}
          <button className="top-exit" title="تسجيل الخروج — Log out" onClick={logout}><Icon n="logout" size={18} /><span className="te-l">خروج<small data-tr-en>Log out</small></span></button>
          <div className="top-name">
            <div className="ar">{me?.name}</div>
            <div className="en" data-tr-en>{me?.performance_level?.label_en ? me.performance_level.label_en + ' · Student' : 'Student'}</div>
          </div>
          <div className="avatar">
            <img src={me?.user_image || '/img/logo-masar.svg'} alt="" />
            <span className="dot" />
          </div>
        </div>
      </div>
    </header>
  );
}

export function StatsBar() {
  const { pathname } = useLocation();
  const h = useHome().home;
  if (pathname !== '/') return null; // الشريط الكامل في الرئيسية فقط — باقي الصفحات: الملخص في الشريط العلوي
  const st = h?.stats || {};
  const first = h?.student?.name?.split(' ')[0] || '';
  const lvl = st.current_level?.name ?? st.current_level ?? '—';
  const nextLvl = st.next_level?.name ?? st.next_level;
  const student = { first, notifications: st.notifications_count ?? 0, streak: st.streak_days ?? 0, points: (st.points ?? 0).toLocaleString('en'), level: lvl, nextLevel: nextLvl ?? '—', levelPct: Math.round(st.next_level_progress ?? 0) };
  return (
    <div className="container">
      <div className="statsbar">
        <div className="hello">
          <div className="h">مرحباً {student.first}</div>
          <div className="e" data-tr-en>Welcome back</div>
          <div className="q">جاهز لمتابعة رحلتك اليوم؟</div>
        </div>
        <Link to="/notifications" className="stat" title="افتح الإشعارات">
          <div className="ico">
            <Icon n="bell" size={26} />
            <span className="badge">{student.notifications}</span>
          </div>
          <div>
            <div className="num">{student.notifications}</div>
            <div className="lab">التنبيهات</div>
            <div className="en" data-tr-en>Notifications</div>
          </div>
        </Link>
        <Link to="/challenges" className="stat" title="تحدي الاستمرارية">
          <div className="ico"><Icon n="flame" size={26} /></div>
          <div>
            <div className="num">{student.streak}</div>
            <div className="lab">أيام متتالية</div>
            <div className="en" data-tr-en>Day Streak</div>
          </div>
        </Link>
        <Link to="/badges" className="stat" title="متجر المكافآت">
          <div className="ico"><Icon n="star" size={26} /></div>
          <div>
            <div className="num">{student.points}</div>
            <div className="lab">النقاط</div>
            <div className="en" data-tr-en>Points</div>
          </div>
        </Link>
        <Link to="/reports" className="stat" title="تقدمي">
          <div className="ico"><Icon n="level" size={26} /></div>
          <div>
            <div className="num">{student.level}</div>
            <div className="lab">المستوى الحالي</div>
            <div className="en" data-tr-en>Current Level</div>
          </div>
        </Link>
        <Link to="/reports" className="level-progress" title="تقدمي">
          <div className="row">
            <span>نحو المستوى {student.nextLevel}</span>
          </div>
          <div className="bar"><i style={{ width: student.levelPct + '%' }} /></div>
          <div className="pct">أنجزت <span dir="ltr">{student.levelPct}%</span><span className="en" data-tr-en>{student.levelPct}% complete</span></div>
        </Link>
      </div>
    </div>
  );
}

export function Ring({ pct, size = 92, stroke = 9, color = '#1d6fe0', track = '#e5e7eb', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <div className="val">{children ?? pct + '%'}</div>
    </div>
  );
}

/* أين أنا: مساري ‹ المستوى ‹ الوحدة ‹ الدرس — items: [{ label, to? }]، الأخير هو الصفحة الحالية */
export function Crumbs({ items }) {
  return (
    <nav aria-label="breadcrumb" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '18px 0 0', fontSize: 14, fontWeight: 700 }}>
      {items.filter(i => i.label).map((it, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {i > 0 && <span style={{ color: 'var(--mute)' }}>‹</span>}
          {it.to
            ? <Link to={it.to} style={{ color: 'var(--mute)', textDecoration: 'none' }}>{it.label}</Link>
            : <span style={{ color: 'var(--brand)' }}>{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/* صور العناوين القديمة (ثلاثية الأبعاد) → أيقونة مسطّحة واحدة بلون مسار (نقطة 29) */
const SEC_ICO = { book: 'book', target: 'target', target2: 'target', clipboard: 'tasks', flashcards: 'words', speech: 'words', flame: 'flame', medal: 'badge', star: 'star', shield: 'level', bulb: 'star', bell: 'bell', puzzle: 'games', gamepad: 'games', gamepad2: 'games', calendar: 'calendar', teacher: 'words', mic: 'words', headphones: 'play', pencil: 'activities', trophy: 'badge', points: 'star' };
export function SecHead({ ico, ar, en, link, to, onLink }) {
  return (
    <div className="sec-head">
      <div className="sec-title">
        {ico && <span className="ico sec-ico"><Icon n={SEC_ICO[String(ico).replace(/^.*\/|\.\w+$/g, '')] || 'star'} size={20} /></span>}
        <span className="sec-tx"><span>{ar}</span>{en && <small className="sec-en" data-tr-en>{en}</small>}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        {link && to && <Link className="link" to={to}>{link}</Link>}
        {link && !to && onLink && <a className="link" href="#!" onClick={(e) => { e.preventDefault(); onLink(); }}>{link}</a>}
        {link && !to && !onLink && <a className="link" href="#!">{link}</a>}
      </div>
    </div>
  );
}

/* الحالة الفارغة — البومة بدل الفراغ الصامت */
export function Empty({ t, e, d }) {
  return (
    <div className="empty-state">
      <img src="/img/owl.png" alt="" />
      <div className="t">{t}</div>
      <div className="e">{e}</div>
      {d && <div className="d">{d}</div>}
    </div>
  );
}

/* الشريط التحفيزي السفلي بالنجوم الخمس حُذف بطلب العميل (نقطة 25) — تبقى الدالة كي لا تنكسر الصفحات */
export function FooterStrip() { return null; }
