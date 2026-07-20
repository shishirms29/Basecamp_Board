// js/app.js
// Bootstraps the whole single-page app: decides whether to show the
// auth screen or the dashboard/board, and wires the topbar (logout,
// nav back to dashboard).

const App = {
  init() {
    Modals.init();
    AuthScreen.init();
    Dashboard.init();
    Board.init();
    TaskDetail.init();
    Notifications.init();

    document.getElementById('logout-btn').addEventListener('click', () => this.logout());
    document.getElementById('nav-dashboard').addEventListener('click', () => {
      Board.leave();
      Dashboard.show();
    });

    if (AppState.token && AppState.user) {
      this.enterApp();
    } else {
      this.showAuth();
    }
  },

  showAuth() {
    document.getElementById('screen-auth').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
  },

  enterApp() {
    document.getElementById('screen-auth').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    document.getElementById('current-user-name').textContent = AppState.user.name;

    RealTime.connect();
    Notifications.loadInitial();
    Dashboard.show();
  },

  showScreen(name) {
    document.getElementById('screen-dashboard').classList.toggle('hidden', name !== 'dashboard');
    document.getElementById('screen-board').classList.toggle('hidden', name !== 'board');
  },

  logout() {
    Board.leave();
    RealTime.disconnect();
    clearSession();
    AppState.projects = [];
    AppState.tasks = [];
    AppState.notifications = [];
    this.showAuth();
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
