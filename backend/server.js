// server.js
// Entry point. Boots Express (REST API + static frontend) and Socket.io
// (real-time updates) on the same HTTP server.

const path = require('path');
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const { PORT } = require('./config');
const { initSockets } = require('./sockets');

const authRoutes = require('./routes/auth');
const notificationRoutes = require('./routes/notifications');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' } // demo setting - lock this down to your real origin in production
});

app.use(cors());
app.use(express.json());

// Routers that need to emit socket events receive `io` via a factory function.
const projectsRoutes = require('./routes/projects')(io);
const tasksRoutes = require('./routes/tasks')(io);
const commentsRoutes = require('./routes/comments')(io);

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api', tasksRoutes);      // /api/projects/:id/tasks, /api/tasks/:id...
app.use('/api', commentsRoutes);   // /api/tasks/:id/comments
app.use('/api/notifications', notificationRoutes);

// Serve the vanilla-JS frontend as static files so the whole app runs
// from a single process/port during development.
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

initSockets(io);

server.listen(PORT, () => {
  console.log(`PM tool server listening on http://localhost:${PORT}`);
});
