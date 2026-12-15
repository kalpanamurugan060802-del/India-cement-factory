const express = require('express');
const { QualityBatch, QualityResult } = require('../models/QualityModels');
const { QCParameter } = require('../models/MasterModels');
const { nextDocumentNumber } = require('../models/Counter');
const { authenticate, requirePermission } = require('../middleware/auth');
const { updateBatchStockDisposition } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/quality/overview
router.get('/overview', requirePermission('qualityControl', 'View'), async (req, res) => {
  const [batches, results, specs] = await Promise.all([
    QualityBatch.find().sort({ productionDate: -1, createdAt: -1 }).populate('decidedBy', 'name'),
    QualityResult.find().sort({ testedAt: -1 }).limit(150),
    QCParameter.find({ active: true }).sort({ productGrade: 1, parameter: 1 }),
  ]);
  res.json({ batches, results, specs });
});

// POST /api/quality/results (FR-009, FR-010, QC-07)
router.post('/results', requirePermission('qualityControl', 'Edit'), async (req, res) => {
  const { qualityBatchId, specificationId, value, isRetest = false, retestReason = '' } = req.body;
  const batch = await QualityBatch.findById(qualityBatchId);
  if (!batch) return res.status(404).json({ message: 'Quality batch not found.' });

  const spec = await QCParameter.findById(specificationId);
  if (!spec || spec.productGrade !== batch.productGrade) {
    return res.status(400).json({ message: 'Approved QC specification for this product grade is required (FR-010).' });
  }

  const numVal = Number(value);
  if (!Number.isFinite(numVal) || numVal < 0) {
    return res.status(400).json({ message: 'Test value must be >= 0.' });
  }

  if (isRetest && !String(retestReason || '').trim()) {
    return res.status(400).json({ message: 'Retest reason is mandatory (QC-07).' });
  }

  // Automatic evaluation against Quality-approved limits (FR-010)
  const aboveMin = spec.minLimit === null || spec.minLimit === undefined || numVal >= spec.minLimit;
  const belowMax = spec.maxLimit === null || spec.maxLimit === undefined || numVal <= spec.maxLimit;
  const decision = aboveMin && belowMax ? 'Pass' : 'Fail';

  const sampleNumber = await nextDocumentNumber('QualitySample');
  const result = await QualityResult.create({
    sampleNumber,
    qualityBatch: batch._id,
    batchNumber: batch.batchNumber,
    productGrade: batch.productGrade,
    specification: spec._id,
    testParameter: spec.parameter,
    value: numVal,
    unit: spec.unit,
    minLimit: spec.minLimit,
    maxLimit: spec.maxLimit,
    decision,
    isRetest: Boolean(isRetest),
    retestReason: isRetest ? retestReason.trim() : '',
    tester: req.user._id,
    testerName: req.user.name,
  });

  await logAudit({
    module: 'Quality Control',
    action: isRetest ? 'RETEST' : 'TEST_RECORDED',
    entityType: 'QualityResult',
    entityId: result._id,
    documentNumber: sampleNumber,
    user: req.user,
    details: { batchNumber: batch.batchNumber, parameter: spec.parameter, value: numVal, decision },
  });

  res.status(201).json(result);
});

// PATCH /api/quality/batches/:id/disposition (FR-011, QC-02, QC-04: Quality Control Officer only)
router.patch('/batches/:id/disposition', requirePermission('qualityControl', 'Edit'), async (req, res) => {
  if (req.user.roleCode !== 'R05' && req.user.roleCode !== 'R08') {
    return res.status(403).json({ message: 'Only Quality Control Officer can release or reject batches (QC-04).' });
  }
  const { disposition, reason = '' } = req.body;
  if (!['Released', 'On Hold', 'Rejected'].includes(disposition)) {
    return res.status(400).json({ message: 'Invalid batch disposition.' });
  }
  if (disposition === 'Rejected' && !String(reason).trim()) {
    return res.status(400).json({ message: 'Rejection reason is mandatory.' });
  }

  const batch = await QualityBatch.findById(req.params.id);
  if (!batch) return res.status(404).json({ message: 'Batch not found.' });

  if (batch.dispatchedQuantity > 0 && disposition !== 'Released') {
    return res.status(400).json({ message: 'Cannot hold or reject a batch that already has dispatched stock.' });
  }

  const prevDisposition = batch.disposition;
  batch.disposition = disposition;
  batch.dispositionReason = String(reason).trim() || `Marked ${disposition} by Quality`;
  batch.decidedBy = req.user._id;
  batch.decidedAt = new Date();
  await batch.save();

  if (prevDisposition !== disposition) {
    await updateBatchStockDisposition({
      productId: batch.product,
      warehouse: batch.warehouse,
      quantity: batch.quantity - batch.dispatchedQuantity,
      fromStatus: prevDisposition,
      toStatus: disposition,
    });
  }

  await logAudit({
    module: 'Quality Control',
    action: `BATCH_${disposition.toUpperCase().replace(' ', '_')}`,
    entityType: 'QualityBatch',
    entityId: batch._id,
    documentNumber: batch.batchNumber,
    user: req.user,
    details: { from: prevDisposition, to: disposition, reason: batch.dispositionReason },
  });

  res.json(batch);
});

module.exports = router;
