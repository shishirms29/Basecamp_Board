// js/screens/notifications.js
// Screen: Notification bell + dropdown (#notif-bell / #notif-panel)

const Notifications = {
  init() {
    document.getElementById('notif-bell').addEventListener('click', () => this.togglePanel());
    document.addEventListener('click', (e) => {
      const wrap = document.querySelector('.bell-wrap');
      if (!wrap.contains(e.target)) document.getElementById('notif-panel').classList.add('hidden');
    });
  },

  async loadInitial() {
    try {
      AppState.notifications = await Api.listNotifications();
      this.renderBell();
    } catch (err) {
      console.warn(err.message);
    }
  },

  togglePanel() {
    const panel = document.getElementById('notif-panel');
    const willOpen = panel.classList.contains('hidden');
    panel.classList.toggle('hidden');
    if (willOpen) this.renderPanel();
  },

  renderBell() {
    const unread = AppState.notifications.filter(n => !n.read).length;
    const countEl = document.getElementById('notif-count');
    if (unread > 0) {
      countEl.textContent = unread > 9 ? '9+' : String(unread);
      countEl.classList.remove('hidden');
    } else {
      countEl.classList.add('hidden');
    }
    if (!document.getElementById('notif-panel').classList.contains('hidden')) this.renderPanel();
  },

  renderPanel() {
    const panel = document.getElementById('notif-panel');
    panel.innerHTML = '';

    if (AppState.notifications.length === 0) {
      panel.innerHTML = '<div class="notif-empty">You\'re all caught up.</div>';
      return;
    }

    AppState.notifications.forEach(n => {
      const item = document.createElement('div');
      item.className = `notif-item ${n.read ? '' : 'unread'}`;
      const time = new Date(n.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      item.innerHTML = `<div>${escapeHtml(n.message)}</div><div class="notif-time">${time}</div>`;
      item.addEventListener('click', () => this.handleClick(n));
      panel.appendChild(item);
    });
  },

  async handleClick(notification) {
    if (!notification.read) {
      try {
        await Api.markNotificationRead(notification.id);
        notification.read = true;
        this.renderBell();
      } catch (err) {
        Toast.show(err.message);
      }
    }
    if (notification.meta?.projectId) {
      document.getElementById('notif-panel').classList.add('hidden');
      Board.show(notification.meta.projectId).then(() => {
        if (notification.meta.taskId) TaskDetail.open(notification.meta.taskId);
      });
    }
  }
};
