const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ACCESS_MATRIX, PERMISSION_RANK } = require('../config/constants');

/**
 * Verifies JWT bearer token and attaches active user to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'cfms_salem_dev_secret');
    const user = await User.findById(decoded.id);
    if (!user || !user.active) {
      return res.status(401).json({ message: 'User account is inactive or no longer exists.' });
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Session expired or invalid token. Please log in again.' });
  }
}

/**
 * Role-based access control middleware per CWB Access Matrix (FR-002).
 * @param {string} moduleKey - Key in ACCESS_MATRIX
 * @param {'View'|'Edit'|'Approve'|'Full'} minLevel - Minimum required permission level
 */
function requirePermission(moduleKey, minLevel = 'View') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const matrixRow = ACCESS_MATRIX[moduleKey];
    if (!matrixRow) {
      return res.status(500).json({ message: `Unknown permission module: ${moduleKey}` });
    }
    const grantedLevel = matrixRow[req.user.roleCode] || 'None';
    if ((PERMISSION_RANK[grantedLevel] || 0) < (PERMISSION_RANK[minLevel] || 0)) {
      return res.status(403).json({
        message: `Access denied for role ${req.user.roleName} (${grantedLevel}). Requires ${minLevel} access on ${moduleKey}.`,
      });
    }
    req.permissionLevel = grantedLevel;
    return next();
  };
}

module.exports = { authenticate, requirePermission };
