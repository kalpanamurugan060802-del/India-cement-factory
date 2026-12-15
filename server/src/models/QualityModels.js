const mongoose = require('mongoose');
const { PRODUCT_GRADES, UOMS, ORGANIZATION } = require('../config/constants');

/**
 * Quality Batch tracks finished-goods batch disposition (On Hold / Released / Rejected).
 * Default status for every new batch is "On Hold" (QC-03).
 */
const qualityBatchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, unique: true },
    productionRecord: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionRecord', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    productGrade: { type: String, required: true, enum: PRODUCT_GRADES },
    warehouse: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    quantity: { type: Number, required: true, min: 0 },
    allocatedQuantity: { type: Number, default: 0, min: 0 },
    dispatchedQuantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'MT', enum: UOMS },
    productionDate: { type: Date, required: true },
    disposition: {
      type: String,
      enum: ['On Hold', 'Released', 'Rejected'],
      default: 'On Hold',
    },
    dispositionReason: { type: String, default: '' },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

/**
 * Individual laboratory test results per sample/batch (FR-009, FR-010).
 * Retests retain original records (QC-07).
 */
const qualityResultSchema = new mongoose.Schema(
  {
    sampleNumber: { type: String, required: true, unique: true },
    qualityBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'QualityBatch', required: true },
    batchNumber: { type: String, required: true },
    productGrade: { type: String, required: true, enum: PRODUCT_GRADES },
    specification: { type: mongoose.Schema.Types.ObjectId, ref: 'QCParameter', required: true },
    testParameter: { type: String, required: true },
    value: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true },
    minLimit: { type: Number, default: null },
    maxLimit: { type: Number, default: null },
    decision: { type: String, enum: ['Pass', 'Fail'], required: true },
    isRetest: { type: Boolean, default: false },
    retestReason: { type: String, default: '' },
    tester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    testerName: { type: String, required: true },
    testedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = {
  QualityBatch: mongoose.model('QualityBatch', qualityBatchSchema),
  QualityResult: mongoose.model('QualityResult', qualityResultSchema),
};
