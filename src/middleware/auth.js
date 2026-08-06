const { HttpError } = require('../utils/httpError');
const { verifyAdminToken } = require('../utils/jwt');
const { prisma } = require('../config/prisma');

function getTokenFromHeader(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme === 'Bearer' && token) return token;
  return null;
}

async function requireAdmin(req, _res, next) {
  try {
    const token = getTokenFromHeader(req);
    if (!token) throw new HttpError(401, 'Missing admin token');

    const payload = verifyAdminToken(token);
    const admin = await prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        createdAt: true,
        updatedAt: true,
        lastLoginAt: true,
      },
    });

    if (!admin) throw new HttpError(401, 'Admin account not found');

    req.admin = admin;
    next();
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, 'Invalid or expired token'));
  }
}

module.exports = {
  requireAdmin,
};
