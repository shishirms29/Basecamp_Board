// js/api.js
// Thin wrapper around fetch(). Every call automatically attaches the
// bearer token and throws a readable Error on non-2xx responses so
// screen code can just `.catch(err => showError(err.message))`.

const Api = {
  async _request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (AppState.token) headers['Authorization'] = `Bearer ${AppState.token}`;

    const res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    if (res.status === 204) return null;

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  },

  get(path) { return this._request('GET', path); },
  post(path, body) { return this._request('POST', path, body); },
  patch(path, body) { return this._request('PATCH', path, body); },
  del(path) { return this._request('DELETE', path); },

  // ---- auth ----
  register: (name, email, password) => Api.post('/auth/register', { name, email, password }),
  login: (email, password) => Api.post('/auth/login', { email, password }),
  searchUsers: (search) => Api.get(`/auth/users?search=${encodeURIComponent(search || '')}`),

  // ---- projects ----
  listProjects: () => Api.get('/projects'),
  createProject: (name, description) => Api.post('/projects', { name, description }),
  getProject: (id) => Api.get(`/projects/${id}`),
  addMember: (projectId, email) => Api.post(`/projects/${projectId}/members`, { email }),

  // ---- tasks ----
  listTasks: (projectId) => Api.get(`/projects/${projectId}/tasks`),
  createTask: (projectId, task) => Api.post(`/projects/${projectId}/tasks`, task),
  updateTask: (taskId, updates) => Api.patch(`/tasks/${taskId}`, updates),
  moveTask: (taskId, status) => Api.patch(`/tasks/${taskId}/status`, { status }),
  assignTask: (taskId, assigneeId) => Api.patch(`/tasks/${taskId}/assign`, { assigneeId }),
  deleteTask: (taskId) => Api.del(`/tasks/${taskId}`),

  // ---- comments ----
  listComments: (taskId) => Api.get(`/tasks/${taskId}/comments`),
  postComment: (taskId, text, mentions) => Api.post(`/tasks/${taskId}/comments`, { text, mentions }),

  // ---- notifications ----
  listNotifications: () => Api.get('/notifications'),
  markNotificationRead: (id) => Api.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => Api.patch('/notifications/read-all')
};
