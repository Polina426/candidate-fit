import { isValidEvaluation, isValidNewEvaluation } from './evaluation.js';

const storageKey = 'candidateFitEvaluations';

export class InvalidJsonError extends Error {}
export class InvalidEvaluationError extends Error {}
export class StorageUnavailableError extends Error {}

export function readEvaluations() {
  let rawValue;
  try {
    rawValue = localStorage.getItem(storageKey);
  } catch (error) {
    throw new StorageUnavailableError(error);
  }
  if (rawValue === null) return [];

  let parsed;
  try {
    parsed = JSON.parse(rawValue);
  } catch (error) {
    throw new InvalidJsonError(error);
  }
  if (!Array.isArray(parsed) || parsed.some(record => !isValidEvaluation(record))) {
    throw new InvalidEvaluationError();
  }
  return parsed;
}

export function saveEvaluation(evaluation) {
  if (!isValidNewEvaluation(evaluation)) {
    throw new TypeError('Некорректные данные оценки.');
  }

  const evaluations = readEvaluations();
  const existingEvaluation = evaluations.find(record => record.id === evaluation.id);
  if (existingEvaluation) {
    return { evaluation: existingEvaluation, evaluations };
  }

  const savedEvaluation = { ...evaluation, savedAt: new Date().toISOString() };
  const updatedEvaluations = [...evaluations, savedEvaluation];
  localStorage.setItem(storageKey, JSON.stringify(updatedEvaluations));
  return { evaluation: savedEvaluation, evaluations: updatedEvaluations };
}
