const mongoose = require('mongoose');

/**
 * Audit Log (FR-015): Records create, update, approve, reject, status-change events.
 */
const auditLogSchema = new mongoose.Schema(
  {
    module: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: '' },
    documentNumber: { type: String, default: '' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    userId: { type: String, default: 'SYSTEM' },
    userName: { type: String, default: 'System' },
    roleName: { type: String, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ module: 1, timestamp: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
