/* محرك تفريغ الصور في المتصفح — بدون أي تعديل على الصور في السيرفر.
   الفكرة: لون الخلفية = اللون الغالب على حواف الصورة. لو الحواف مش لون واحد (صورة حقيقية / مشهد) نسيب الصورة زي ما هي.
   لو لون واحد: نلوّن (flood fill) المنطقة القريبة من لون الخلفية والمتصلة بالحواف فقط ونخليها شفافة، مع حافة ناعمة.
   النتيجة blob URL محفوظة في الذاكرة (كل صورة تتعالج مرة واحدة في الجلسة). */

const TOL = 30;        // المسافة اللونية المحسوبة خلفية
const FLAT = 0.8;      // نسبة بكسلات الحواف اللي لازم تكون بلون الخلفية
const MAX = 900;       // أقصى بُعد للمعالجة (الصور الكبيرة تتصغر قبل المعالجة)

const cache = new Map(); // src -> Promise<string|null>

const load = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

function process(img) {
  const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
  if (w < 40 || h < 40) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // حواف الصورة
  const border = [];
  for (let x = 0; x < w; x++) { border.push(x, x + (h - 1) * w); }
  for (let y = 1; y < h - 1; y++) { border.push(y * w, y * w + w - 1); }
  let transparent = 0;
  const rs = [], gs = [], bs = [];
  for (const i of border) {
    const o = i * 4;
    if (px[o + 3] < 20) transparent++;
    rs.push(px[o]); gs.push(px[o + 1]); bs.push(px[o + 2]);
  }
  if (transparent > border.length * 0.5) return null; // already transparent
  const med = (a) => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
  const br = med(rs), bg = med(gs), bb = med(bs);
  const dist = (o) => { const dr = px[o] - br, dg = px[o + 1] - bg, db = px[o + 2] - bb; return Math.sqrt(dr * dr + dg * dg + db * db); };
  let flat = 0;
  for (const i of border) if (dist(i * 4) < TOL) flat++;
  if (flat < border.length * FLAT) return null; // not a flat background: photo / scene

  // flood fill من الحواف
  const region = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  for (const i of border) if (!region[i] && dist(i * 4) < TOL) { region[i] = 1; stack[sp++] = i; }
  while (sp) {
    const i = stack[--sp];
    const x = i % w, y = (i / w) | 0;
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const n of nb) {
      if (n >= 0 && !region[n] && dist(n * 4) < TOL) { region[n] = 1; stack[sp++] = n; }
    }
  }
  let count = 0;
  for (let i = 0; i < region.length; i++) count += region[i];
  const share = count / region.length;
  if (share < 0.08 || share > 0.97) return null;

  // الشفافية + حافة ناعمة: البكسل الملاصق للمنطقة يبقى شفاف جزئياً حسب قربه من لون الخلفية
  for (let i = 0; i < region.length; i++) {
    const o = i * 4;
    if (region[i]) { px[o + 3] = 0; continue; }
    const x = i % w, y = (i / w) | 0;
    const edge = (x > 0 && region[i - 1]) || (x < w - 1 && region[i + 1]) || (y > 0 && region[i - w]) || (y < h - 1 && region[i + w]);
    if (edge) {
      const d = dist(o);
      const a = Math.min(1, Math.max(0.35, (d - TOL * 0.5) / (TOL * 2)));
      px[o + 3] = Math.round(px[o + 3] * a);
    }
  }
  ctx.putImageData(data, 0, 0);
  return new Promise((resolve) => c.toBlob((b) => resolve(b ? URL.createObjectURL(b) : null), 'image/png'));
}

/** Promise of the cut-out blob URL, or null when the image keeps its background (or cannot be read). */
export function cutout(src) {
  if (!src || typeof src !== 'string' || /\.(gif|svg)(\?|$)/i.test(src)) return Promise.resolve(null);
  if (!cache.has(src)) {
    cache.set(src, load(src).then(process).catch(() => null));
  }
  return cache.get(src);
}
