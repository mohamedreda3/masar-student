/* علامات الترقيم بعد نص إنجليزي داخل صفحة عربية (RTL): المتصفح بيعتبر «؟ . !» في آخر السطر تابعة للعربي
   فتظهر في أول الجملة الإنجليزية («?What do I need»). الحل: علامة LRM (U+200E) غير مرئية بعد الترقيم
   فيلتصق بالكلمة الإنجليزية. للعرض فقط — يعدّل نصوص الصفحة (text nodes)، ولا يلمس الحقول ولا البيانات المرسلة. */
const LRM = '‎';
const RX = /([A-Za-z0-9][)"'’\]]*)([?!.:;,]+)(?!‎)/g;
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE']);

const fixNode = (n) => {
  const v = n.nodeValue;
  if (!v || v.length < 2 || !/[A-Za-z]/.test(v) || !/[?!.:;,]/.test(v)) return;
  if (n.parentNode && SKIP.has(n.parentNode.nodeName)) return;
  if (n.parentNode?.isContentEditable) return;
  const out = v.replace(RX, `$1$2${LRM}`);
  if (out !== v) n.nodeValue = out;
};

const walk = (root) => {
  if (root.nodeType === 3) return fixNode(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) fixNode(n);
};

export function startBidiFix() {
  if (typeof MutationObserver === 'undefined') return;
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixNode(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
