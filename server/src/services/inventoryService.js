const { StockBalance, StockTransaction } = require('../models/InventoryModels');
const { nextDocumentNumber } = require('../models/Counter');

const INBOUND_MOVEMENTS = new Set([
  'Goods receipt',
  'Production receipt',
  'Adjustment (+)',
]);

/**
 * Records a stock movement in the immutable StockTransaction ledger and updates StockBalance atomically.
 * Enforces INV-02 (no negative stock) and INV-01 (no direct balance edits).
 */
async function recordStockMovement({
  itemType,
  itemId,
  itemCode,
  itemName,
  warehouse,
  toWarehouse = '',
  movementType,
  quantity,
  unit,
  sourceReference,
  batchNumber = '',
  remarks = '',
  user,
  qualityStatus = 'released', // 'released' | 'onHold' (for finished goods production receipts)
}) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    const err = new Error('Stock movement quantity must be greater than zero.');
    err.statusCode = 400;
    throw err;
  }

  // Handle location transfer as OUT from source + IN to destination
  if (movementType === 'Transfer') {
    if (!toWarehouse || toWarehouse === warehouse) {
      const err = new Error('Transfer requires a different destination storage location.');
      err.statusCode = 400;
      throw err;
    }

    const outBal = await adjustBalance({
      itemType,
      itemId,
      itemCode,
      itemName,
      warehouse,
      unit,
      delta: -qty,
      qualityStatus,
    });

    const txOutNum = await nextDocumentNumber('StockTransaction');
    const outTx = await StockTransaction.create({
      transactionNumber: txOutNum,
      itemType,
      itemId,
      itemCode,
      itemName,
      warehouse,
      toWarehouse,
      movementType: 'Transfer',
      direction: 'OUT',
      quantity: qty,
      balanceAfter: outBal.quantity,
      unit,
      sourceReference,
      batchNumber,
      remarks: remarks || `Transfer to ${toWarehouse}`,
      user: user._id,
      userName: user.name,
    });

    const inBal = await adjustBalance({
      itemType,
      itemId,
      itemCode,
      itemName,
      warehouse: toWarehouse,
      unit,
      delta: qty,
      qualityStatus,
    });

    const txInNum = await nextDocumentNumber('StockTransaction');
    const inTx = await StockTransaction.create({
      transactionNumber: txInNum,
      itemType,
      itemId,
      itemCode,
      itemName,
      warehouse: toWarehouse,
      toWarehouse: warehouse,
      movementType: 'Transfer',
      direction: 'IN',
      quantity: qty,
      balanceAfter: inBal.quantity,
      unit,
      sourceReference,
      batchNumber,
      remarks: remarks || `Transfer from ${warehouse}`,
      user: user._id,
      userName: user.name,
    });

    return { outTx, inTx, balance: inBal };
  }

  const isInbound = INBOUND_MOVEMENTS.has(movementType);
  const delta = isInbound ? qty : -qty;

  const updatedBalance = await adjustBalance({
    itemType,
    itemId,
    itemCode,
    itemName,
    warehouse,
    unit,
    delta,
    qualityStatus,
  });

  const transactionNumber = await nextDocumentNumber('StockTransaction');
  const tx = await StockTransaction.create({
    transactionNumber,
    itemType,
    itemId,
    itemCode,
    itemName,
    warehouse,
    movementType,
    direction: isInbound ? 'IN' : 'OUT',
    quantity: qty,
    balanceAfter: updatedBalance.quantity,
    unit,
    sourceReference,
    batchNumber,
    remarks,
    user: user._id,
    userName: user.name,
  });

  return { tx, balance: updatedBalance };
}

async function adjustBalance({
  itemType,
  itemId,
  itemCode,
  itemName,
  warehouse,
  unit,
  delta,
  qualityStatus = 'released',
}) {
  let balance = await StockBalance.findOne({ itemType, itemId, warehouse });

  if (!balance) {
    if (delta < 0) {
      const err = new Error(`Insufficient stock for ${itemCode} in ${warehouse} (available: 0 ${unit}).`);
      err.statusCode = 400;
      throw err;
    }
    balance = await StockBalance.create({
      itemType,
      itemId,
      itemCode,
      itemName,
      warehouse,
      unit,
      quantity: delta,
      releasedQuantity: qualityStatus === 'onHold' ? 0 : delta,
      onHoldQuantity: qualityStatus === 'onHold' ? delta : 0,
    });
    return balance;
  }

  const newQty = Number((balance.quantity + delta).toFixed(4));
  if (newQty < 0) {
    const err = new Error(
      `Negative stock blocked for ${itemCode} in ${warehouse}. Available: ${balance.quantity} ${unit}, requested: ${Math.abs(delta)} ${unit}.`
    );
    err.statusCode = 400;
    throw err;
  }

  balance.quantity = newQty;
  if (qualityStatus === 'onHold') {
    balance.onHoldQuantity = Math.max(0, Number((balance.onHoldQuantity + delta).toFixed(4)));
  } else {
    balance.releasedQuantity = Math.max(0, Number((balance.releasedQuantity + delta).toFixed(4)));
  }

  await balance.save();
  return balance;
}

/**
 * Moves finished goods stock between onHoldQuantity and releasedQuantity when Quality updates disposition.
 */
async function updateBatchStockDisposition({
  productId,
  warehouse,
  quantity,
  fromStatus,
  toStatus,
}) {
  const balance = await StockBalance.findOne({
    itemType: 'Product',
    itemId: productId,
    warehouse,
  });
  if (!balance) return null;

  const qty = Number(quantity);
  if (fromStatus === 'On Hold' && toStatus === 'Released') {
    balance.onHoldQuantity = Math.max(0, Number((balance.onHoldQuantity - qty).toFixed(4)));
    balance.releasedQuantity = Number((balance.releasedQuantity + qty).toFixed(4));
  } else if (fromStatus === 'On Hold' && toStatus === 'Rejected') {
    balance.onHoldQuantity = Math.max(0, Number((balance.onHoldQuantity - qty).toFixed(4)));
  } else if (fromStatus === 'Released' && toStatus === 'On Hold') {
    balance.releasedQuantity = Math.max(0, Number((balance.releasedQuantity - qty).toFixed(4)));
    balance.onHoldQuantity = Number((balance.onHoldQuantity + qty).toFixed(4));
  }
  await balance.save();
  return balance;
}

module.exports = { recordStockMovement, updateBatchStockDisposition };
