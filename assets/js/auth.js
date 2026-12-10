const authStorageKey = 'candidateFitDemoAuthenticated';
const demoUsername = 'demo';
const demoPassword = 'demo123';

export function isAuthenticated() {
  return localStorage.getItem(authStorageKey) === 'true';
}

export function signIn(username, password) {
  if (username.trim() !== demoUsername || password !== demoPassword) return false;
  localStorage.setItem(authStorageKey, 'true');
  return true;
}

export function signOut() {
  localStorage.removeItem(authStorageKey);
}
