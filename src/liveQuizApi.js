/* اختبار مباشر للفصل | Live class quiz — /student/live-quiz (منفصل عن api/client.js) */
import { getToken, logout } from './api/client.js';

const BASE = (import.meta.env.VITE_API_BASE || 'https://masar-alarabia.ae/backend/api').replace(/\/$/, '');

async function http(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch(BASE + '/student/live-quiz' + path, {
    method,
    cache: 'no-store',
    headers: { Accept: 'application/json', ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method !== 'GET' ? JSON.stringify(body || {}) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) logout();
  if (!res.ok || json.status === 'error') {
    const err = new Error(json.message || 'تعذّر الاتصال — حاول مرة أخرى');
    err.status = res.status;
    throw err;
  }
  return json.data;
}

export const liveQuiz = {
  active: () => http('/active'),                                            // اختبارات فصلي الجارية
  join: (code) => http('/join', { method: 'POST', body: { code } }),          // → { session_id }
  state: (id, since) => http(`/${id}/state` + (since != null ? `?since=${since}` : '')), // { unchanged } أو الحالة
  answer: (id, question_index, answer) => http(`/${id}/answer`, { method: 'POST', body: { question_index, answer } }), // → { is_correct, points }
};
