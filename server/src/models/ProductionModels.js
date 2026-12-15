const mongoose = require('mongoose');
const { ORGANIZATION, UOMS } = require('../config/constants');

const consumptionLineSchema = new mongoose.Schema({
  material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
  materialCode: { type: String, required: true },
  materialName: { type: String, required: true },
  warehouse: { type: String, required: true, enum: ORGANIZATION.storageLocations },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true, enum: UOMS },
  postedToStock: { type: Boolean, default: false },
  postedAt: { type: Date, default: null },
});

const productionRecordSchema = new mongoose.Schema(
  {
    planNumber: { type: String, required: true, unique: true },
    batchNumber: { type: String, required: true, unique: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    productGrade: { type: String, required: true },
    productionDate: { type: Date, required: true },
    shift: { type: String, required: true, enum: ['Shift A', 'Shift B', 'Shift C'] },
    line: { type: String, required: true },
    processStage: {
      type: String,
      default: 'Cement Milling',
      enum: ['Crushing', 'Raw Milling', 'Kiln', 'Cement Milling', 'Packing'],
    },
    targetWarehouse: {
      type: String,
      default: 'Cement Silo',
      enum: ORGANIZATION.storageLocations,
    },
    plannedOutput: { type: Number, required: true, min: 0.001 },
    actualOutput: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'MT', enum: UOMS },
    consumption: { type: [consumptionLineSchema], default: [] },
    status: {
      type: String,
      enum: ['Planned', 'In Progress', 'Completed', 'Approved', 'Rejected'],
      default: 'Planned',
    },
    rejectionReason: { type: String, default: '' },
    remarks: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = {
  ProductionRecord: mongoose.model('ProductionRecord', productionRecordSchema),
};
