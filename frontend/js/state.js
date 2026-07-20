// js/state.js
// A tiny shared state object. No framework here on purpose — each screen
// file reads/writes this object directly and re-renders itself.

const AppState = {
  token: localStorage.getItem('pm_token') || null,
  user: JSON.parse(localStorage.getItem('pm_user') || 'null'),
  projects: [],
  currentProject: null,   // full project detail incl. members
  tasks: [],
  notifications: [],
  currentTaskId: null,    // task open in the detail modal
};

function setSession(token, user) {
  AppState.token = token;
  AppState.user = user;
  localStorage.setItem('pm_token', token);
  localStorage.setItem('pm_user', JSON.stringify(user));
}

function clearSession() {
  AppState.token = null;
  AppState.user = null;
  localStorage.removeItem('pm_token');
  localStorage.removeItem('pm_user');
}
