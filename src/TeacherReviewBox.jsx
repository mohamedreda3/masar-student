import RubricTable from './RubricTable.jsx';

/* The teacher's grade of an answer he grades by hand (recording / writing / drawing) — lesson_answer_reviews.
   rv = { status: 'pending' | 'graded', points, max_points, feedback, rubric: { levels, criteria, choices } }
   Same look as the lesson page (Lesson.jsx task.teacher_reviews). */
export default function TeacherReviewBox({ rv, title }) {
  if (!rv) return null;
  if (rv.status !== 'graded') return (
    <div className="lp-check wait" style={{ marginTop: 10 }}>
      {title && <small style={{ display: 'block', fontWeight: 700 }}>{title}</small>}
      <b>📝 حُفظت إجابتك — بانتظار تصحيح المعلم</b>
      <small dir="ltr" data-tr-en style={{ display: 'block' }}>Waiting for your teacher</small>
    </div>
  );
  return (
    <div className="lp-check ok" style={{ marginTop: 10, flexWrap: 'wrap' }}>
      {title && <small style={{ display: 'block', width: '100%', fontWeight: 700 }}>{title}</small>}
      <b>✅ صحّحها معلمك: {rv.points} من {rv.max_points}{rv.percentage != null ? ` (${rv.percentage}٪)` : ''}</b>
      <small dir="ltr" data-tr-en style={{ display: 'block', width: '100%' }}>Graded by your teacher</small>
      {rv.feedback && <small style={{ display: 'block', width: '100%' }}>ملاحظة المعلم: {rv.feedback}</small>}
      {rv.rubric?.criteria?.length > 0 && <div style={{ width: '100%', marginTop: 8 }}><RubricTable t={{ ...rv.rubric, choices: rv.rubric.choices || {} }} /></div>}
    </div>
  );
}
