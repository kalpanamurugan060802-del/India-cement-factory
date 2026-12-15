const express = require('express');
const { PurchaseRequest, PurchaseOrder, GoodsReceipt } = require('../models/ProcurementModels');
const { Material, Supplier } = require('../models/MasterModels');
const { nextDocumentNumber } = require('../models/Counter');
const { authenticate, requirePermission } = require('../middleware/auth');
const { recordStockMovement } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/procurement/overview
router.get('/overview', requirePermission('procurement', 'View'), async (req, res) => {
  const [prs, pos, grns] = await Promise.all([
    PurchaseRequest.find().sort({ createdAt: -1 }).populate('createdBy', 'name'),
    PurchaseOrder.find().sort({ createdAt: -1 }).populate('createdBy approvedBy', 'name'),
    GoodsReceipt.find().sort({ createdAt: -1 }).populate('createdBy postedBy', 'name'),
  ]);
  res.json({ purchaseRequests: prs, purchaseOrders: pos, goodsReceipts: grns });
});

// --- Purchase Requests ---
router.post('/requests', requirePermission('procurement', 'Edit'), async (req, res) => {
  const { department, lines, remarks } = req.body;
  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ message: 'At least one material line is required.' });
  }

  const resolvedLines = [];
  for (const line of lines) {
    const mat = await Material.findById(line.materialId);
    if (!mat) return res.status(400).json({ message: 'Invalid material selected.' });
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ message: `Quantity for ${mat.name} must be > 0.` });
    }
    resolvedLines.push({
      material: mat._id,
      materialCode: mat.code,
      materialName: mat.name,
      quantity: qty,
      unit: mat.baseUnit,
    });
  }

  const prNumber = await nextDocumentNumber('PurchaseRequest');
  const pr = await PurchaseRequest.create({
    prNumber,
    department: department || 'Production',
    lines: resolvedLines,
    status: req.body.submit ? 'Submitted' : 'Draft',
    remarks: remarks || '',
    createdBy: req.user._id,
  });

  await logAudit({
    module: 'Procurement',
    action: 'CREATE',
    entityType: 'PurchaseRequest',
    entityId: pr._id,
    documentNumber: prNumber,
    user: req.user,
    details: { status: pr.status },
  });

  res.status(201).json(pr);
});

router.patch('/requests/:id/status', requirePermission('procurement', 'View'), async (req, res) => {
  const { action, reason } = req.body;
  const pr = await PurchaseRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ message: 'Purchase request not found.' });

  if (action === 'submit') {
    if (req.permissionLevel !== 'Edit' && req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Requires Edit permission to submit PR.' });
    }
    pr.status = 'Submitted';
  } else if (action === 'approve' || action === 'reject') {
    if (req.user.roleCode !== 'R01' && req.user.roleCode !== 'R08') {
      return res.status(403).json({ message: 'Only Plant Manager can approve/reject Purchase Requests.' });
    }
    if (action === 'reject' && !String(reason || '').trim()) {
      return res.status(400).json({ message: 'Rejection reason is mandatory.' });
    }
    pr.status = action === 'approve' ? 'Approved' : 'Rejected';
    pr.rejectionReason = action === 'reject' ? reason.trim() : '';
    pr.approvedBy = req.user._id;
    pr.approvedAt = new Date();
  } else {
    return res.status(400).json({ message: 'Unsupported action.' });
  }

  await pr.save();
  await logAudit({
    module: 'Procurement',
    action: action.toUpperCase(),
    entityType: 'PurchaseRequest',
    entityId: pr._id,
    documentNumber: pr.prNumber,
    user: req.user,
    details: { status: pr.status, reason: pr.rejectionReason },
  });

  res.json(pr);
});

// --- Purchase Orders ---
router.post('/orders', requirePermission('procurement', 'Edit'), async (req, res) => {
  const { supplierId, sourcePRId, expectedDate, lines, remarks, submit } = req.body;
  const supplier = await Supplier.findById(supplierId);
  if (!supplier) return res.status(400).json({ message: 'Valid supplier is required.' });
  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ message: 'At least one PO line is required.' });
  }

  let sourcePR = null;
  if (sourcePRId) {
    sourcePR = await PurchaseRequest.findById(sourcePRId);
    if (!sourcePR || sourcePR.status !== 'Approved') {
      return res.status(400).json({ message: 'Source Purchase Request must be Approved.' });
    }
  }

  let totalValue = 0;
  const resolvedLines = [];
  for (const line of lines) {
    const mat = await Material.findById(line.materialId);
    if (!mat) return res.status(400).json({ message: 'Invalid material in PO line.' });
    const qty = Number(line.quantity);
    const unitPrice = Number(line.unitPrice || 0);
    if (!Number.isFinite(qty) || qty <= 0 || unitPrice < 0) {
      return res.status(400).json({ message: `Invalid quantity or price for ${mat.name}.` });
    }
    totalValue += qty * unitPrice;
    resolvedLines.push({
      material: mat._id,
      materialCode: mat.code,
      materialName: mat.name,
      quantity: qty,
      receivedQuantity: 0,
      unit: mat.baseUnit,
      unitPrice,
    });
  }

  const poNumber = await nextDocumentNumber('PurchaseOrder');
  const po = await PurchaseOrder.create({
    poNumber,
    sourcePR: sourcePR ? sourcePR._id : null,
    prNumber: sourcePR ? sourcePR.prNumber : '',
    supplier: supplier._id,
    supplierName: supplier.name,
    expectedDate: expectedDate || null,
    lines: resolvedLines,
    totalValue,
    status: submit ? 'Submitted' : 'Draft',
    remarks: remarks || '',
    createdBy: req.user._id,
  });

  if (sourcePR) {
    sourcePR.status = 'Converted';
    await sourcePR.save();
  }

  await logAudit({
    module: 'Procurement',
    action: 'CREATE',
    entityType: 'PurchaseOrder',
    entityId: po._id,
    documentNumber: poNumber,
    user: req.user,
    details: { supplier: supplier.name, totalValue, status: po.status },
  });

  res.status(201).json(po);
});

router.patch('/orders/:id/status', requirePermission('procurement', 'View'), async (req, res) => {
  const { action, reason } = req.body;
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });

  if (action === 'submit') {
    if (req.permissionLevel !== 'Edit' && req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Requires Edit permission to submit PO.' });
    }
    if (po.status !== 'Draft') {
      return res.status(400).json({ message: 'Only Draft POs can be submitted.' });
    }
    po.status = 'Submitted';
  } else if (action === 'approve' || action === 'cancel') {
    if (req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Only Plant Manager can approve or cancel POs.' });
    }
    if (action === 'cancel' && !String(reason || '').trim()) {
      return res.status(400).json({ message: 'Cancellation/rejection reason is mandatory.' });
    }
    if (action === 'approve') {
      if (po.status !== 'Submitted') {
        return res.status(400).json({ message: 'Only Submitted POs can be approved.' });
      }
      po.status = 'Approved';
      po.approvedBy = req.user._id;
      po.approvedAt = new Date();
    } else {
      po.status = 'Cancelled';
      po.rejectionReason = reason.trim();
    }
  } else {
    return res.status(400).json({ message: 'Unsupported PO action.' });
  }

  await po.save();
  await logAudit({
    module: 'Procurement',
    action: action.toUpperCase(),
    entityType: 'PurchaseOrder',
    entityId: po._id,
    documentNumber: po.poNumber,
    user: req.user,
    details: { status: po.status, reason: po.rejectionReason },
  });

  res.json(po);
});

// --- Goods Receipts (GRN) ---
// Stores Officer (inventory Edit) creates & posts GRN against Approved PO (PRC-05: Receipt without PO blocked)
router.post('/receipts', requirePermission('inventory', 'Edit'), async (req, res) => {
  const { purchaseOrderId, materialId, receivedQty, acceptedQty, rejectedQty = 0, discrepancyNote } = req.body;
  const po = await PurchaseOrder.findById(purchaseOrderId);
  if (!po) {
    return res.status(400).json({ message: 'Receipt without valid Purchase Order is not allowed (PRC-05).' });
  }
  if (!['Approved', 'Partly Received'].includes(po.status)) {
    return res.status(400).json({ message: `PO ${po.poNumber} must be Approved before receiving goods.` });
  }

  const poLine = po.lines.find((l) => String(l.material) === String(materialId));
  if (!poLine) {
    return res.status(400).json({ message: 'Material does not exist on the selected Purchase Order.' });
  }

  const rec = Number(receivedQty);
  const acc = Number(acceptedQty);
  const rej = Number(rejectedQty || 0);
  if (!Number.isFinite(rec) || rec <= 0 || acc < 0 || rej < 0 || Math.abs(acc + rej - rec) > 0.001) {
    return res.status(400).json({
      message: 'Accepted + Rejected quantities must equal Received quantity and be >= 0.',
    });
  }

  // PRC-06: Over-receipt tolerance 0%
  const remaining = poLine.quantity - poLine.receivedQuantity;
  if (acc > remaining + 0.0001) {
    return res.status(400).json({
      message: `Over-receipt blocked (PRC-06). Remaining open quantity on ${po.poNumber} is ${remaining} ${poLine.unit}.`,
    });
  }

  const mat = await Material.findById(materialId);
  const receiptNumber = await nextDocumentNumber('GoodsReceipt');
  const grn = await GoodsReceipt.create({
    receiptNumber,
    purchaseOrder: po._id,
    poNumber: po.poNumber,
    supplierName: po.supplierName,
    material: mat._id,
    materialCode: mat.code,
    materialName: mat.name,
    unit: mat.baseUnit,
    storageLocation: mat.storageLocation,
    receivedQty: rec,
    acceptedQty: acc,
    rejectedQty: rej,
    discrepancyNote: discrepancyNote || '',
    status: 'Inspected',
    createdBy: req.user._id,
    inspectedBy: req.user._id,
  });

  await logAudit({
    module: 'Procurement',
    action: 'CREATE_GRN',
    entityType: 'GoodsReceipt',
    entityId: grn._id,
    documentNumber: receiptNumber,
    user: req.user,
    details: { poNumber: po.poNumber, receivedQty: rec, acceptedQty: acc, rejectedQty: rej },
  });

  res.status(201).json(grn);
});

// Post GRN -> Updates Stock Ledger ONLY upon authorized receipt posting (Workflow step 11)
router.post('/receipts/:id/post', requirePermission('inventory', 'Edit'), async (req, res) => {
  const grn = await GoodsReceipt.findById(req.params.id);
  if (!grn) return res.status(404).json({ message: 'Goods receipt not found.' });
  if (grn.status === 'Posted') {
    return res.status(400).json({ message: 'Goods receipt already posted (duplicate posting prevented).' });
  }
  if (grn.status !== 'Inspected') {
    return res.status(400).json({ message: 'Goods receipt must be Inspected before posting.' });
  }

  const po = await PurchaseOrder.findById(grn.purchaseOrder);
  const poLine = po.lines.find((l) => String(l.material) === String(grn.material));
  if (!poLine) return res.status(400).json({ message: 'PO line mismatch.' });

  if (grn.acceptedQty > 0) {
    await recordStockMovement({
      itemType: 'Material',
      itemId: grn.material,
      itemCode: grn.materialCode,
      itemName: grn.materialName,
      warehouse: grn.storageLocation,
      movementType: 'Goods receipt',
      quantity: grn.acceptedQty,
      unit: grn.unit,
      sourceReference: grn.receiptNumber,
      remarks: `GRN posted from ${grn.poNumber}`,
      user: req.user,
    });
  }

  poLine.receivedQuantity = Number((poLine.receivedQuantity + grn.acceptedQty).toFixed(4));
  const allClosed = po.lines.every((l) => l.receivedQuantity >= l.quantity - 0.0001);
  po.status = allClosed ? 'Closed' : 'Partly Received';
  await po.save();

  grn.status = 'Posted';
  grn.postedBy = req.user._id;
  grn.postedAt = new Date();
  await grn.save();

  await logAudit({
    module: 'Procurement',
    action: 'POST_GRN',
    entityType: 'GoodsReceipt',
    entityId: grn._id,
    documentNumber: grn.receiptNumber,
    user: req.user,
    details: { acceptedQty: grn.acceptedQty, poStatus: po.status },
  });

  res.json({ grn, po });
});

module.exports = router;
