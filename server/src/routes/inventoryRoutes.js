const express = require('express');
const { StockBalance, StockTransaction, StockAdjustment } = require('../models/InventoryModels');
const { Material, Product } = require('../models/MasterModels');
const { nextDocumentNumber } = require('../models/Counter');
const { authenticate, requirePermission } = require('../middleware/auth');
const { recordStockMovement } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/inventory/overview
router.get('/overview', requirePermission('inventory', 'View'), async (req, res) => {
  const [balances, transactions, adjustments, materials] = await Promise.all([
    StockBalance.find().sort({ itemType: 1, itemCode: 1 }),
    StockTransaction.find().sort({ timestamp: -1 }).limit(150),
    StockAdjustment.find().sort({ createdAt: -1 }).populate('createdBy approvedBy', 'name'),
    Material.find().select('code reorderLevel'),
  ]);

  const reorderMap = Object.fromEntries(materials.map((m) => [m.code, m.reorderLevel]));
  const enrichedBalances = balances.map((b) => {
    const reorderLevel = b.itemType === 'Material' ? reorderMap[b.itemCode] ?? 0 : 0;
    return {
      ...b.toObject(),
      reorderLevel,
      belowReorder: b.itemType === 'Material' && reorderLevel > 0 && b.quantity < reorderLevel,
    };
  });

  res.json({ balances: enrichedBalances, transactions, adjustments });
});

// POST /api/inventory/transfer (INV-04)
router.post('/transfer', requirePermission('inventory', 'Edit'), async (req, res) => {
  const { itemType, itemId, fromWarehouse, toWarehouse, quantity, remarks } = req.body;
  const model = itemType === 'Product' ? Product : Material;
  const item = await model.findById(itemId);
  if (!item) return res.status(400).json({ message: 'Valid item is required.' });

  const ref = `TRF-${Date.now().toString().slice(-6)}`;
  const result = await recordStockMovement({
    itemType: itemType === 'Product' ? 'Product' : 'Material',
    itemId: item._id,
    itemCode: item.code,
    itemName: item.name,
    warehouse: fromWarehouse,
    toWarehouse,
    movementType: 'Transfer',
    quantity: Number(quantity),
    unit: itemType === 'Product' ? item.unit : item.baseUnit,
    sourceReference: ref,
    remarks,
    user: req.user,
  });

  await logAudit({
    module: 'Inventory',
    action: 'TRANSFER',
    entityType: 'StockTransaction',
    documentNumber: ref,
    user: req.user,
    details: { itemCode: item.code, fromWarehouse, toWarehouse, quantity },
  });

  res.status(201).json(result);
});

// POST /api/inventory/adjustments (INV-03: requires Plant Manager approval before posting)
router.post('/adjustments', requirePermission('inventory', 'Edit'), async (req, res) => {
  const { itemType, itemId, warehouse, adjustmentType, quantity, reason } = req.body;
  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ message: 'Reason is mandatory for stock adjustments.' });
  }
  const model = itemType === 'Product' ? Product : Material;
  const item = await model.findById(itemId);
  if (!item) return res.status(400).json({ message: 'Valid item is required.' });

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Adjustment quantity must be > 0.' });
  }

  const adjustmentNumber = await nextDocumentNumber('StockAdjustment');
  const adj = await StockAdjustment.create({
    adjustmentNumber,
    itemType: itemType === 'Product' ? 'Product' : 'Material',
    itemId: item._id,
    itemCode: item.code,
    itemName: item.name,
    warehouse,
    adjustmentType,
    quantity: qty,
    unit: itemType === 'Product' ? item.unit : item.baseUnit,
    reason: reason.trim(),
    status: 'Submitted',
    createdBy: req.user._id,
  });

  await logAudit({
    module: 'Inventory',
    action: 'CREATE_ADJUSTMENT',
    entityType: 'StockAdjustment',
    entityId: adj._id,
    documentNumber: adjustmentNumber,
    user: req.user,
    details: { adjustmentType, quantity: qty, warehouse },
  });

  res.status(201).json(adj);
});

// PATCH /api/inventory/adjustments/:id/status (Plant Manager approves & posts)
router.patch('/adjustments/:id/status', requirePermission('inventory', 'View'), async (req, res) => {
  if (req.user.roleCode !== 'R01' && req.user.roleCode !== 'R08') {
    return res.status(403).json({ message: 'Only Plant Manager can approve or reject stock adjustments (INV-03).' });
  }
  const { action, reason } = req.body;
  const adj = await StockAdjustment.findById(req.params.id);
  if (!adj) return res.status(404).json({ message: 'Stock adjustment not found.' });
  if (adj.status !== 'Submitted') {
    return res.status(400).json({ message: 'Only Submitted adjustments can be reviewed.' });
  }

  if (action === 'reject') {
    if (!String(reason || '').trim()) {
      return res.status(400).json({ message: 'Rejection reason is mandatory.' });
    }
    adj.status = 'Rejected';
    adj.rejectionReason = reason.trim();
    adj.approvedBy = req.user._id;
    adj.approvedAt = new Date();
    await adj.save();
  } else if (action === 'approve') {
    await recordStockMovement({
      itemType: adj.itemType,
      itemId: adj.itemId,
      itemCode: adj.itemCode,
      itemName: adj.itemName,
      warehouse: adj.warehouse,
      movementType: adj.adjustmentType,
      quantity: adj.quantity,
      unit: adj.unit,
      sourceReference: adj.adjustmentNumber,
      remarks: adj.reason,
      user: req.user,
    });
    adj.status = 'Posted';
    adj.approvedBy = req.user._id;
    adj.approvedAt = new Date();
    await adj.save();
  } else {
    return res.status(400).json({ message: 'Invalid action.' });
  }

  await logAudit({
    module: 'Inventory',
    action: action === 'approve' ? 'APPROVE_POST_ADJUSTMENT' : 'REJECT_ADJUSTMENT',
    entityType: 'StockAdjustment',
    entityId: adj._id,
    documentNumber: adj.adjustmentNumber,
    user: req.user,
    details: { status: adj.status, reason: adj.rejectionReason },
  });

  res.json(adj);
});

module.exports = router;
