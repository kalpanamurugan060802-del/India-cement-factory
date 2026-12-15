const mongoose = require('mongoose');
const { UOMS } = require('../config/constants');

const orderLineSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productCode: { type: String, required: true },
  productName: { type: String, required: true },
  productGrade: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0.001 },
  allocatedQuantity: { type: Number, default: 0, min: 0 },
  dispatchedQuantity: { type: Number, default: 0, min: 0 },
  unit: { type: String, required: true, enum: UOMS },
});

const customerOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    customerName: { type: String, required: true },
    requestedDate: { type: Date, required: true },
    lines: { type: [orderLineSchema], validate: (v) => v.length > 0 },
    allocatedBatches: [
      {
        batchNumber: String,
        qualityBatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'QualityBatch' },
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        quantity: Number,
      },
    ],
    status: {
      type: String,
      enum: ['Draft', 'Approved', 'Allocated', 'Dispatched', 'Closed', 'Rejected'],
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

const dispatchRecordSchema = new mongoose.Schema(
  {
    dispatchNumber: { type: String, required: true, unique: true },
    customerOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomerOrder', required: true },
    orderNumber: { type: String, required: true },
    customerName: { type: String, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    qualityBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'QualityBatch', required: true },
    batchNumber: { type: String, required: true },
    vehicleNumber: { type: String, required: true, trim: true, uppercase: true },
    driverName: { type: String, default: '', trim: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, required: true, enum: UOMS },
    dispatchDate: { type: Date, default: Date.now },
    deliveryStatus: {
      type: String,
      enum: ['Planned', 'Loaded', 'In Transit', 'Delivered'],
      default: 'Planned',
    },
    stockDeducted: { type: Boolean, default: false },
    remarks: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = {
  CustomerOrder: mongoose.model('CustomerOrder', customerOrderSchema),
  DispatchRecord: mongoose.model('DispatchRecord', dispatchRecordSchema),
};
