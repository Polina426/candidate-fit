export function parseScore(rawValue) {
  if (typeof rawValue !== 'string' || !/^[1-5]$/.test(rawValue)) return null;
  const score = Number(rawValue);
  return isValidScore(score) ? score : null;
}

export function isValidScore(score) {
  return typeof score === 'number'
    && Number.isFinite(score)
    && Number.isInteger(score)
    && score >= 1
    && score <= 5;
}

export function validateCandidateData(name, comment) {
  return {
    name: name.length > 100 ? 'Имя кандидата не должно превышать 100 символов.' : '',
    comment: comment.length > 1000 ? 'Комментарий не должен превышать 1000 символов.' : ''
  };
}

export function calculateEvaluation({ id, name, motivation, experience, communication, comment }) {
  const average = (motivation + experience + communication) / 3;
  return {
    id,
    name,
    motivation,
    experience,
    communication,
    comment,
    average,
    recommendation: getRecommendation(average),
    savedAt: null
  };
}

export function getRecommendation(average) {
  if (average >= 4) return 'Рекомендуем дальше';
  if (average >= 3) return 'Нужен дополнительный чек';
  return 'Не рекомендуем';
}

export function isValidEvaluation(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.id !== 'string' || value.id.trim().length === 0 || value.id.length > 200) return false;
  if (typeof value.name !== 'string' || value.name.trim().length === 0 || value.name.length > 100) return false;
  if (typeof value.comment !== 'string' || value.comment.length > 1000) return false;
  if (![value.motivation, value.experience, value.communication].every(isValidScore)) return false;
  if (typeof value.average !== 'number' || !Number.isFinite(value.average)
    || value.average < 1 || value.average > 5) return false;

  const expectedAverage = (value.motivation + value.experience + value.communication) / 3;
  if (value.average !== expectedAverage) return false;
  if (value.recommendation !== getRecommendation(expectedAverage)) return false;
  return typeof value.savedAt === 'string' && isValidSavedDate(value.savedAt);
}

export function isValidNewEvaluation(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const expectedAverage = (value.motivation + value.experience + value.communication) / 3;
  return typeof value.id === 'string'
    && typeof value.name === 'string'
    && value.name.trim().length > 0
    && value.name.length <= 100
    && typeof value.comment === 'string'
    && value.comment.length <= 1000
    && [value.motivation, value.experience, value.communication].every(isValidScore)
    && typeof value.average === 'number'
    && Number.isFinite(value.average)
    && value.average === expectedAverage
    && value.recommendation === getRecommendation(expectedAverage)
    && value.savedAt === null;
}

export function createEvaluationId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isValidSavedDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  return !Number.isNaN(new Date(value).getTime());
}
