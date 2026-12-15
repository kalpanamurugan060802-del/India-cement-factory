const mongoose = require('mongoose');
const {
  MATERIAL_CATEGORIES,
  UOMS,
  ORGANIZATION,
  PRODUCT_GRADES,
} = require('../config/constants');

const materialSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: MATERIAL_CATEGORIES },
    baseUnit: { type: String, required: true, enum: UOMS },
    storageLocation: { type: String, required: true, enum: ORGANIZATION.storageLocations },
    reorderLevel: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    grade: { type: String, required: true, enum: PRODUCT_GRADES },
    packSize: { type: Number, required: true, min: 0 },
    packLabel: { type: String, default: '50 kg bag' },
    unit: { type: String, required: true, enum: UOMS },
    storageLocation: { type: String, default: 'Packing / FG Store', enum: ORGANIZATION.storageLocations },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const supplierSchema = new mongoose.Schema(
  {
    supplierCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    contact: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const customerSchema = new mongoose.Schema(
  {
    customerCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    contact: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const qcParameterSchema = new mongoose.Schema(
  {
    productGrade: { type: String, required: true, enum: PRODUCT_GRADES },
    parameter: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    minLimit: { type: Number, default: null },
    maxLimit: { type: Number, default: null },
    testMethod: { type: String, default: 'IS Standard', trim: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date, default: Date.now },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

qcParameterSchema.index({ productGrade: 1, parameter: 1 }, { unique: true });

module.exports = {
  Material: mongoose.model('Material', materialSchema),
  Product: mongoose.model('Product', productSchema),
  Supplier: mongoose.model('Supplier', supplierSchema),
  Customer: mongoose.model('Customer', customerSchema),
  QCParameter: mongoose.model('QCParameter', qcParameterSchema),
};
