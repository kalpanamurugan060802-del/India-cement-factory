const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { authenticate, requirePermission } = require('../middleware/auth');
const { ORGANIZATION, ROLES, ACCESS_MATRIX, NUMBER_SERIES } = require('../config/constants');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/admin/config (System Configuration & Access Matrix from CWB)
router.get('/config', async (req, res) => {
  res.json({
    organization: ORGANIZATION,
    roles: ROLES,
    accessMatrix: ACCESS_MATRIX,
    numberSeries: NUMBER_SERIES,
  });
});

// GET /api/admin/users
router.get('/users', requirePermission('userAdmin', 'View'), async (req, res) => {
  const users = await User.find().sort({ roleCode: 1, name: 1 });
  res.json(users);
});

// POST /api/admin/users
router.post('/users', requirePermission('userAdmin', 'Full'), async (req, res) => {
  const { userId, name, email, password, roleCode, department } = req.body;
  if (!userId || !name || !email || !password || !roleCode) {
    return res.status(400).json({ message: 'All mandatory user fields must be filled.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters (SYS-02).' });
  }
  if (!ROLES[roleCode]) {
    return res.status(400).json({ message: 'Invalid role code.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await User.create({
    userId: userId.trim().toUpperCase(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    roleCode,
    roleName: ROLES[roleCode],
    department: department || 'Salem Plant',
    active: true,
  });

  await logAudit({
    module: 'User & Role Admin',
    action: 'CREATE',
    entityType: 'User',
    entityId: created._id,
    documentNumber: created.userId,
    user: req.user,
    details: { roleCode, roleName: created.roleName },
  });

  res.status(201).json(created);
});

// PATCH /api/admin/users/:id/toggle
router.patch('/users/:id/toggle', requirePermission('userAdmin', 'Full'), async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  target.active = !target.active;
  target.failedLoginAttempts = 0;
  target.lockUntil = null;
  await target.save();

  await logAudit({
    module: 'User & Role Admin',
    action: target.active ? 'ACTIVATE' : 'DEACTIVATE',
    entityType: 'User',
    entityId: target._id,
    documentNumber: target.userId,
    user: req.user,
    details: { active: target.active },
  });

  res.json(target);
});

// GET /api/admin/audit-logs (FR-015)
router.get('/audit-logs', requirePermission('auditLog', 'View'), async (req, res) => {
  const { module, limit = 100 } = req.query;
  const query = module ? { module } : {};
  const logs = await AuditLog.find(query)
    .sort({ timestamp: -1 })
    .limit(Math.min(Number(limit) || 100, 500));
  res.json(logs);
});

module.exports = router;
