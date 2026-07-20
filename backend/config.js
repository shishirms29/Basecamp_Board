// config.js
// Central place for environment-driven settings. In production, set these
// via real environment variables instead of the fallback defaults.

module.exports = {
  PORT: process.env.PORT || 4000,
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-change-me-in-production',
  JWT_EXPIRES_IN: '7d'
};
