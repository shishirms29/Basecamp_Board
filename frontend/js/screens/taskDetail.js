// js/screens/taskDetail.js
// Screen: Task detail (#modal-task-detail)
// Where a task's fields get edited and where teammates comment/@mention
// each other. Comments post through Api and also arrive live via
// RealTime (comment:new) so every open viewer of the task sees them.

const TaskDetail = {
  _typingTimeout: null,
  _saveTimeout: null,

  init() {
    document.getElementById('td-status').addEventListener('change', (e) => this.saveField('status', e.target.value, true));
    document.getElementById('td-assignee').addEventListener('change', (e) => this.saveAssignee(e.target.value));
    document.getElementById('td-priority').addEventListener('change', (e) => this.saveField('priority', e.target.value));
    document.getElementById('td-due').addEventListener('change', (e) => this.saveField('dueDate', e.target.value || null));
    document.getElementById('td-title').addEventListener('blur', (e) => this.saveField('title', e.target.value.trim()));
    document.getElementById('td-desc').addEventListener('blur', (e) => this.saveField('description', e.target.value.trim()));
    document.getElementById('td-delete').addEventListener('click', () => this.deleteTask());

    document.getElementById('td-comment-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.submitComment();
    });
    document.getElementById('td-comment-input').addEventListener('input', () => this.handleTyping());
  },

  async open(taskId) {
    const task = AppState.tasks.find(t => t.id === taskId);
    if (!task) return;
    AppState.currentTaskId = taskId;

    const select = document.getElementById('td-assignee');
    select.innerHTML = '<option value="">Unassigned</option>' +
      AppState.currentProject.members.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');

    this.refreshFields(task);
    document.getElementById('td-typing').classList.add('hidden');

    Modals.open('modal-task-detail');

    try {
      const comments = await Api.listComments(taskId);
      this.renderComments(comments);
    } catch (err) {
      Toast.show(err.message);
    }
  },

  stopEditing() {
    AppState.currentTaskId = null;
  },

  refreshFields(task) {
    if (AppState.currentTaskId !== task.id) return;
    document.getElementById('td-title').value = task.title;
    document.getElementById('td-desc').value = task.description || '';
    document.getElementById('td-status').value = task.status;
    document.getElementById('td-assignee').value = task.assigneeId || '';
    document.getElementById('td-priority').value = task.priority;
    document.getElementById('td-due').value = task.dueDate ? task.dueDate.slice(0, 10) : '';
  },

  async saveField(field, value, isStatus) {
    if (!AppState.currentTaskId) return;
    try {
      if (isStatus) await Api.moveTask(AppState.currentTaskId, value);
      else await Api.updateTask(AppState.currentTaskId, { [field]: value });
    } catch (err) {
      Toast.show(err.message);
    }
  },

  async saveAssignee(assigneeId) {
    if (!AppState.currentTaskId) return;
    try {
      await Api.assignTask(AppState.currentTaskId, assigneeId || null);
    } catch (err) {
      Toast.show(err.message);
    }
  },

  async deleteTask() {
    if (!AppState.currentTaskId) return;
    if (!confirm('Delete this task? This cannot be undone.')) return;
    try {
      await Api.deleteTask(AppState.currentTaskId);
      Modals.closeAll();
    } catch (err) {
      Toast.show(err.message);
    }
  },

  renderComments(comments) {
    const list = document.getElementById('td-comment-list');
    list.innerHTML = '';
    if (comments.length === 0) {
      list.innerHTML = '<p class="muted">No comments yet — start the conversation.</p>';
      return;
    }
    comments.forEach(c => list.appendChild(this.buildCommentEl(c)));
    list.scrollTop = list.scrollHeight;
  },

  buildCommentEl(comment) {
    const el = document.createElement('div');
    el.className = 'comment';
    const time = new Date(comment.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<span class="comment-author">${escapeHtml(comment.userName)}</span><span class="comment-time">${time}</span><div>${linkifyMentions(comment.text)}</div>`;
    return el;
  },

  async submitComment() {
    const input = document.getElementById('td-comment-input');
    const text = input.value.trim();
    if (!text || !AppState.currentTaskId) return;

    const mentions = resolveMentions(text, AppState.currentProject.members);

    try {
      await Api.postComment(AppState.currentTaskId, text, mentions);
      input.value = '';
      // The comment also arrives via socket (comment:new) for everyone
      // including us, so we don't need to render it here manually —
      // onCommentReceived below handles it uniformly.
    } catch (err) {
      Toast.show(err.message);
    }
  },

  handleTyping() {
    if (!AppState.currentProject || !AppState.currentTaskId) return;
    clearTimeout(this._typingTimeout);
    RealTime.sendTyping(AppState.currentProject.id, AppState.currentTaskId);
    this._typingTimeout = setTimeout(() => {}, 1500);
  },

  // ---- real-time handlers, wired from js/socket.js ----
  onCommentReceived(comment) {
    if (AppState.currentTaskId !== comment.taskId) return;
    const list = document.getElementById('td-comment-list');
    if (list.querySelector('.muted')) list.innerHTML = '';
    list.appendChild(this.buildCommentEl(comment));
    list.scrollTop = list.scrollHeight;
  },

  onTypingReceived({ taskId, userName }) {
    if (AppState.currentTaskId !== taskId) return;
    const el = document.getElementById('td-typing');
    el.textContent = `${userName} is typing...`;
    el.classList.remove('hidden');
    clearTimeout(this._remoteTypingTimeout);
    this._remoteTypingTimeout = setTimeout(() => el.classList.add('hidden'), 2000);
  }
};

// Turns "@Jane Doe" into a resolved user id if a project member matches.
function resolveMentions(text, members) {
  const found = [];
  members.forEach(m => {
    if (text.includes(`@${m.name}`)) found.push(m.id);
  });
  return found;
}

function linkifyMentions(text) {
  return escapeHtml(text).replace(/@([A-Za-z][\w' -]{0,40})/g, '<strong>@$1</strong>');
}
