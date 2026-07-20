// js/screens/auth.js
// Screen: Log in / Create account (#screen-auth)

const AuthScreen = {
  init() {
    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    document.getElementById('register-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleRegister();
    });
  },

  switchTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  },

  async handleLogin() {
    const errorEl = document.getElementById('login-error');
    errorEl.textContent = '';
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      const { token, user } = await Api.login(email, password);
      setSession(token, user);
      App.enterApp();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  },

  async handleRegister() {
    const errorEl = document.getElementById('register-error');
    errorEl.textContent = '';
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;

    try {
      const { token, user } = await Api.register(name, email, password);
      setSession(token, user);
      App.enterApp();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  }
};
