/* نص ثنائي «عربي | English» — الجزء الإنجليزي يظهر تحت العربي بخط صغير رمادي (مثل ترجمة نص السؤال).
   splitBi('تحدّث عن عائلتك | Talk about your family') → ['تحدّث عن عائلتك', 'Talk about your family'] */
const AR = /[؀-ۿ]/;
const LAT = /[A-Za-z]/;
export function splitBi(s) {
  if (typeof s !== 'string' || !s.includes('|')) return [s, null];
  const at = s.lastIndexOf('|');
  const ar = s.slice(0, at).trim(), en = s.slice(at + 1).trim();
  // نقسم فقط لو اليسار عربي واليمين إنجليزي بلا حروف عربية
  if (!ar || !en || !AR.test(ar) || !LAT.test(en) || AR.test(en)) return [s, null];
  return [ar, en];
}
/* <Bi text="عربي | English" /> — en (اختياري) ترجمة جاهزة من الخادم تُفضَّل على المقطوعة من النص */
export function Bi({ text, en }) {
  const [ar, cut] = splitBi(text);
  const e = en || cut;
  return <>{ar}{e && <span className="bi-en" dir="ltr">{e}</span>}</>;
}
