// routes/comments.js
// Screen: Task detail modal - comment thread (frontend/js/screens/taskDetail.js)
// Lets teammates communicate inside a task. Broadcasts new comments live
// and notifies the task's assignee (and @mentioned members).

const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { notify } = require('../notify');

module.exports = function commentsRouter(io) {
  const router = express.Router();
  router.use(requireAuth);

  function assertAccess(taskId, userId) {
    const task = db.get('tasks').find({ id: taskId }).value();
    if (!task) return { task: null, project: null };
    const project = db.get('projects').find({ id: task.projectId }).value();
    if (!project || !project.memberIds.includes(userId)) return { task, project: null };
    return { task, project };
  }

  // GET /api/tasks/:taskId/comments
  router.get('/tasks/:taskId/comments', (req, res) => {
    const { task, project } = assertAccess(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    if (!project) return res.status(403).json({ error: 'You do not have access to this task.' });

    const comments = db.get('comments').filter({ taskId: task.id }).sortBy('createdAt').value();
    res.json(comments);
  });

  // POST /api/tasks/:taskId/comments  { text, mentions: [userId,...] }
  router.post('/tasks/:taskId/comments', (req, res) => {
    const { task, project } = assertAccess(req.params.taskId, req.user.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    if (!project) return res.status(403).json({ error: 'You do not have access to this task.' });

    const { text, mentions } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Comment text cannot be empty.' });
    }

    const comment = {
      id: nanoid(),
      taskId: task.id,
      projectId: project.id,
      userId: req.user.id,
      userName: req.user.name,
      text: text.trim(),
      mentions: Array.isArray(mentions) ? mentions.filter(id => project.memberIds.includes(id)) : [],
      createdAt: new Date().toISOString()
    };

    db.get('comments').push(comment).write();
    io.to(`project:${project.id}`).emit('comment:new', comment);

    // notify the assignee (if they didn't write the comment themselves)
    if (task.assigneeId && task.assigneeId !== req.user.id) {
      notify(io, task.assigneeId, 'new_comment', `${req.user.name} commented on "${task.title}"`, {
        projectId: project.id, taskId: task.id
      });
    }

    // notify anyone explicitly @mentioned
    comment.mentions.forEach(userId => {
      if (userId !== req.user.id && userId !== task.assigneeId) {
        notify(io, userId, 'mention', `${req.user.name} mentioned you on "${task.title}"`, {
          projectId: project.id, taskId: task.id
        });
      }
    });

    res.status(201).json(comment);
  });

  return router;
};
