const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

function signAdminToken(admin) {
  return jwt.sign(
    {
      sub: admin.id,
      email: admin.email,
      role: 'admin',
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
      audience: env.ADMIN_JWT_AUDIENCE,
      issuer: env.ADMIN_JWT_ISSUER,
    }
  );
}

function verifyAdminToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    audience: env.ADMIN_JWT_AUDIENCE,
    issuer: env.ADMIN_JWT_ISSUER,
  });
}

module.exports = {
  signAdminToken,
  verifyAdminToken,
};
