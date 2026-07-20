// db.js
// Lightweight JSON file database (lowdb v1, synchronous, no native build step).
// Swap this file out for a real database (Postgres/Mongo) later without
// touching the routes much, since all access goes through the exported
// helper functions below.

const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');

const adapter = new FileSync(path.join(__dirname, 'data', 'db.json'));
const db = low(adapter);

db.defaults({
  users: [],
  projects: [],
  tasks: [],
  comments: [],
  notifications: []
}).write();

module.exports = db;
