// routes/tasks.js
// Screen: Board (frontend/js/screens/board.js) - task cards & drag between columns
// Screen: Task detail modal (frontend/js/screens/taskDetail.js) - edit/assign
// Every mutation emits a socket event to `project:<id>` so all open boards
// for that project update live, and notifies the assignee directly.

const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { notify } = require('../notify');

module.exports = function tasksRouter(io) {
  const router = express.Router();
  router.use(requireAuth);

  function assertMember(project, userId) {
    return project && project.memberIds.includes(userId);
  }

  // GET /api/projects/:projectId/tasks
  router.get('/projects/:projectId/tasks', (req, res) => {
    const project = db.get('projects').find({ id: req.params.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }
    const tasks = db.get('tasks').filter({ projectId: req.params.projectId }).value();
    res.json(tasks);
  });

  // POST /api/projects/:projectId/tasks - create a task
  router.post('/projects/:projectId/tasks', (req, res) => {
    const project = db.get('projects').find({ id: req.params.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }

    const { title, description, assigneeId, dueDate, priority } = req.body;
    if (!title) return res.status(400).json({ error: 'Task title is required.' });

    const task = {
      id: nanoid(),
      projectId: project.id,
      title,
      description: description || '',
      status: 'todo',
      priority: priority || 'medium',
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      createdBy: req.user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.get('tasks').push(task).write();
    io.to(`project:${project.id}`).emit('task:created', task);

    if (task.assigneeId && task.assigneeId !== req.user.id) {
      notify(io, task.assigneeId, 'task_assigned', `${req.user.name} assigned you "${task.title}"`, {
        projectId: project.id, taskId: task.id
      });
    }

    res.status(201).json(task);
  });

  // PATCH /api/tasks/:id - update fields (title/description/priority/dueDate)
  router.patch('/tasks/:id', (req, res) => {
    const task = db.get('tasks').find({ id: req.params.id }).value();
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const project = db.get('projects').find({ id: task.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }

    const allowed = ['title', 'description', 'priority', 'dueDate'];
    const updates = {};
    allowed.forEach(key => {
      if (key in req.body) updates[key] = req.body[key];
    });
    updates.updatedAt = new Date().toISOString();

    db.get('tasks').find({ id: task.id }).assign(updates).write();
    const updated = db.get('tasks').find({ id: task.id }).value();

    io.to(`project:${project.id}`).emit('task:updated', updated);
    res.json(updated);
  });

  // PATCH /api/tasks/:id/status - move a task between columns (drag & drop)
  router.patch('/tasks/:id/status', (req, res) => {
    const task = db.get('tasks').find({ id: req.params.id }).value();
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const project = db.get('projects').find({ id: task.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }

    const { status } = req.body;
    if (!project.columns.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${project.columns.join(', ')}` });
    }

    db.get('tasks').find({ id: task.id }).assign({ status, updatedAt: new Date().toISOString() }).write();
    const updated = db.get('tasks').find({ id: task.id }).value();

    io.to(`project:${project.id}`).emit('task:moved', updated);
    res.json(updated);
  });

  // PATCH /api/tasks/:id/assign - assign/reassign a teammate
  router.patch('/tasks/:id/assign', (req, res) => {
    const task = db.get('tasks').find({ id: req.params.id }).value();
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const project = db.get('projects').find({ id: task.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }

    const { assigneeId } = req.body;
    if (assigneeId && !project.memberIds.includes(assigneeId)) {
      return res.status(400).json({ error: 'Assignee must be a project member.' });
    }

    db.get('tasks').find({ id: task.id }).assign({ assigneeId: assigneeId || null, updatedAt: new Date().toISOString() }).write();
    const updated = db.get('tasks').find({ id: task.id }).value();

    io.to(`project:${project.id}`).emit('task:updated', updated);

    if (assigneeId && assigneeId !== req.user.id) {
      notify(io, assigneeId, 'task_assigned', `${req.user.name} assigned you "${task.title}"`, {
        projectId: project.id, taskId: task.id
      });
    }

    res.json(updated);
  });

  // DELETE /api/tasks/:id
  router.delete('/tasks/:id', (req, res) => {
    const task = db.get('tasks').find({ id: req.params.id }).value();
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const project = db.get('projects').find({ id: task.projectId }).value();
    if (!assertMember(project, req.user.id)) {
      return res.status(403).json({ error: 'You do not have access to this project.' });
    }

    db.get('tasks').remove({ id: task.id }).write();
    db.get('comments').remove({ taskId: task.id }).write();

    io.to(`project:${project.id}`).emit('task:deleted', { id: task.id, projectId: project.id });
    res.status(204).end();
  });

  return router;
};
