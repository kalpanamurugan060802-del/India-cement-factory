const express = require('express');
const { ProductionRecord } = require('../models/ProductionModels');
const { Product, Material } = require('../models/MasterModels');
const { QualityBatch } = require('../models/QualityModels');
const { nextDocumentNumber } = require('../models/Counter');
const { authenticate, requirePermission } = require('../middleware/auth');
const { recordStockMovement } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/production/records
router.get('/records', requirePermission('production', 'View'), async (req, res) => {
  const records = await ProductionRecord.find()
    .sort({ productionDate: -1, createdAt: -1 })
    .populate('createdBy approvedBy', 'name');
  res.json(records);
});

// POST /api/production/records (Create Production Plan + Batch)
router.post('/records', requirePermission('production', 'Edit'), async (req, res) => {
  const { productId, productionDate, shift, line, processStage, plannedOutput, targetWarehouse, remarks } = req.body;
  const product = await Product.findById(productId);
  if (!product) return res.status(400).json({ message: 'Valid product is required.' });

  const planned = Number(plannedOutput);
  if (!Number.isFinite(planned) || planned <= 0) {
    return res.status(400).json({ message: 'Planned output must be > 0.' });
  }

  // PRD-08: Back-dated entry limit (1 day)
  const pDate = new Date(productionDate || Date.now());
  const minAllowed = new Date();
  minAllowed.setDate(minAllowed.getDate() - 2);
  if (pDate < minAllowed) {
    return res.status(400).json({ message: 'Back-dated production entry beyond 1 day is restricted (PRD-08).' });
  }

  const planNumber = await nextDocumentNumber('ProductionPlan');
  const batchNumber = await nextDocumentNumber('Batch');

  const record = await ProductionRecord.create({
    planNumber,
    batchNumber,
    product: product._id,
    productCode: product.code,
    productName: product.name,
    productGrade: product.grade,
    productionDate: pDate,
    shift,
    line,
    processStage: processStage || 'Cement Milling',
    targetWarehouse: targetWarehouse || product.storageLocation,
    plannedOutput: planned,
    actualOutput: 0,
    unit: product.unit,
    status: 'Planned',
    remarks: remarks || '',
    createdBy: req.user._id,
  });

  await logAudit({
    module: 'Production',
    action: 'CREATE_PLAN',
    entityType: 'ProductionRecord',
    entityId: record._id,
    documentNumber: planNumber,
    user: req.user,
    details: { batchNumber, product: product.code, shift, line, plannedOutput: planned },
  });

  res.status(201).json(record);
});

// POST /api/production/records/:id/consume (FR-008: Record material consumption -> reduces stock on posting)
router.post('/records/:id/consume', requirePermission('production', 'Edit'), async (req, res) => {
  const { materialId, warehouse, quantity } = req.body;
  const record = await ProductionRecord.findById(req.params.id);
  if (!record) return res.status(404).json({ message: 'Production record not found.' });
  if (!['Planned', 'In Progress'].includes(record.status)) {
    return res.status(400).json({ message: 'Consumption can only be posted for Planned or In Progress batches.' });
  }

  const mat = await Material.findById(materialId);
  if (!mat) return res.status(400).json({ message: 'Valid material is required.' });
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Consumption quantity must be > 0.' });
  }

  const targetWh = warehouse || mat.storageLocation;
  await recordStockMovement({
    itemType: 'Material',
    itemId: mat._id,
    itemCode: mat.code,
    itemName: mat.name,
    warehouse: targetWh,
    movementType: 'Issue to production',
    quantity: qty,
    unit: mat.baseUnit,
    sourceReference: record.planNumber,
    batchNumber: record.batchNumber,
    remarks: `Consumed in batch ${record.batchNumber}`,
    user: req.user,
  });

  record.consumption.push({
    material: mat._id,
    materialCode: mat.code,
    materialName: mat.name,
    warehouse: targetWh,
    quantity: qty,
    unit: mat.baseUnit,
    postedToStock: true,
    postedAt: new Date(),
  });
  if (record.status === 'Planned') {
    record.status = 'In Progress';
  }
  await record.save();

  await logAudit({
    module: 'Production',
    action: 'POST_CONSUMPTION',
    entityType: 'ProductionRecord',
    entityId: record._id,
    documentNumber: record.batchNumber,
    user: req.user,
    details: { material: mat.code, quantity: qty, warehouse: targetWh },
  });

  res.json(record);
});

// PATCH /api/production/records/:id/status (Start / Complete / Approve / Reject)
router.patch('/records/:id/status', requirePermission('production', 'View'), async (req, res) => {
  const { action, actualOutput, reason } = req.body;
  const record = await ProductionRecord.findById(req.params.id);
  if (!record) return res.status(404).json({ message: 'Production record not found.' });

  if (action === 'start') {
    if (req.permissionLevel !== 'Edit' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Requires Production Edit permission.' });
    }
    record.status = 'In Progress';
  } else if (action === 'complete') {
    if (req.permissionLevel !== 'Edit' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Requires Production Edit permission.' });
    }
    if (record.status === 'Completed' || record.status === 'Approved') {
      return res.status(400).json({ message: 'Batch already completed (duplicate posting blocked).' });
    }
    const actual = Number(actualOutput);
    if (!Number.isFinite(actual) || actual <= 0) {
      return res.status(400).json({ message: 'Actual output must be > 0 to complete production.' });
    }
    record.actualOutput = actual;
    record.status = 'Completed';

    // Post finished goods to stock as On Hold (QC-03) and create QualityBatch
    await recordStockMovement({
      itemType: 'Product',
      itemId: record.product,
      itemCode: record.productCode,
      itemName: record.productName,
      warehouse: record.targetWarehouse,
      movementType: 'Production receipt',
      quantity: actual,
      unit: record.unit,
      sourceReference: record.planNumber,
      batchNumber: record.batchNumber,
      remarks: `Completed batch ${record.batchNumber} (${record.shift})`,
      user: req.user,
      qualityStatus: 'onHold',
    });

    const existingQBatch = await QualityBatch.findOne({ batchNumber: record.batchNumber });
    if (!existingQBatch) {
      await QualityBatch.create({
        batchNumber: record.batchNumber,
        productionRecord: record._id,
        product: record.product,
        productCode: record.productCode,
        productName: record.productName,
        productGrade: record.productGrade,
        warehouse: record.targetWarehouse,
        quantity: actual,
        unit: record.unit,
        productionDate: record.productionDate,
        disposition: 'On Hold',
        dispositionReason: 'New batch awaiting QC sampling & release (QC-03)',
      });
    }
  } else if (action === 'approve' || action === 'reject') {
    if (req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Only Plant Manager can approve or reject production records.' });
    }
    if (action === 'reject' && !String(reason || '').trim()) {
      return res.status(400).json({ message: 'Rejection reason is mandatory.' });
    }
    record.status = action === 'approve' ? 'Approved' : 'Rejected';
    record.rejectionReason = action === 'reject' ? reason.trim() : '';
    record.approvedBy = req.user._id;
    record.approvedAt = new Date();
  } else {
    return res.status(400).json({ message: 'Unsupported action.' });
  }

  await record.save();
  await logAudit({
    module: 'Production',
    action: action.toUpperCase(),
    entityType: 'ProductionRecord',
    entityId: record._id,
    documentNumber: record.batchNumber,
    user: req.user,
    details: { status: record.status, actualOutput: record.actualOutput, reason: record.rejectionReason },
  });

  res.json(record);
});

module.exports = router;
