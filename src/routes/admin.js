const express = require('express');
const bcrypt = require('bcryptjs');
const { prisma } = require('../config/prisma');
const { asyncHandler } = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { adminLoginSchema } = require('../validators/admin.validator');
const { signAdminToken } = require('../utils/jwt');
const { getDashboardStats } = require('../services/appointment.service');

const router = express.Router();

router.post('/login', validate(adminLoginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const admin = await prisma.adminUser.findUnique({
    where: { email },
  });

  if (!admin) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) {
    throw new HttpError(401, 'Invalid email or password');
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signAdminToken(admin);

  return res.json({
    success: true,
    message: 'Logged in successfully',
    data: {
      token,
      admin: {
        id: admin.id,
        email: admin.email,
      },
    },
  });
}));

router.get('/dashboard', requireAdmin, asyncHandler(async (_req, res) => {
  const data = await getDashboardStats();
  return res.json({
    success: true,
    data,
  });
}));

module.exports = router;
