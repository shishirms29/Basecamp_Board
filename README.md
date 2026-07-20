# Basecamp Board — a Trello/Asana-style project management tool

Group projects, assignable tasks on a kanban board, in-task comments with
@mentions, live notifications, and real-time updates over WebSockets
(Socket.io) — no page refresh required.

## Stack

- **Backend:** Node.js, Express, Socket.io, JWT auth, bcrypt password hashing.
  Data is stored in a JSON file via `lowdb` so the whole thing runs with
  zero external database setup — swap `backend/db.js` for Postgres/Mongo
  later without touching route logic much.
- **Frontend:** Plain HTML/CSS/JS (no build step, no framework) so every
  screen is its own readable file. Talks to the backend over REST + a
  persistent Socket.io connection.

## Project structure

```
pm-tool/
├── backend/
│   ├── server.js              # entrypoint: Express + Socket.io + static frontend
│   ├── config.js              # env vars (port, JWT secret)
│   ├── db.js                  # JSON-file database setup
│   ├── notify.js              # creates + pushes a notification in one call
│   ├── middleware/auth.js     # JWT verification middleware
│   ├── sockets/index.js       # socket auth, room join/leave, typing events
│   └── routes/
│       ├── auth.js            # register / login / user search
│       ├── projects.js        # create project, list, add member
│       ├── tasks.js           # create/update/move/assign/delete task
│       ├── comments.js        # list/post comments on a task
│       └── notifications.js   # list notifications, mark read
└── frontend/
    ├── index.html             # single page shell — all screens live here as sections/modals
    ├── css/styles.css
    └── js/
        ├── state.js           # shared in-memory app state
        ├── api.js              # fetch wrapper for the REST API
        ├── socket.js           # Socket.io client + event routing
        ├── toast.js            # popup notifications
        ├── modals.js           # shared modal open/close helper
        ├── app.js              # boot + screen switching
        └── screens/
            ├── auth.js         # login / register screen
            ├── dashboard.js    # project grid screen
            ├── board.js        # kanban board screen (drag & drop)
            ├── taskDetail.js   # task modal: fields + comments + mentions
            └── notifications.js  # notification bell dropdown
```

## Running it

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:4000** — the backend also serves the
frontend as static files, so there's only one process/port to run.

Set `PORT` and `JWT_SECRET` environment variables in production instead
of relying on the defaults in `config.js`.

## How the real-time layer works

1. On login, the browser opens one Socket.io connection, authenticated
   with the same JWT used for REST calls (`sockets/index.js` verifies it
   and joins the socket to a personal `user:<id>` room).
2. Opening a project board joins a `project:<id>` room
   (`RealTime.joinProject` in `frontend/js/socket.js`).
3. Every task/comment mutation in the REST routes both saves to the DB
   **and** emits to `project:<id>`, so every teammate looking at that
   board updates instantly — no polling.
4. Assignments, comments, and project invites also call `notify()`,
   which saves a notification row and emits it straight to the
   recipient's `user:<id>` room, powering the bell icon in real time
   even if they're not on that board.

## Feature checklist

- [x] Register / log in (JWT)
- [x] Create group projects, invite members by email
- [x] Kanban board with drag-and-drop between To do / In progress / Done
- [x] Create, edit, assign, prioritize, and delete tasks
- [x] Comment thread per task with @mention detection
- [x] Live "someone is typing" indicator in the comment box
- [x] Real-time notifications (assignment, comment, mention, project invite)
- [x] Everything syncs live across open tabs/users via Socket.io

## Suggested next steps

- Swap `lowdb` for Postgres/Mongo for production durability and concurrency.
- Add password reset / email verification.
- Add per-project custom columns instead of the fixed 3-column board.
- Add file attachments on tasks.
