// js/socket.js
// One shared Socket.io connection for the whole app. Connects once the
// user is logged in; screens register their own listeners via the
// `on...` hooks below rather than talking to `io()` directly, so the
// connection can be re-created cleanly on logout/login.

const RealTime = {
  socket: null,

  connect() {
    if (this.socket) this.socket.disconnect();

    this.socket = io({ auth: { token: AppState.token } });

    this.socket.on('connect_error', (err) => {
      console.warn('Socket connection failed:', err.message);
    });

    // Notifications arrive no matter which screen/project you're on.
    this.socket.on('notification:new', (notification) => {
      AppState.notifications.unshift(notification);
      Notifications.renderBell();
      Toast.show(notification.message);
    });

    // Board-scoped events only matter while board.js / taskDetail.js
    // have registered their handlers (they do so via joinProject below).
    this.socket.on('task:created', (task) => Board.onTaskCreated(task));
    this.socket.on('task:updated', (task) => Board.onTaskUpdated(task));
    this.socket.on('task:moved', (task) => Board.onTaskUpdated(task));
    this.socket.on('task:deleted', ({ id }) => Board.onTaskDeleted(id));
    this.socket.on('comment:new', (comment) => TaskDetail.onCommentReceived(comment));
    this.socket.on('task:typing', (payload) => TaskDetail.onTypingReceived(payload));
    this.socket.on('project:member_added', ({ user }) => Board.onMemberAdded(user));
  },

  disconnect() {
    if (this.socket) this.socket.disconnect();
    this.socket = null;
  },

  joinProject(projectId) {
    this.socket?.emit('project:join', projectId);
  },

  leaveProject(projectId) {
    this.socket?.emit('project:leave', projectId);
  },

  sendTyping(projectId, taskId) {
    this.socket?.emit('task:typing', { projectId, taskId });
  }
};
