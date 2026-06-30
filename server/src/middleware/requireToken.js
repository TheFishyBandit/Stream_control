const tokens = require('../tokens');

// Token-gate for HTTP routes (currently just /api/upload). Accepts the token
// via header or query string so the frontend can use either.
module.exports = function requireToken(req, res, next) {
  const token = req.get('x-mod-token') || req.query.token;
  if (!tokens.isValidToken(token)) {
    return res.status(403).json({ error: 'invalid or missing token' });
  }
  req.modLabel = tokens.labelFor(token);
  next();
};
