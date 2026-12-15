/* ============================================================
   مقياس الأداء كجدول: المعايير في الصفوف، والمستويات في الأعمدة (مع درجة كل مستوى)
   t = { name, name_en?, levels: [{ level, name, name_en?, score? }], criteria: [{ id, name, name_en?, cells: { [level]: { text } } }], choices? }
   choices = { [criterion id]: level } — الخانات التي اختارها المعلم تظهر مظلَّلة
   يُستعمل في «كيف أُقيَّم» (بلا اختيارات) وفي نتيجة الواجب (بعد تصحيح المعلم).
   ============================================================ */

const splitName = (s) => String(s || '').split(/[│|]/).map(x => x.trim()).filter(Boolean);
const num = (n) => (n == null || n === '' ? null : Math.round(Number(n) * 10) / 10);

/* rating_scale كما يصل مع السؤال ({ levels: [{ name, score, description }], criteria: [{ level_descriptions }] }) → جدول */
export function tableFromScale(rs) {
  if (!rs) return null;
  const levels = [...(rs.levels || [])]
    .map((l, i) => ({ ...l, _i: i }))
    .sort((a, b) => (a.score ?? a._i) - (b.score ?? b._i))
    .map((l, i) => ({ level: i + 1, name: l.name, name_en: l.name_en, score: l.score, description: l.description, _src: l }));
  const criteria = (rs.criteria || []).map(c => ({
    id: c.id, name: c.name, name_en: c.name_en, description: c.description,
    cells: Object.fromEntries(levels.map(l => [l.level, { text: c.level_descriptions?.[l._src.name] ?? c.level_descriptions?.[String(l._src.score)] ?? '' }])),
  }));
  return { name: rs.name, name_en: rs.name_en, description: rs.description, levels, criteria };
}

export default function RubricTable({ t, title = true }) {
  if (!t?.levels?.length) return null;
  const ch = t.choices || {};
  const graded = Object.keys(ch).length > 0;
  const crit = t.criteria?.length ? t.criteria : [{ id: '_', name: '', cells: Object.fromEntries(t.levels.map(l => [l.level, { text: l.description || '' }])) }];
  const [nameAr, nameEn] = splitName(t.name);
  return (
    <div className="rbt">
      {title && (nameAr || t.name_en) && (
        <div className="rbt-title">📋 {nameAr}{(t.name_en || nameEn) && <small dir="ltr" data-tr-en>{t.name_en || nameEn}</small>}</div>
      )}
      {t.description && <p className="rbt-desc">{t.description}</p>}
      <div className="rbt-scroll">
        <table className="rbt-table">
          <thead>
            <tr>
              <th className="rbt-crit">المعيار<small dir="ltr" data-tr-en>Criterion</small></th>
              {t.levels.map(l => {
                const [ar, en] = splitName(l.name);
                return (
                  <th key={l.level}>
                    {ar}
                    {(l.name_en || en) && <small dir="ltr" data-tr-en>{l.name_en || en}</small>}
                    {num(l.score) != null && <span className="rbt-pts">{num(l.score)} <small>درجة · pts</small></span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {crit.map(c => (
              <tr key={c.id}>
                <th scope="row" className="rbt-crit">{c.name || '—'}{c.name_en && <small dir="ltr" data-tr-en>{c.name_en}</small>}</th>
                {t.levels.map(l => {
                  const on = graded && Number(ch[c.id]) === Number(l.level);
                  const text = c.cells?.[l.level]?.text;
                  return (
                    <td key={l.level} className={on ? 'on' : graded ? 'off' : ''}>
                      {on && <span className="rbt-tick" aria-label="اختيار المعلم">✓</span>}
                      {text || <span className="rbt-dash">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {graded && <div className="rbt-legend"><i /> الخانة المظلَّلة هي ما اختاره معلمك <small dir="ltr" data-tr-en>Highlighted = your teacher's choice</small></div>}
    </div>
  );
}
