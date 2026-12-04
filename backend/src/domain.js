import { randomUUID } from 'node:crypto';

export const now = () => new Date().toISOString();
export const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const str = (v) => typeof v === 'string' && v.trim().length > 0;
export const fail = (status, error) => ({ status, error });
export const find = (db, key, id) => db[key].find((x) => x.id === id);
const inSet = (v, values) => values.includes(v);
const validDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isManager = (db, id) => !!find(db, 'users', id)?.roles?.includes('manager');
export const isEmployee = (db, id) => !!find(db, 'users', id)?.roles?.includes('employee');
export const getActor = (db, req) => find(db, 'users', req.get('x-demo-user-id'));

export function validateQuestions(questions, formType) {
  if (!Array.isArray(questions) || questions.length > 100) return 'questions must be an array of up to 100 items';
  const ids = new Set();
  for (const q of questions) {
    if (!obj(q) || !str(q.id) || !str(q.title) || !Array.isArray(q.respondents) || typeof q.required !== 'boolean') return 'Invalid question';
    if (ids.has(q.id)) return 'Duplicate question ID';
    ids.add(q.id);
    if (!q.respondents.length || q.respondents.some((r) => !inSet(r, formType === 'peer_feedback' ? ['peer'] : ['manager','reviewee']))) return 'Question respondents do not match form type';
    if (!inSet(q.questionType, ['text','rating','single-choice'])) return 'Unknown question type';
    if (q.questionType === 'rating' && (!obj(q.ratingScale) || !Number.isInteger(q.ratingScale.min) || !Number.isInteger(q.ratingScale.max) || q.ratingScale.max < q.ratingScale.min || q.ratingScale.max - q.ratingScale.min > 20)) return 'Invalid rating scale';
    if (q.questionType === 'single-choice' && (!Array.isArray(q.options) || q.options.length < 2 || q.options.some((o) => !str(o)))) return 'Invalid options';
  }
  return null;
}
export function validateAnswers(answers, questions, role, submitted = true) {
  if (!Array.isArray(answers) || answers.length > 100) return 'answers must be an array of up to 100 items';
  const available = questions.filter((q) => q.respondents.includes(role));
  const byId = new Map(available.map((q) => [q.id, q]));
  const seen = new Set();
  for (const answer of answers) {
    if (!obj(answer) || !str(answer.questionId)) return 'Invalid answer';
    const question = byId.get(answer.questionId);
    if (!question || seen.has(answer.questionId) || question.questionType !== answer.questionType) return 'Unknown, duplicate or wrong-role answer';
    seen.add(answer.questionId);
    if (question.questionType === 'rating') {
      if (typeof answer.value !== 'number' || !Number.isInteger(answer.value) || answer.value < question.ratingScale.min || answer.value > question.ratingScale.max) return 'Rating outside allowed scale';
    } else if (typeof answer.value !== 'string' || answer.value.length > 4000 || (question.questionType === 'single-choice' && !question.options.includes(answer.value))) return 'Invalid answer value';
  }
  if (submitted && available.some((q) => q.required && !seen.has(q.id))) return 'Missing required answers';
  return null;
}
export function templateSnapshot(template) {
  return structuredClone({ name:template.name, description:template.description, formType:template.formType, version:template.version, questions:template.questions });
}
export function validateTemplate(body) {
  if (!obj(body) || !str(body.name) || !inSet(body.formType, ['performance_review','peer_feedback']) || !inSet(body.status, ['draft','active','archived'])) return 'Invalid template name, type or status';
  if (!Number.isInteger(body.version) || body.version < 1) return 'Invalid template version';
  return validateQuestions(body.questions, body.formType);
}
export function validateDueDate(v) { return v === undefined || v === null || validDate(v); }
export const newId = randomUUID;
