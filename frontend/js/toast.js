// js/toast.js
// Fire-and-forget popup for real-time events (e.g. "Sam assigned you a task").

const Toast = {
  show(message, duration = 4000) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, duration);
  }
};
