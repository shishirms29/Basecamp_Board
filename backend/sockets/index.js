// sockets/index.js
// Wires up Socket.io: authenticates the connecting socket with the same
// JWT used for REST calls, puts the user in a personal room (for
// notifications) and lets the client join/leave project board rooms
// (for live task/comment updates) as they navigate between boards.

const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

function initSockets(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Missing authentication token.'));
    try {
      socket.user = jwt.verify(token, JWT_SECRET);
      next();
    } catch (err) {
      next(new Error('Invalid or expired token.'));
    }
  });

  io.on('connection', (socket) => {
    // personal room -> used by notify() to push notifications instantly
    socket.join(`user:${socket.user.id}`);

    // client tells us which project board it's currently looking at
    socket.on('project:join', (projectId) => {
      socket.join(`project:${projectId}`);
    });

    socket.on('project:leave', (projectId) => {
      socket.leave(`project:${projectId}`);
    });

    // lightweight "X is typing a comment" indicator for a task
    socket.on('task:typing', ({ projectId, taskId }) => {
      socket.to(`project:${projectId}`).emit('task:typing', {
        taskId, userId: socket.user.id, userName: socket.user.name
      });
    });
  });
}

module.exports = { initSockets };
