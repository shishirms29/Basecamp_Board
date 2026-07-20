// js/screens/board.js
// Screen: Project board / kanban (#screen-board)
// Renders task cards in three columns, supports drag & drop between
// columns (calls Api.moveTask), and stays in sync live via RealTime
// events (onTaskCreated/onTaskUpdated/onTaskDeleted/onMemberAdded).

const COLUMN_DEFS = [
  { key: 'todo', label: 'To do' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'done', label: 'Done' }
];

const Board = {
  init() {
    document.getElementById('add-member-btn').addEventListener('click', () => this.openAddMemberModal());
    document.getElementById('am-submit').addEventListener('click', () => this.submitAddMember());
    document.getElementById('nt-submit').addEventListener('click', () => this.submitNewTask());
  },

  async show(projectId) {
    try {
      const [project, tasks] = await Promise.all([
        Api.getProject(projectId),
        Api.listTasks(projectId)
      ]);
      AppState.currentProject = project;
      AppState.tasks = tasks;

      RealTime.joinProject(projectId);

      document.getElementById('board-project-name').textContent = project.name;
      document.getElementById('board-project-desc').textContent = project.description || 'Project';
      document.getElementById('breadcrumb-project').textContent = project.name;
      document.getElementById('breadcrumb-project').classList.remove('hidden');

      this.renderMembers();
      this.renderColumns();
      App.showScreen('board');
    } catch (err) {
      Toast.show(err.message);
      Dashboard.show();
    }
  },

  leave() {
    if (AppState.currentProject) RealTime.leaveProject(AppState.currentProject.id);
    document.getElementById('breadcrumb-project').classList.add('hidden');
    AppState.currentProject = null;
    AppState.tasks = [];
  },

  renderMembers() {
    const wrap = document.getElementById('board-members');
    wrap.innerHTML = '';
    AppState.currentProject.members.forEach(m => {
      const av = document.createElement('div');
      av.className = 'avatar';
      av.style.background = avatarColor(m.id || m.name);
      av.title = m.name;
      av.textContent = initials(m.name);
      wrap.appendChild(av);
    });
  },

  renderColumns() {
    const container = document.getElementById('board-columns');
    container.innerHTML = '';

    COLUMN_DEFS.forEach(col => {
      const tasksInCol = AppState.tasks.filter(t => t.status === col.key);

      const colEl = document.createElement('div');
      colEl.className = 'board-column';
      colEl.dataset.status = col.key;
      colEl.innerHTML = `
        <div class="column-header">
          <h2>${col.label}</h2>
          <span class="column-count">${tasksInCol.length}</span>
        </div>
        <div class="column-cards" data-status="${col.key}"></div>
        <button class="add-task-btn" data-status="${col.key}">+ Add a task</button>
      `;

      const cardsWrap = colEl.querySelector('.column-cards');
      tasksInCol.forEach((task, i) => cardsWrap.appendChild(this.buildCard(task, i)));

      colEl.querySelector('.add-task-btn').addEventListener('click', () => this.openNewTaskModal(col.key));

      // drag & drop target
      colEl.addEventListener('dragover', (e) => { e.preventDefault(); colEl.classList.add('drag-over'); });
      colEl.addEventListener('dragleave', () => colEl.classList.remove('drag-over'));
      colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        colEl.classList.remove('drag-over');
        const taskId = e.dataTransfer.getData('text/task-id');
        if (taskId) this.handleDrop(taskId, col.key);
      });

      container.appendChild(colEl);
    });
  },

  buildCard(task, index = 0) {
    const card = document.createElement('div');
    card.className = `task-card priority-${task.priority}`;
    card.draggable = true;
    card.dataset.taskId = task.id;
    card.style.animationDelay = `${Math.min(index, 8) * 35}ms`;

    const assignee = AppState.currentProject.members.find(m => m.id === task.assigneeId);
    const overdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';

    card.innerHTML = `
      <h4>${escapeHtml(task.title)}</h4>
      <div class="task-card-meta">
        <span class="task-due ${overdue ? 'overdue' : ''}">${task.dueDate ? formatDate(task.dueDate) : ''}</span>
        ${assignee ? `<span class="task-assignee-avatar" style="background:${avatarColor(assignee.id || assignee.name)}" title="${escapeHtml(assignee.name)}">${initials(assignee.name)}</span>` : '<span></span>'}
      </div>
    `;

    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/task-id', task.id);
      requestAnimationFrame(() => card.classList.add('dragging'));
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('click', () => TaskDetail.open(task.id));

    return card;
  },

  async handleDrop(taskId, newStatus) {
    const task = AppState.tasks.find(t => t.id === taskId);
    if (!task || task.status === newStatus) return;
    try {
      await Api.moveTask(taskId, newStatus);
      // UI updates via the task:moved socket event (onTaskUpdated), which
      // also covers other viewers' boards; no need to mutate state here.
    } catch (err) {
      Toast.show(err.message);
    }
  },

  openNewTaskModal(status) {
    document.getElementById('nt-title').value = '';
    document.getElementById('nt-desc').value = '';
    document.getElementById('nt-due').value = '';
    document.getElementById('nt-priority').value = 'medium';
    document.getElementById('nt-error').textContent = '';

    const select = document.getElementById('nt-assignee');
    select.innerHTML = '<option value="">Unassigned</option>' +
      AppState.currentProject.members.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');

    this._pendingStatus = status;
    Modals.open('modal-new-task');
  },

  async submitNewTask() {
    const title = document.getElementById('nt-title').value.trim();
    const description = document.getElementById('nt-desc').value.trim();
    const assigneeId = document.getElementById('nt-assignee').value || null;
    const priority = document.getElementById('nt-priority').value;
    const dueDate = document.getElementById('nt-due').value || null;
    const errorEl = document.getElementById('nt-error');

    if (!title) { errorEl.textContent = 'Give the task a title.'; return; }

    try {
      const task = await Api.createTask(AppState.currentProject.id, { title, description, assigneeId, priority, dueDate });
      if (this._pendingStatus && this._pendingStatus !== 'todo') {
        await Api.moveTask(task.id, this._pendingStatus);
      }
      Modals.closeAll();
      // rendering happens via the task:created socket echo back to us too
    } catch (err) {
      errorEl.textContent = err.message;
    }
  },

  openAddMemberModal() {
    document.getElementById('am-email').value = '';
    document.getElementById('am-error').textContent = '';
    Modals.open('modal-add-member');
  },

  async submitAddMember() {
    const email = document.getElementById('am-email').value.trim();
    const errorEl = document.getElementById('am-error');
    if (!email) { errorEl.textContent = 'Enter an email address.'; return; }

    try {
      await Api.addMember(AppState.currentProject.id, email);
      Modals.closeAll();
      const refreshed = await Api.getProject(AppState.currentProject.id);
      AppState.currentProject = refreshed;
      this.renderMembers();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  },

  // ---- real-time handlers, wired from js/socket.js ----
  onTaskCreated(task) {
    if (!AppState.currentProject || task.projectId !== AppState.currentProject.id) return;
    if (!AppState.tasks.find(t => t.id === task.id)) AppState.tasks.push(task);
    this.renderColumns();
  },

  onTaskUpdated(task) {
    if (!AppState.currentProject || task.projectId !== AppState.currentProject.id) return;
    const idx = AppState.tasks.findIndex(t => t.id === task.id);
    if (idx >= 0) AppState.tasks[idx] = task; else AppState.tasks.push(task);
    this.renderColumns();
    if (AppState.currentTaskId === task.id) TaskDetail.refreshFields(task);
  },

  onTaskDeleted(taskId) {
    AppState.tasks = AppState.tasks.filter(t => t.id !== taskId);
    if (AppState.currentProject) this.renderColumns();
    if (AppState.currentTaskId === taskId) Modals.closeAll();
  },

  onMemberAdded(user) {
    if (!AppState.currentProject) return;
    if (!AppState.currentProject.members.find(m => m.id === user.id)) {
      AppState.currentProject.members.push(user);
      this.renderMembers();
    }
  }
};

function initials(name) {
  return (name || '?').split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase();
}
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
// Consistent color per person, drawn from the workshop palette rather
// than a random hash-to-hue — keeps every avatar on-brand.
const AVATAR_PALETTE = ['#4F7A66', '#C6913F', '#B5503A', '#6C7A94', '#8F6A2E', '#3C6E7A'];
function avatarColor(seed) {
  const str = String(seed || '');
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}
