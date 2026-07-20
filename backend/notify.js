// notify.js
// Central helper for creating a notification and pushing it to the
// recipient in real time. Every route that should alert a user
// (assignment, comment, mention, project invite) calls this.

const { nanoid } = require('nanoid');
const db = require('./db');

/**
 * @param {object} io - the socket.io server instance
 * @param {string} userId - recipient user id
 * @param {string} type - short machine-readable type, e.g. 'task_assigned'
 * @param {string} message - human-readable text
 * @param {object} meta - extra data (projectId, taskId, etc.)
 */
function notify(io, userId, type, message, meta = {}) {
  const notification = {
    id: nanoid(),
    userId,
    type,
    message,
    meta,
    read: false,
    createdAt: new Date().toISOString()
  };

  db.get('notifications').push(notification).write();

  // Push instantly to the user if they're connected. Each user socket
  // joins a room named after their own user id on connection (see
  // sockets/index.js), so this reaches every tab/device they have open.
  io.to(`user:${userId}`).emit('notification:new', notification);

  return notification;
}

module.exports = { notify };
