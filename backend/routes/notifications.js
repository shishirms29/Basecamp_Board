// routes/notifications.js
// Screen: Notification bell / dropdown (frontend/js/screens/notifications.js)

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// GET /api/notifications - newest first
router.get('/', (req, res) => {
  const notifications = db.get('notifications')
    .filter({ userId: req.user.id })
    .sortBy('createdAt')
    .reverse()
    .value();
  res.json(notifications);
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', (req, res) => {
  const notification = db.get('notifications').find({ id: req.params.id, userId: req.user.id }).value();
  if (!notification) return res.status(404).json({ error: 'Notification not found.' });

  db.get('notifications').find({ id: notification.id }).assign({ read: true }).write();
  res.json({ ...notification, read: true });
});

// PATCH /api/notifications/read-all
router.patch('/read-all', (req, res) => {
  db.get('notifications').filter({ userId: req.user.id, read: false })
    .each(n => { n.read = true; }).write();
  res.json({ ok: true });
});

module.exports = router;
