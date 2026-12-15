const AuditLog = require('../models/AuditLog');

/**
 * Records create, update, approve, reject, and status-change events (FR-015).
 */
async function logAudit({
  module,
  action,
  entityType,
  entityId = '',
  documentNumber = '',
  user = null,
  details = {},
}) {
  try {
    await AuditLog.create({
      module,
      action,
      entityType,
      entityId: String(entityId || ''),
      documentNumber: String(documentNumber || ''),
      user: user ? user._id : null,
      userId: user ? user.userId : 'SYSTEM',
      userName: user ? user.name : 'System',
      roleName: user ? user.roleName : 'System',
      details,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit entry:', err.message);
  }
}

module.exports = { logAudit };
