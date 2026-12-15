const express = require('express');
const { Material, Product, Supplier, Customer, QCParameter } = require('../models/MasterModels');
const { authenticate, requirePermission } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');
const { MATERIAL_CATEGORIES, UOMS, PRODUCT_GRADES, ORGANIZATION } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

// GET /api/masters/all - consolidated master lists for dropdowns & views
router.get('/all', requirePermission('dashboard', 'View'), async (req, res) => {
  const [materials, products, suppliers, customers, qcParameters] = await Promise.all([
    Material.find().sort({ code: 1 }),
    Product.find().sort({ code: 1 }),
    Supplier.find().sort({ supplierCode: 1 }),
    Customer.find().sort({ customerCode: 1 }),
    QCParameter.find().sort({ productGrade: 1, parameter: 1 }),
  ]);
  res.json({
    materials,
    products,
    suppliers,
    customers,
    qcParameters,
    enums: {
      categories: MATERIAL_CATEGORIES,
      uoms: UOMS,
      grades: PRODUCT_GRADES,
      storageLocations: ORGANIZATION.storageLocations,
      productionLines: ORGANIZATION.productionLines,
      shifts: ORGANIZATION.shifts,
    },
  });
});

// Materials CRUD
router.post('/materials', requirePermission('masterData', 'Edit'), async (req, res) => {
  const { code, name, category, baseUnit, storageLocation, reorderLevel = 0 } = req.body;
  if (!code || !name || !category || !baseUnit || !storageLocation) {
    return res.status(400).json({ message: 'All mandatory Material fields are required.' });
  }
  const mat = await Material.create({
    code: code.trim().toUpperCase(),
    name: name.trim(),
    category,
    baseUnit,
    storageLocation,
    reorderLevel: Math.max(0, Number(reorderLevel) || 0),
  });
  await logAudit({
    module: 'Master Data',
    action: 'CREATE',
    entityType: 'Material',
    entityId: mat._id,
    documentNumber: mat.code,
    user: req.user,
    details: { name: mat.name, category },
  });
  res.status(201).json(mat);
});

// Products CRUD
router.post('/products', requirePermission('masterData', 'Edit'), async (req, res) => {
  const { code, name, grade, packSize, packLabel, unit, storageLocation } = req.body;
  if (!code || !name || !grade || packSize === undefined || !unit) {
    return res.status(400).json({ message: 'All mandatory Product fields are required.' });
  }
  const prod = await Product.create({
    code: code.trim().toUpperCase(),
    name: name.trim(),
    grade,
    packSize: Math.max(0, Number(packSize)),
    packLabel: packLabel || '50 kg bag',
    unit,
    storageLocation: storageLocation || 'Packing / FG Store',
  });
  await logAudit({
    module: 'Master Data',
    action: 'CREATE',
    entityType: 'Product',
    entityId: prod._id,
    documentNumber: prod.code,
    user: req.user,
    details: { name: prod.name, grade },
  });
  res.status(201).json(prod);
});

// Suppliers CRUD
router.post('/suppliers', requirePermission('masterData', 'Edit'), async (req, res) => {
  const { supplierCode, name, contact, address } = req.body;
  if (!supplierCode || !name || !contact) {
    return res.status(400).json({ message: 'Supplier code, name, and contact are required.' });
  }
  const sup = await Supplier.create({
    supplierCode: supplierCode.trim().toUpperCase(),
    name: name.trim(),
    contact: contact.trim(),
    address: address || '',
  });
  await logAudit({
    module: 'Master Data',
    action: 'CREATE',
    entityType: 'Supplier',
    entityId: sup._id,
    documentNumber: sup.supplierCode,
    user: req.user,
    details: { name: sup.name },
  });
  res.status(201).json(sup);
});

// Customers CRUD
router.post('/customers', requirePermission('masterData', 'Edit'), async (req, res) => {
  const { customerCode, name, contact, address } = req.body;
  if (!customerCode || !name || !contact) {
    return res.status(400).json({ message: 'Customer code, name, and contact are required.' });
  }
  const cus = await Customer.create({
    customerCode: customerCode.trim().toUpperCase(),
    name: name.trim(),
    contact: contact.trim(),
    address: address || '',
  });
  await logAudit({
    module: 'Master Data',
    action: 'CREATE',
    entityType: 'Customer',
    entityId: cus._id,
    documentNumber: cus.customerCode,
    user: req.user,
    details: { name: cus.name },
  });
  res.status(201).json(cus);
});

// QC Parameters (FR-010: Quality limits approved by authorized Quality representative only)
router.post('/qc-parameters', requirePermission('qualityControl', 'Edit'), async (req, res) => {
  const { productGrade, parameter, unit, minLimit, maxLimit, testMethod } = req.body;
  if (!productGrade || !parameter || !unit) {
    return res.status(400).json({ message: 'Product grade, parameter, and unit are required.' });
  }
  const spec = await QCParameter.findOneAndUpdate(
    { productGrade, parameter: parameter.trim() },
    {
      productGrade,
      parameter: parameter.trim(),
      unit: unit.trim(),
      minLimit: minLimit !== '' && minLimit !== null && minLimit !== undefined ? Number(minLimit) : null,
      maxLimit: maxLimit !== '' && maxLimit !== null && maxLimit !== undefined ? Number(maxLimit) : null,
      testMethod: testMethod || 'IS Standard',
      approvedBy: req.user._id,
      approvedAt: new Date(),
      active: true,
    },
    { upsert: true, returnDocument: 'after' }
  );
  await logAudit({
    module: 'Quality Control',
    action: 'UPDATE_SPEC',
    entityType: 'QCParameter',
    entityId: spec._id,
    documentNumber: `${productGrade}-${parameter}`,
    user: req.user,
    details: { minLimit: spec.minLimit, maxLimit: spec.maxLimit },
  });
  res.status(201).json(spec);
});

module.exports = router;
