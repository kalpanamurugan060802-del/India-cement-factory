const express = require('express');
const { authenticate, requirePermission } = require('../middleware/auth');
const { Material } = require('../models/MasterModels');
const { PurchaseOrder, GoodsReceipt } = require('../models/ProcurementModels');
const { StockBalance, StockTransaction, StockAdjustment } = require('../models/InventoryModels');
const { ProductionRecord } = require('../models/ProductionModels');
const { QualityBatch, QualityResult } = require('../models/QualityModels');
const { CustomerOrder, DispatchRecord } = require('../models/SalesDispatchModels');
const AuditLog = require('../models/AuditLog');

const router = express.Router();
router.use(authenticate);

// GET /api/dashboard/summary
router.get('/summary', requirePermission('dashboard', 'View'), async (req, res) => {
  const [
    productionRecords,
    balances,
    materials,
    qualityBatches,
    qualityResults,
    dispatches,
    orders,
    pendingPOs,
    pendingAdjustments,
    recentLogs,
  ] = await Promise.all([
    ProductionRecord.find().sort({ productionDate: -1 }).limit(14),
    StockBalance.find(),
    Material.find(),
    QualityBatch.find(),
    QualityResult.find(),
    DispatchRecord.find().sort({ dispatchDate: -1 }),
    CustomerOrder.find(),
    PurchaseOrder.countDocuments({ status: 'Submitted' }),
    StockAdjustment.countDocuments({ status: 'Submitted' }),
    AuditLog.find().sort({ timestamp: -1 }).limit(8),
  ]);

  // Production Today (or latest production batch)
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayProd = productionRecords.filter(
    (r) => new Date(r.productionDate).toISOString().slice(0, 10) === todayStr
  );
  const productionTodayMT = todayProd.reduce((sum, r) => sum + (r.actualOutput || r.plannedOutput || 0), 0);

  // Inventory total (MT items)
  const rawMaterialMT = balances
    .filter((b) => b.itemType === 'Material' && b.unit === 'MT')
    .reduce((sum, b) => sum + b.quantity, 0);
  const finishedGoodsMT = balances
    .filter((b) => b.itemType === 'Product' && b.unit === 'MT')
    .reduce((sum, b) => sum + b.quantity, 0);
  const othersQty = balances
    .filter((b) => b.unit !== 'MT')
    .reduce((sum, b) => sum + Math.round(b.quantity / 50), 0);
  const totalInventoryMT = Math.round(rawMaterialMT + finishedGoodsMT);

  // Quality pass rate
  const totalTests = qualityResults.length;
  const passedTests = qualityResults.filter((q) => q.decision === 'Pass').length;
  const qualityPassRate = totalTests > 0 ? Number(((passedTests / totalTests) * 100).toFixed(1)) : 100;

  // Dispatch today
  const todayDispatches = dispatches.filter(
    (d) => new Date(d.dispatchDate).toISOString().slice(0, 10) === todayStr
  );
  const dispatchTodayMT = todayDispatches.reduce((sum, d) => sum + d.quantity, 0);

  // 8-day Production Trend
  const trendMap = new Map();
  for (let i = 7; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    trendMap.set(key, { date: key, label, actual: 0, planned: 0 });
  }
  for (const r of productionRecords) {
    const key = new Date(r.productionDate).toISOString().slice(0, 10);
    if (trendMap.has(key)) {
      const entry = trendMap.get(key);
      entry.actual += r.actualOutput || 0;
      entry.planned += r.plannedOutput || 0;
    }
  }

  // Alerts (Low stock, QC On Hold, Pending Approvals)
  const alerts = [];
  for (const mat of materials) {
    const matBal = balances
      .filter((b) => b.itemType === 'Material' && String(b.itemId) === String(mat._id))
      .reduce((s, b) => s + b.quantity, 0);
    if (mat.reorderLevel > 0 && matBal < mat.reorderLevel) {
      alerts.push({
        severity: 'danger',
        title: `Low Stock: ${mat.name}`,
        detail: `${matBal} ${mat.baseUnit} available (reorder level: ${mat.reorderLevel} ${mat.baseUnit})`,
        timestamp: new Date(),
      });
    }
  }

  const onHoldBatches = qualityBatches.filter((b) => b.disposition === 'On Hold');
  if (onHoldBatches.length > 0) {
    alerts.push({
      severity: 'warning',
      title: `${onHoldBatches.length} Batch(es) On Hold for QC`,
      detail: onHoldBatches.map((b) => b.batchNumber).slice(0, 3).join(', '),
      timestamp: onHoldBatches[0].createdAt,
    });
  }

  const pendingApprovals =
    pendingPOs +
    pendingAdjustments +
    orders.filter((o) => o.status === 'Draft').length +
    productionRecords.filter((p) => p.status === 'Completed').length;

  if (pendingApprovals > 0) {
    alerts.push({
      severity: 'info',
      title: `${pendingApprovals} Pending Approvals`,
      detail: `${pendingPOs} POs, ${pendingAdjustments} Stock Adj., ${orders.filter((o) => o.status === 'Draft').length} Sales Orders`,
      timestamp: new Date(),
    });
  }

  alerts.push({
    severity: 'success',
    title: 'Database & Audit Ledger Active',
    detail: 'All transactions logged with RBAC enforcement',
    timestamp: new Date(),
  });

  res.json({
    kpis: {
      productionTodayMT,
      inventoryStockMT: totalInventoryMT,
      qualityPassRate,
      dispatchTodayMT,
      salesOrdersCount: orders.length,
      pendingApprovals,
      onHoldCount: onHoldBatches.length,
    },
    productionTrend: Array.from(trendMap.values()),
    inventoryOverview: {
      rawMaterials: Math.round(rawMaterialMT),
      finishedGoods: Math.round(finishedGoodsMT),
      others: othersQty,
    },
    recentActivities: recentLogs,
    systemAlerts: alerts,
  });
});

// GET /api/dashboard/reports/:type (FR-014: CWB Dashboard Reports)
router.get('/reports/:type', requirePermission('reports', 'View'), async (req, res) => {
  const { type } = req.params;

  if (type === 'production') {
    const rows = await ProductionRecord.find().sort({ productionDate: -1 });
    return res.json({ title: 'Daily Production Report', rows });
  }
  if (type === 'consumption') {
    const recs = await ProductionRecord.find().sort({ productionDate: -1 });
    const rows = recs.flatMap((r) =>
      r.consumption.map((c) => ({
        planNumber: r.planNumber,
        batchNumber: r.batchNumber,
        productionDate: r.productionDate,
        productName: r.productName,
        materialCode: c.materialCode,
        materialName: c.materialName,
        warehouse: c.warehouse,
        quantity: c.quantity,
        unit: c.unit,
      }))
    );
    return res.json({ title: 'Material Consumption Report', rows });
  }
  if (type === 'stock') {
    const [balances, ledger] = await Promise.all([
      StockBalance.find().sort({ itemType: 1, itemCode: 1 }),
      StockTransaction.find().sort({ timestamp: -1 }).limit(200),
    ]);
    return res.json({ title: 'Stock Balance and Ledger', rows: balances, ledger });
  }
  if (type === 'procurement') {
    const [pos, grns] = await Promise.all([
      PurchaseOrder.find().sort({ orderDate: -1 }),
      GoodsReceipt.find().sort({ receiptDate: -1 }),
    ]);
    return res.json({ title: 'Goods Receipt & PO Status Report', rows: pos, grns });
  }
  if (type === 'quality') {
    const rows = await QualityResult.find().sort({ testedAt: -1 });
    return res.json({ title: 'Quality Test Results Report', rows });
  }
  if (type === 'sales-dispatch') {
    const [orders, dispatches] = await Promise.all([
      CustomerOrder.find().sort({ createdAt: -1 }),
      DispatchRecord.find().sort({ dispatchDate: -1 }),
    ]);
    return res.json({ title: 'Order and Dispatch Status Report', rows: dispatches, orders });
  }
  if (type === 'audit') {
    if (!['R01', 'R08'].includes(req.user.roleCode)) {
      return res.status(403).json({ message: 'Audit Trail report is restricted to Plant Manager and System Admin.' });
    }
    const rows = await AuditLog.find().sort({ timestamp: -1 }).limit(250);
    return res.json({ title: 'System Audit Trail Report', rows });
  }

  return res.status(404).json({ message: 'Unknown report type.' });
});

module.exports = router;
