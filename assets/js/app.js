import { isAuthenticated, signIn, signOut } from './auth.js';
import {
  calculateEvaluation,
  createEvaluationId,
  parseScore,
  validateCandidateData
} from './evaluation.js';
import { readEvaluations, saveEvaluation } from './storage.js';
import {
  renderHistory,
  renderResult,
  showApplication,
  showEvaluationMessage,
  showHistoryError,
  showLogin,
  showLoginMessage,
  showLoginStorageError,
  showLogoutError,
  showSaveError
} from './view.js';

const elements = {
  loginScreen: document.getElementById('loginScreen'),
  loginForm: document.getElementById('loginForm'),
  loginMessage: document.getElementById('loginMessage'),
  loginInput: document.getElementById('login'),
  passwordInput: document.getElementById('password'),
  application: document.getElementById('application'),
  logoutButton: document.getElementById('logoutButton'),
  form: document.getElementById('fitForm'),
  result: document.getElementById('result'),
  resetButton: document.getElementById('resetButton'),
  historyList: document.getElementById('historyList'),
  historyMessage: document.getElementById('historyMessage'),
  nameInput: document.getElementById('candidateName'),
  commentInput: document.getElementById('comment'),
  evaluationMessage: document.getElementById('evaluationMessage'),
  sliders: ['motivation', 'experience', 'communication']
    .map(id => ({
      input: document.getElementById(id),
      output: document.getElementById(`${id}Value`)
    }))
};

let historyLoaded = false;
let evaluations = [];
let currentEvaluation = null;
let currentEvaluationSaved = false;
let selectedEvaluationId = null;

elements.loginForm.addEventListener('submit', handleLogin);
elements.logoutButton.addEventListener('click', handleLogout);
elements.form.addEventListener('submit', handleEvaluation);
elements.resetButton.addEventListener('click', resetEvaluation);
elements.historyList.addEventListener('click', selectHistoryItem);
elements.sliders.forEach(({ input, output }) => {
  input.addEventListener('input', () => {
    output.textContent = input.value;
  });
});

initialize();

function initialize() {
  try {
    if (isAuthenticated()) {
      showApplication(elements);
      loadHistory();
    } else {
      showLogin(elements);
    }
  } catch (error) {
    showLogin(elements);
    showLoginStorageError(
      elements,
      'Не удалось проверить состояние входа. Проверьте доступность localStorage.',
      error
    );
  }
}

function handleLogin(event) {
  event.preventDefault();
  if (!elements.loginForm.reportValidity()) return;

  try {
    if (!signIn(elements.loginInput.value, elements.passwordInput.value)) {
      elements.passwordInput.value = '';
      showLoginMessage(elements, 'Неверный логин или пароль. Проверьте данные и попробуйте ещё раз.');
      elements.passwordInput.focus();
      return;
    }

    showLoginMessage(elements, '');
    elements.passwordInput.value = '';
    showApplication(elements);
    loadHistory();
  } catch (error) {
    elements.passwordInput.value = '';
    showLoginMessage(
      elements,
      'Не удалось сохранить состояние входа в браузере. Проверьте доступность localStorage и попробуйте ещё раз.'
    );
    console.error('Candidate Fit: ошибка сохранения состояния демонстрационного входа.', error);
  }
}

function handleLogout() {
  try {
    signOut();
    showLogin(elements);
  } catch (error) {
    showLogoutError();
    console.error('Candidate Fit: ошибка удаления состояния демонстрационного входа.', error);
  }
}

function handleEvaluation(event) {
  event.preventDefault();
  if (!elements.form.reportValidity()) return;

  const name = elements.nameInput.value.trim();
  const comment = elements.commentInput.value.trim();
  const validation = validateCandidateData(name, comment);
  elements.nameInput.setCustomValidity(validation.name);
  elements.commentInput.setCustomValidity(validation.comment);
  if (!elements.form.reportValidity()) return;

  const [motivation, experience, communication] = elements.sliders.map(({ input }) => parseScore(input.value));
  if (motivation === null || experience === null || communication === null) {
    showEvaluationMessage(elements, 'Некорректная оценка. Допустимы только целые числа от 1 до 5.');
    return;
  }
  showEvaluationMessage(elements, '');

  currentEvaluation = calculateEvaluation({
    id: createEvaluationId(),
    name,
    motivation,
    experience,
    communication,
    comment
  });
  currentEvaluationSaved = false;
  selectedEvaluationId = null;
  renderCurrentResult(true);
  elements.result.classList.remove('d-none');
  elements.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetEvaluation() {
  elements.form.reset();
  elements.sliders.forEach(({ output }) => {
    output.textContent = '3';
  });
  elements.nameInput.setCustomValidity('');
  elements.commentInput.setCustomValidity('');
  showEvaluationMessage(elements, '');
  elements.result.classList.add('d-none');
  elements.result.innerHTML = '';
  currentEvaluation = null;
  currentEvaluationSaved = false;
  selectedEvaluationId = null;
  elements.nameInput.focus();
}

function selectHistoryItem(event) {
  const item = event.target.closest('[data-evaluation-id]');
  if (!item) return;
  const evaluation = evaluations.find(record => record.id === item.dataset.evaluationId);
  if (!evaluation) return;

  selectedEvaluationId = evaluation.id;
  renderResult(elements, evaluation, false, false, null);
  elements.result.classList.remove('d-none');
  elements.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  renderHistory(elements, evaluations, selectedEvaluationId);
}

function renderCurrentResult(canSave) {
  renderResult(elements, currentEvaluation, canSave, currentEvaluationSaved, saveCurrentEvaluation);
}

function saveCurrentEvaluation(event) {
  const button = event.currentTarget;
  if (!currentEvaluation || currentEvaluationSaved || button.disabled) return;
  button.disabled = true;

  try {
    const saved = saveEvaluation(currentEvaluation);
    currentEvaluation = saved.evaluation;
    currentEvaluationSaved = true;
    selectedEvaluationId = currentEvaluation.id;
    evaluations = saved.evaluations;
    renderCurrentResult(true);
    renderHistory(elements, evaluations, selectedEvaluationId);
  } catch (error) {
    button.disabled = false;
    showSaveError(elements, error, (message, cause) => console.error(message, cause));
  }
}

function loadHistory() {
  if (historyLoaded) return;
  historyLoaded = true;
  try {
    evaluations = readEvaluations();
    renderHistory(elements, evaluations, selectedEvaluationId);
  } catch (error) {
    showHistoryError(elements, error, (message, cause) => console.error(message, cause));
  }
}
