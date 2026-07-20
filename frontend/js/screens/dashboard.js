// js/screens/dashboard.js
// Screen: Dashboard / project list (#screen-dashboard)

const Dashboard = {
  init() {
    document.getElementById('new-project-btn').addEventListener('click', () => this.openNewProjectModal());
    document.getElementById('np-submit').addEventListener('click', () => this.submitNewProject());
  },

  async show() {
    App.showScreen('dashboard');
    try {
      AppState.projects = await Api.listProjects();
      this.render();
    } catch (err) {
      Toast.show(err.message);
    }
  },

  render() {
    const grid = document.getElementById('project-grid');
    const empty = document.getElementById('dashboard-empty');
    grid.innerHTML = '';

    if (AppState.projects.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    AppState.projects.forEach((project, i) => {
      const pct = project.taskCount ? Math.round((project.doneCount / project.taskCount) * 100) : 0;
      const card = document.createElement('div');
      card.className = 'project-card';
      card.style.animationDelay = `${Math.min(i, 10) * 40}ms`;
      card.innerHTML = `
        <h3>${escapeHtml(project.name)}</h3>
        <p>${escapeHtml(project.description || 'No description yet.')}</p>
        <div class="project-progress-bar"><div class="project-progress-fill" style="width:${pct}%"></div></div>
        <div class="project-meta">
          <span>${project.taskCount} task${project.taskCount === 1 ? '' : 's'}</span>
          <span>${pct}% done</span>
        </div>
      `;
      card.addEventListener('click', () => Board.show(project.id));
      grid.appendChild(card);
    });
  },

  openNewProjectModal() {
    document.getElementById('np-name').value = '';
    document.getElementById('np-desc').value = '';
    document.getElementById('np-error').textContent = '';
    Modals.open('modal-new-project');
  },

  async submitNewProject() {
    const name = document.getElementById('np-name').value.trim();
    const description = document.getElementById('np-desc').value.trim();
    const errorEl = document.getElementById('np-error');

    if (!name) { errorEl.textContent = 'Give your project a name.'; return; }

    try {
      await Api.createProject(name, description);
      Modals.closeAll();
      this.show();
    } catch (err) {
      errorEl.textContent = err.message;
    }
  }
};

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}
