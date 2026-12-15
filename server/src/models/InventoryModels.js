const mongoose = require('mongoose');
const { MOVEMENT_TYPES, ORGANIZATION, UOMS } = require('../config/constants');

/**
 * Current stock balance per item + warehouse + quality status.
 * Direct manual edits are forbidden; updated only via inventoryService.recordMovement().
 */
const stockBalanceSchema = new mongoose.Schema(
  {
    itemType: { type: String, required: true, enum: ['Material', 'Product'] },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    itemCode: { type: String, required: true },
    itemName: { type: String, required: true },
    warehouse: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    unit: { type: String, required: true, enum: UOMS },
    quantity: { type: Number, required: true, default: 0, min: 0 },
    releasedQuantity: { type: Number, default: 0, min: 0 },
    onHoldQuantity: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

stockBalanceSchema.index({ itemType: 1, itemId: 1, warehouse: 1 }, { unique: true });

/**
 * Immutable Stock Movement Ledger (FR-006 / INV-01)
 */
const stockTransactionSchema = new mongoose.Schema(
  {
    transactionNumber: { type: String, required: true, unique: true },
    itemType: { type: String, required: true, enum: ['Material', 'Product'] },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    itemCode: { type: String, required: true },
    itemName: { type: String, required: true },
    warehouse: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    toWarehouse: { type: String, default: '' },
    movementType: { type: String, required: true, enum: MOVEMENT_TYPES },
    direction: { type: String, required: true, enum: ['IN', 'OUT'] },
    quantity: { type: Number, required: true, min: 0.001 },
    balanceAfter: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true, enum: UOMS },
    sourceReference: { type: String, required: true },
    batchNumber: { type: String, default: '' },
    remarks: { type: String, default: '' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const stockAdjustmentSchema = new mongoose.Schema(
  {
    adjustmentNumber: { type: String, required: true, unique: true },
    itemType: { type: String, required: true, enum: ['Material', 'Product'] },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    itemCode: { type: String, required: true },
    itemName: { type: String, required: true },
    warehouse: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    adjustmentType: { type: String, required: true, enum: ['Adjustment (+)', 'Adjustment (-)'] },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, required: true, enum: UOMS },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Approved', 'Posted', 'Rejected'],
      default: 'Draft',
    },
    rejectionReason: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = {
  StockBalance: mongoose.model('StockBalance', stockBalanceSchema),
  StockTransaction: mongoose.model('StockTransaction', stockTransactionSchema),
  StockAdjustment: mongoose.model('StockAdjustment', stockAdjustmentSchema),
};
