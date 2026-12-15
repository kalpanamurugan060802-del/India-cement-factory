const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { ACCESS_MATRIX, ORGANIZATION, ROLES } = require('../config/constants');
const { logAudit } = require('../services/auditService');

const router = express.Router();

function getUserPermissions(roleCode) {
  const perms = {};
  for (const [mod, matrix] of Object.entries(ACCESS_MATRIX)) {
    perms[mod] = matrix[roleCode] || 'None';
  }
  return perms;
}

// POST /api/auth/login (FR-001, SYS-01..SYS-04)
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email/User ID and password are required.' });
  }

  const identifier = String(email).trim();
  const user = await User.findOne({
    $or: [{ email: identifier.toLowerCase() }, { userId: identifier.toUpperCase() }],
  }).select('+passwordHash');

  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }
  if (!user.active) {
    return res.status(403).json({ message: 'Account is deactivated. Contact System Administrator.' });
  }
  if (user.isLocked()) {
    return res.status(423).json({
      message: 'Account temporarily locked after 5 failed login attempts (SYS-03). Try again in 15 minutes.',
    });
  }

  const valid = await user.comparePassword(password);
  if (!valid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();
    return res.status(401).json({
      message:
        user.failedLoginAttempts >= 5
          ? 'Account locked after 5 failed login attempts.'
          : `Invalid credentials. Attempt ${user.failedLoginAttempts} of 5.`,
    });
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const token = jwt.sign(
    { id: user._id, roleCode: user.roleCode },
    process.env.JWT_SECRET || 'cfms_salem_dev_secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  await logAudit({
    module: 'Auth',
    action: 'LOGIN',
    entityType: 'User',
    entityId: user._id,
    documentNumber: user.userId,
    user,
    details: { role: user.roleName },
  });

  return res.json({
    token,
    user: {
      id: user._id,
      userId: user.userId,
      name: user.name,
      email: user.email,
      roleCode: user.roleCode,
      roleName: user.roleName,
      department: user.department,
    },
    permissions: getUserPermissions(user.roleCode),
    organization: ORGANIZATION,
  });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      userId: req.user.userId,
      name: req.user.name,
      email: req.user.email,
      roleCode: req.user.roleCode,
      roleName: req.user.roleName,
      department: req.user.department,
    },
    permissions: getUserPermissions(req.user.roleCode),
    organization: ORGANIZATION,
  });
});

// GET /api/auth/demo-accounts (for internship evaluation & testing)
router.get('/demo-accounts', async (req, res) => {
  const users = await User.find({ active: true })
    .select('userId name email roleCode roleName department')
    .sort({ roleCode: 1 });
  res.json({ accounts: users, roles: ROLES });
});

module.exports = router;
