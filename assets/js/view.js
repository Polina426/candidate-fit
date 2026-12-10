import { InvalidEvaluationError, InvalidJsonError, StorageUnavailableError } from './storage.js';

export function showLogin(elements) {
  elements.application.hidden = true;
  elements.loginScreen.hidden = false;
  elements.loginForm.reset();
  elements.loginMessage.innerHTML = '';
  elements.loginInput.focus();
}

export function showApplication(elements) {
  elements.loginScreen.hidden = true;
  elements.application.hidden = false;
}

export function showLoginMessage(elements, message) {
  elements.loginMessage.innerHTML = message
    ? alertMarkup(message)
    : '';
}

export function showEvaluationMessage(elements, message) {
  elements.evaluationMessage.innerHTML = message
    ? alertMarkup(message)
    : '';
}

export function renderResult(elements, evaluation, canSave, isSaved, onSave) {
  const badge = getBadgeClass(evaluation.average);
  const tone = badge.replace('text-bg-', 'bg-');
  const meterWidth = Math.min(100, Math.max(0, (evaluation.average / 5) * 100)).toFixed(1);

  elements.result.innerHTML = `
    <div class="result-head">
      <div>
        <div class="result-kicker">Кандидат</div>
        <h2 class="result-name">${escapeHtml(evaluation.name)}</h2>
      </div>
      <span class="badge result-badge ${badge}">${escapeHtml(evaluation.recommendation)}</span>
    </div>

    <div class="result-score">
      <div class="result-score-label">Средний балл</div>
      <div class="result-value">${evaluation.average.toFixed(1)}<span class="result-of">/ 5</span></div>
    </div>

    <div class="progress score-meter" role="presentation">
      <div class="progress-bar ${tone}" style="width: ${meterWidth}%"></div>
    </div>

    <div class="criteria-results">
      <div class="criteria-item">
        <div class="value">${evaluation.motivation}<span>/ 5</span></div>
        <div class="label">Мотивация</div>
      </div>
      <div class="criteria-item">
        <div class="value">${evaluation.experience}<span>/ 5</span></div>
        <div class="label">Опыт</div>
      </div>
      <div class="criteria-item">
        <div class="value">${evaluation.communication}<span>/ 5</span></div>
        <div class="label">Коммуникация</div>
      </div>
    </div>

    <div class="result-comment">
      <div class="label">Комментарий</div>
      <p>${evaluation.comment ? escapeHtml(evaluation.comment) : 'Комментарий не добавлен'}</p>
    </div>
    ${canSave ? `
      <div class="actions">
        <button class="btn btn-primary" type="button" id="saveEvaluationButton" ${isSaved ? 'disabled' : ''}>
          ${isSaved ? 'Оценка сохранена' : 'Сохранить оценку'}
        </button>
      </div>
      <div id="saveMessage" class="mt-3" aria-live="polite"></div>
    ` : ''}
  `;
  if (canSave) {
    elements.result.querySelector('#saveEvaluationButton').addEventListener('click', onSave);
  }
}

export function renderHistory(elements, evaluations, selectedEvaluationId) {
  if (evaluations.length === 0) {
    elements.historyList.innerHTML = '';
    if (!elements.historyMessage.querySelector('.alert-danger')) {
      elements.historyMessage.innerHTML = '<p class="text-secondary mb-0">Пока нет сохранённых оценок. Рассчитайте рекомендацию и сохраните её.</p>';
    }
    return;
  }

  elements.historyMessage.innerHTML = '';
  elements.historyList.innerHTML = evaluations.slice().reverse().map(evaluation => `
    <li class="list-group-item p-0">
      <button type="button"
        class="list-group-item list-group-item-action border-0 text-start w-100 ${selectedEvaluationId === evaluation.id ? 'active' : ''}"
        data-evaluation-id="${escapeHtml(evaluation.id)}">
        <span class="d-flex justify-content-between align-items-start gap-3">
          <span>
            <span class="history-item-name d-block">${escapeHtml(evaluation.name)}</span>
            <span class="history-item-meta">${formatSavedDate(evaluation.savedAt)}</span>
          </span>
          <span class="text-end">
            <span class="d-block fw-semibold">${escapeHtml(evaluation.recommendation)}</span>
            <span class="history-item-meta">${evaluation.average.toFixed(1)} / 5</span>
          </span>
        </span>
      </button>
    </li>
  `).join('');
}

export function showSaveError(elements, error, onError) {
  if (error instanceof TypeError) {
    setAlert(elements.result.querySelector('#saveMessage'),
      'Оценка содержит некорректные данные. Проверьте имя, комментарий и оценки от 1 до 5.');
    onError('Candidate Fit: некорректные данные оценки.', error);
    return;
  }
  const message = error instanceof DOMException && error.name === 'QuotaExceededError'
    ? 'Не удалось сохранить оценку: хранилище браузера заполнено.'
    : error instanceof InvalidJsonError
      ? 'Не удалось сохранить оценку: в хранилище поврежден JSON истории.'
      : error instanceof InvalidEvaluationError
        ? 'Не удалось сохранить оценку: в хранилище есть записи неверного формата.'
        : error instanceof StorageUnavailableError
          ? 'Не удалось сохранить оценку: localStorage недоступен.'
          : 'Не удалось сохранить оценку. Проверьте доступность localStorage и попробуйте ещё раз.';
  setAlert(elements.result.querySelector('#saveMessage'), message);
  onError('Candidate Fit: ошибка сохранения оценки в localStorage.', error);
}

export function showHistoryError(elements, error, onError) {
  elements.historyList.innerHTML = '';
  const message = error instanceof InvalidJsonError
    ? 'История оценок повреждена: сохранён некорректный JSON.'
    : error instanceof InvalidEvaluationError
      ? 'История оценок содержит повреждённые записи и не может быть показана.'
      : 'Не удалось загрузить историю оценок: localStorage недоступен. Проверьте настройки хранения браузера.';
  setAlert(elements.historyMessage, message);
  onError('Candidate Fit: ошибка чтения истории оценок из localStorage.', error);
}

export function showLoginStorageError(elements, message, error) {
  showLoginMessage(elements, message);
  console.error('Candidate Fit: ошибка чтения состояния демонстрационного входа.', error);
}

export function showLogoutError() {
  window.alert('Не удалось завершить вход: проверьте доступность localStorage и попробуйте ещё раз.');
}

export function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;'
  }[char]));
}

function formatSavedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Дата сохранения неизвестна'
    : new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function getBadgeClass(average) {
  if (average >= 4) return 'text-bg-success';
  if (average >= 3) return 'text-bg-warning';
  return 'text-bg-danger';
}

function alertMarkup(message) {
  return `<div class="alert alert-danger mb-0" role="alert">${message}</div>`;
}

function setAlert(element, message) {
  element.innerHTML = alertMarkup(message);
}
