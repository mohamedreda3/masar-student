/* ============================================================
   «معاينة كطالب | Student preview» (#72)
   ------------------------------------------------------------
   لوحة المعلم/الإدارة تفتح: #/preview?token=…&to=/lesson?id=10[&classroom=1]
   - التوكن يُحفظ في sessionStorage لهذا التبويب فقط (لا يمسّ دخول طالب حقيقي)
   - الباك اند لا يحفظ شيئاً لتوكن المعاينة (إجابات، تقدّم، نقاط، محاولات)
   - شريط ثابت: وضع المعاينة + «عرض على شاشة الصف» + خروج
   ============================================================ */
import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { startPreview, isPreview, exitPreview } from './api/client.js';
import './preview.css';

const CLASSROOM_KEY = 'masar-classroom';
const readClassroom = () => { try { return sessionStorage.getItem(CLASSROOM_KEY) === '1'; } catch { return false; } };
const applyClassroom = (on) => {
  document.documentElement.classList.toggle('classroom-mode', !!on);
  try { on ? sessionStorage.setItem(CLASSROOM_KEY, '1') : sessionStorage.removeItem(CLASSROOM_KEY); } catch { /* بلا تخزين */ }
};

/* مسار داخلي فقط (لا روابط خارجية) */
const safeTo = (to) => (typeof to === 'string' && /^\/[A-Za-z0-9/_\-?=&.%]*$/.test(to) ? to : '/');

export function PreviewEntry() {
  const [qs] = useSearchParams();
  const token = qs.get('token');
  if (token) {
    startPreview(token);
    if (qs.get('classroom') === '1') applyClassroom(true);
  }
  return <Navigate to={token || isPreview() ? safeTo(qs.get('to')) : '/login'} replace />;
}

export function PreviewBanner() {
  const [classroom, setClassroom] = useState(readClassroom);
  useEffect(() => { applyClassroom(classroom); }, [classroom]);
  useEffect(() => () => document.documentElement.classList.remove('classroom-mode', 'is-preview'), []);
  useEffect(() => { document.documentElement.classList.add('is-preview'); }, []);
  return (
    <div className="preview-banner" role="status" dir="rtl">
      <span className="pv-ico" aria-hidden="true">👁</span>
      <span className="pv-txt">
        <b>وضع المعاينة — لن تُحفظ الإجابات</b>
        <small>Preview mode — answers are not saved</small>
      </span>
      <label className="pv-class">
        <input type="checkbox" checked={classroom} onChange={(e) => setClassroom(e.target.checked)} />
        <span>عرض على شاشة الصف<small>Classroom display</small></span>
      </label>
      <button type="button" className="pv-exit" onClick={exitPreview}>خروج من المعاينة<small>Exit preview</small></button>
    </div>
  );
}
