// routes/projects.js
// Screen: Dashboard / Project list (frontend/js/screens/dashboard.js)
// Screen: Project settings - members panel (frontend/js/screens/board.js)
// Handles creating group projects and managing membership.

const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { notify } = require('../notify');

module.exports = function projectsRouter(io) {
  const router = express.Router();
  router.use(requireAuth);

  function projectForUser(project) {
    // attach lightweight counts the dashboard cards need
    const taskCount = db.get('tasks').filter({ projectId: project.id }).size().value();
    const doneCount = db.get('tasks').filter({ projectId: project.id, status: 'done' }).size().value();
    return { ...project, taskCount, doneCount };
  }

  // GET /api/projects - all projects the current user owns or is a member of
  router.get('/', (req, res) => {
    const projects = db.get('projects')
      .filter(p => p.ownerId === req.user.id || p.memberIds.includes(req.user.id))
      .value()
      .map(projectForUser);
    res.json(projects);
  });

  // POST /api/projects - create a new group project
  router.post('/', (req, res) => {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Project name is required.' });

    const project = {
      id: nanoid(),
      name,
      description: description || '',
      ownerId: req.user.id,
      memberIds: [req.user.id],
      columns: ['todo', 'in_progress', 'done'], // simple fixed board columns
      createdAt: new Date().toISOString()
    };

    db.get('projects').push(project).write();
    res.status(201).json(projectForUser(project));
  });

  // GET /api/projects/:id - single project detail (must be a member)
  router.get('/:id', (req, res) => {
    const project = db.get('projects').find({ id: req.params.id }).value();
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    if (!project.memberIds.includes(req.user.id)) {
      return res.status(403).json({ error: 'You are not a member of this project.' });
    }

    const members = db.get('users').filter(u => project.memberIds.includes(u.id))
      .value().map(u => ({ id: u.id, name: u.name, email: u.email }));

    res.json({ ...projectForUser(project), members });
  });

  // POST /api/projects/:id/members - add a teammate by email
  router.post('/:id/members', (req, res) => {
    const project = db.get('projects').find({ id: req.params.id }).value();
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    if (project.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Only the project owner can add members.' });
    }

    const { email } = req.body;
    const user = db.get('users').find({ email: (email || '').toLowerCase() }).value();
    if (!user) return res.status(404).json({ error: 'No user found with that email.' });

    if (project.memberIds.includes(user.id)) {
      return res.status(409).json({ error: 'That person is already on the project.' });
    }

    db.get('projects').find({ id: project.id }).assign({
      memberIds: [...project.memberIds, user.id]
    }).write();

    notify(io, user.id, 'project_invite', `${req.user.name} added you to "${project.name}"`, {
      projectId: project.id
    });

    // let everyone already viewing the board know the member list changed
    io.to(`project:${project.id}`).emit('project:member_added', { projectId: project.id, user: { id: user.id, name: user.name, email: user.email } });

    res.status(201).json({ id: user.id, name: user.name, email: user.email });
  });

  return router;
};
