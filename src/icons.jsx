/* مجموعة أيقونات واحدة مسطّحة بخط بسيط بلون مسار (نقطة العميل 29/34) — بدل الإيموجي والصور ثلاثية الأبعاد */
const P = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  path: 'M5 19c3 0 3-5 7-5s4-5 7-5M5 19a2 2 0 1 0 0 .01M19 9a2 2 0 1 0 0 .01',
  activities: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  tasks: 'M8 4h8v3H8zM6 6H5v15h14V6h-1M8 12h8M8 16h5',
  skills: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M21 3l-9 9',
  reports: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  badge: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8.5 13L7 21l5-3 5 3-1.5-8',
  games: 'M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6h-6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4zM7 10v4M5 12h4M16 11h.01M18 13h.01',
  more: 'M4 6h16M4 12h16M4 18h16',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  flame: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  level: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5',
  play: 'M8 5v14l11-7z',
  video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3',
  question: 'M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V14M12 18h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  words: 'M4 5h16v11H8l-4 4z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  check: 'M5 12l5 5 9-10',
  /* أيقونات إضافية بدل الإيموجي (نقطة 34) */
  listen: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3M4 20h16',
  puzzle: 'M5 8h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v4H5v-4a2 2 0 1 0 0-4z',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  gift: 'M4 9h16v4H4zM6 13h12v8H6zM12 9v12M12 9c-2-4-6-4-6-1s6 1 6 1zM12 9c2-4 6-4 6-1s-6 1-6 1z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z',
  printer: 'M7 9V3h10v6M6 18H4v-8h16v8h-2M7 14h10v7H7z',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  rocket: 'M12 3c4 2 6 6 5 11l-3 3h-4l-3-3c-1-5 1-9 5-11zM12 10h.01M9 17l-3 4M15 17l3 4',
  chart: 'M4 4v16h16M7 15l4-4 3 3 5-6',
  quiz: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
};
export function Icon({ n, size = 22, className = '', title }) {
  return (
    <svg className={'mi ' + className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : 'true'} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={P[n] || P.star} />
    </svg>
  );
}

/* «السنة الثالثة | Year 3 of study» بدل الرموز الداخلية مثل Y07-T3 (نقطة 18) */
const ORD = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة', 'الحادية عشرة', 'الثانية عشرة'];
export const studyYear = (tier) => {
  const n = Number(tier?.arabic_years_now ?? tier?.number ?? (String(tier?.code || tier || '').match(/T(\d+)/i) || [])[1]);
  return n > 0 ? { ar: `السنة ${ORD[n] || n}`, en: `Year ${n} of study` } : null;
};

/* «عربي | English» أو «عربي English» في حقل واحد → { ar, en } — العربية والإنجليزية دائمًا في سطرين (نقطة 4) */
export const splitArEn = (text) => {
  const s = String(text || '').trim();
  if (!s) return { ar: '', en: '' };
  const bar = s.split(/\s*\|\s*/);
  if (bar.length > 1 && /[A-Za-z]/.test(bar.slice(1).join(' '))) return { ar: bar[0], en: bar.slice(1).join(' · ') };
  const m = s.match(/^(.*?[\u0600-\u06FF][^A-Za-z]*?)\s+([A-Za-z][A-Za-z0-9 ,.'’:&()\-]*)$/);
  return m ? { ar: m[1].trim(), en: m[2].trim() } : { ar: s, en: '' };
};
