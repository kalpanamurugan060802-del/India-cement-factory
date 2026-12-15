const express = require('express');
const { CustomerOrder, DispatchRecord } = require('../models/SalesDispatchModels');
const { Customer, Product } = require('../models/MasterModels');
const { QualityBatch } = require('../models/QualityModels');
const { nextDocumentNumber } = require('../models/Counter');
const { authenticate, requirePermission } = require('../middleware/auth');
const { recordStockMovement } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate);

// GET /api/sales-dispatch/overview
router.get('/overview', requirePermission('dashboard', 'View'), async (req, res) => {
  const [orders, dispatches, releasedBatches] = await Promise.all([
    CustomerOrder.find().sort({ createdAt: -1 }).populate('createdBy approvedBy', 'name'),
    DispatchRecord.find().sort({ dispatchDate: -1, createdAt: -1 }).populate('createdBy', 'name'),
    QualityBatch.find({ disposition: 'Released' }).sort({ productionDate: 1 }),
  ]);

  const availableBatches = releasedBatches
    .map((b) => ({
      ...b.toObject(),
      availableQuantity: Math.max(0, Number((b.quantity - b.dispatchedQuantity).toFixed(4))),
      unallocatedQuantity: Math.max(0, Number((b.quantity - b.allocatedQuantity).toFixed(4))),
    }))
    .filter((b) => b.availableQuantity > 0);

  res.json({ orders, dispatches, availableBatches });
});

// POST /api/sales-dispatch/orders (FR-012)
router.post('/orders', requirePermission('salesOrders', 'Edit'), async (req, res) => {
  const { customerId, requestedDate, lines, remarks } = req.body;
  const customer = await Customer.findById(customerId);
  if (!customer) return res.status(400).json({ message: 'Valid customer is required.' });
  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ message: 'At least one product line is required.' });
  }

  const resolvedLines = [];
  for (const line of lines) {
    const prod = await Product.findById(line.productId);
    if (!prod) return res.status(400).json({ message: 'Invalid product in order line.' });
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ message: `Order quantity for ${prod.name} must be > 0.` });
    }
    resolvedLines.push({
      product: prod._id,
      productCode: prod.code,
      productName: prod.name,
      productGrade: prod.grade,
      quantity: qty,
      unit: prod.unit,
    });
  }

  const orderNumber = await nextDocumentNumber('CustomerOrder');
  const order = await CustomerOrder.create({
    orderNumber,
    customer: customer._id,
    customerName: customer.name,
    requestedDate: requestedDate ? new Date(requestedDate) : new Date(),
    lines: resolvedLines,
    status: 'Draft',
    remarks: remarks || '',
    createdBy: req.user._id,
  });

  await logAudit({
    module: 'Sales & Dispatch',
    action: 'CREATE_ORDER',
    entityType: 'CustomerOrder',
    entityId: order._id,
    documentNumber: orderNumber,
    user: req.user,
    details: { customer: customer.name },
  });

  res.status(201).json(order);
});

// PATCH /api/sales-dispatch/orders/:id/status (Approve / Reject by Plant Manager; Allocate Released FIFO Stock)
router.patch('/orders/:id/status', requirePermission('salesOrders', 'View'), async (req, res) => {
  const { action, reason } = req.body;
  const order = await CustomerOrder.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Customer order not found.' });

  if (action === 'approve' || action === 'reject') {
    if (req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Only Plant Manager can approve or reject customer orders.' });
    }
    if (action === 'reject' && !String(reason || '').trim()) {
      return res.status(400).json({ message: 'Rejection reason is mandatory.' });
    }
    if (action === 'approve' && order.status !== 'Draft') {
      return res.status(400).json({ message: 'Only Draft orders can be approved.' });
    }
    order.status = action === 'approve' ? 'Approved' : 'Rejected';
    order.rejectionReason = action === 'reject' ? reason.trim() : '';
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
  } else if (action === 'allocate') {
    if (req.permissionLevel !== 'Edit' && req.permissionLevel !== 'Approve' && req.permissionLevel !== 'Full') {
      return res.status(403).json({ message: 'Requires Edit permission to allocate stock.' });
    }
    if (order.status !== 'Approved') {
      return res.status(400).json({ message: 'Order must be Approved before stock allocation.' });
    }

    // SD-04 & QC-05: Pre-validate Released stock availability across all lines before mutating batches
    const allocations = [];
    for (const line of order.lines) {
      let needed = line.quantity - line.allocatedQuantity;
      if (needed <= 0) continue;

      const releasedBatches = await QualityBatch.find({
        product: line.product,
        disposition: 'Released',
      }).sort({ productionDate: 1 });

      for (const batch of releasedBatches) {
        if (needed <= 0) break;
        const freeQty = batch.quantity - batch.allocatedQuantity;
        if (freeQty <= 0) continue;

        const take = Math.min(needed, freeQty);
        allocations.push({ line, batch, take });
        needed = Number((needed - take).toFixed(4));
      }

      if (needed > 0.0001) {
        return res.status(400).json({
          message: `Insufficient Quality-Released stock for ${line.productName} (QC-05 blocks unreleased/On-Hold batches). Short by ${needed} ${line.unit}.`,
        });
      }
    }

    for (const { line, batch, take } of allocations) {
      batch.allocatedQuantity = Number((batch.allocatedQuantity + take).toFixed(4));
      await batch.save();
      line.allocatedQuantity = Number((line.allocatedQuantity + take).toFixed(4));
      order.allocatedBatches.push({
        batchNumber: batch.batchNumber,
        qualityBatchId: batch._id,
        productId: line.product,
        quantity: take,
      });
    }
    order.status = 'Allocated';
  } else {
    return res.status(400).json({ message: 'Unsupported order action.' });
  }

  await order.save();
  await logAudit({
    module: 'Sales & Dispatch',
    action: action.toUpperCase(),
    entityType: 'CustomerOrder',
    entityId: order._id,
    documentNumber: order.orderNumber,
    user: req.user,
    details: { status: order.status, reason: order.rejectionReason },
  });

  res.json(order);
});

// POST /api/sales-dispatch/dispatches (FR-013, SD-06, QC-05)
router.post('/dispatches', requirePermission('dispatch', 'Edit'), async (req, res) => {
  const { customerOrderId, qualityBatchId, vehicleNumber, driverName, quantity, remarks } = req.body;
  if (!vehicleNumber || !String(vehicleNumber).trim()) {
    return res.status(400).json({ message: 'Vehicle number is mandatory for dispatch (SD-06).' });
  }

  const order = await CustomerOrder.findById(customerOrderId);
  if (!order || !['Approved', 'Allocated', 'Dispatched'].includes(order.status)) {
    return res.status(400).json({ message: 'Valid Approved/Allocated customer order is required.' });
  }

  const batch = await QualityBatch.findById(qualityBatchId);
  if (!batch) return res.status(404).json({ message: 'Quality batch not found.' });

  // QC-05 / FR-011 Hard enforcement: block dispatch of unreleased stock
  if (batch.disposition !== 'Released') {
    return res.status(400).json({
      message: `Dispatch blocked (FR-011 / QC-05): Batch ${batch.batchNumber} is "${batch.disposition}". Only Released batches may be dispatched.`,
    });
  }

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Dispatch quantity must be > 0.' });
  }

  const availableInBatch = batch.quantity - batch.dispatchedQuantity;
  if (qty > availableInBatch + 0.0001) {
    return res.status(400).json({
      message: `Batch ${batch.batchNumber} only has ${availableInBatch} ${batch.unit} available for dispatch.`,
    });
  }

  const orderLine = order.lines.find((l) => String(l.product) === String(batch.product));
  if (!orderLine) {
    return res.status(400).json({ message: 'Batch product does not match customer order lines.' });
  }
  const openOrderQty = orderLine.quantity - orderLine.dispatchedQuantity;
  if (qty > openOrderQty + 0.0001) {
    return res.status(400).json({
      message: `Dispatch exceeds remaining order quantity (${openOrderQty} ${orderLine.unit}).`,
    });
  }

  const dispatchNumber = await nextDocumentNumber('Dispatch');

  // Deduct finished goods from Stock Ledger
  await recordStockMovement({
    itemType: 'Product',
    itemId: batch.product,
    itemCode: batch.productCode,
    itemName: batch.productName,
    warehouse: batch.warehouse,
    movementType: 'Dispatch',
    quantity: qty,
    unit: batch.unit,
    sourceReference: dispatchNumber,
    batchNumber: batch.batchNumber,
    remarks: `Dispatched for ${order.orderNumber} via ${vehicleNumber.trim().toUpperCase()}`,
    user: req.user,
    qualityStatus: 'released',
  });

  batch.dispatchedQuantity = Number((batch.dispatchedQuantity + qty).toFixed(4));
  if (batch.allocatedQuantity < batch.dispatchedQuantity) {
    batch.allocatedQuantity = batch.dispatchedQuantity;
  }
  await batch.save();

  orderLine.dispatchedQuantity = Number((orderLine.dispatchedQuantity + qty).toFixed(4));
  if (orderLine.allocatedQuantity < orderLine.dispatchedQuantity) {
    orderLine.allocatedQuantity = orderLine.dispatchedQuantity;
  }
  const allDispatched = order.lines.every((l) => l.dispatchedQuantity >= l.quantity - 0.0001);
  order.status = allDispatched ? 'Dispatched' : 'Allocated';
  await order.save();

  const dispatch = await DispatchRecord.create({
    dispatchNumber,
    customerOrder: order._id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    product: batch.product,
    productName: batch.productName,
    qualityBatch: batch._id,
    batchNumber: batch.batchNumber,
    vehicleNumber: vehicleNumber.trim().toUpperCase(),
    driverName: driverName || '',
    quantity: qty,
    unit: batch.unit,
    deliveryStatus: 'Loaded',
    stockDeducted: true,
    remarks: remarks || '',
    createdBy: req.user._id,
  });

  await logAudit({
    module: 'Sales & Dispatch',
    action: 'CREATE_DISPATCH',
    entityType: 'DispatchRecord',
    entityId: dispatch._id,
    documentNumber: dispatchNumber,
    user: req.user,
    details: {
      orderNumber: order.orderNumber,
      batchNumber: batch.batchNumber,
      vehicleNumber: dispatch.vehicleNumber,
      quantity: qty,
    },
  });

  res.status(201).json(dispatch);
});

// PATCH /api/sales-dispatch/dispatches/:id/delivery-status (SD-08)
router.patch('/dispatches/:id/delivery-status', requirePermission('dispatch', 'Edit'), async (req, res) => {
  const { deliveryStatus } = req.body;
  if (!['Planned', 'Loaded', 'In Transit', 'Delivered'].includes(deliveryStatus)) {
    return res.status(400).json({ message: 'Invalid delivery status.' });
  }
  const dispatch = await DispatchRecord.findById(req.params.id);
  if (!dispatch) return res.status(404).json({ message: 'Dispatch record not found.' });

  dispatch.deliveryStatus = deliveryStatus;
  dispatch.updatedBy = req.user._id;
  await dispatch.save();

  if (deliveryStatus === 'Delivered') {
    const order = await CustomerOrder.findById(dispatch.customerOrder);
    if (order && order.status === 'Dispatched') {
      const pendingDeliveries = await DispatchRecord.countDocuments({
        customerOrder: order._id,
        deliveryStatus: { $ne: 'Delivered' },
      });
      if (pendingDeliveries === 0) {
        order.status = 'Closed';
        await order.save();
      }
    }
  }

  await logAudit({
    module: 'Sales & Dispatch',
    action: 'DELIVERY_STATUS',
    entityType: 'DispatchRecord',
    entityId: dispatch._id,
    documentNumber: dispatch.dispatchNumber,
    user: req.user,
    details: { deliveryStatus },
  });

  res.json(dispatch);
});

module.exports = router;
