const mongoose = require('mongoose');
const { UOMS, ORGANIZATION } = require('../config/constants');

const purchaseRequestLineSchema = new mongoose.Schema({
  material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
  materialCode: { type: String, required: true },
  materialName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true, enum: UOMS },
});

const purchaseRequestSchema = new mongoose.Schema(
  {
    prNumber: { type: String, required: true, unique: true },
    requestDate: { type: Date, default: Date.now },
    department: { type: String, default: 'Production' },
    lines: { type: [purchaseRequestLineSchema], validate: (v) => v.length > 0 },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Approved', 'Converted', 'Rejected'],
      default: 'Draft',
    },
    remarks: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const purchaseOrderLineSchema = new mongoose.Schema({
  material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
  materialCode: { type: String, required: true },
  materialName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0.001 },
  receivedQuantity: { type: Number, default: 0, min: 0 },
  unit: { type: String, required: true, enum: UOMS },
  unitPrice: { type: Number, default: 0, min: 0 },
});

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true },
    sourcePR: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseRequest', default: null },
    prNumber: { type: String, default: '' },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    supplierName: { type: String, required: true },
    orderDate: { type: Date, default: Date.now },
    expectedDate: { type: Date, default: null },
    lines: { type: [purchaseOrderLineSchema], validate: (v) => v.length > 0 },
    totalValue: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Approved', 'Partly Received', 'Closed', 'Cancelled'],
      default: 'Draft',
    },
    rejectionReason: { type: String, default: '' },
    remarks: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const goodsReceiptSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true },
    poNumber: { type: String, required: true },
    supplierName: { type: String, required: true },
    receiptDate: { type: Date, default: Date.now },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    materialCode: { type: String, required: true },
    materialName: { type: String, required: true },
    unit: { type: String, required: true, enum: UOMS },
    storageLocation: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    receivedQty: { type: Number, required: true, min: 0.001 },
    acceptedQty: { type: Number, required: true, min: 0 },
    rejectedQty: { type: Number, default: 0, min: 0 },
    discrepancyNote: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Draft', 'Inspected', 'Posted', 'Rejected'],
      default: 'Draft',
    },
    rejectionReason: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    inspectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    postedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = {
  PurchaseRequest: mongoose.model('PurchaseRequest', purchaseRequestSchema),
  PurchaseOrder: mongoose.model('PurchaseOrder', purchaseOrderSchema),
  GoodsReceipt: mongoose.model('GoodsReceipt', goodsReceiptSchema),
};
