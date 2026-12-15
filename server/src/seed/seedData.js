const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { Material, Product, Supplier, Customer, QCParameter } = require('../models/MasterModels');
const { PurchaseRequest, PurchaseOrder, GoodsReceipt } = require('../models/ProcurementModels');
const { StockAdjustment } = require('../models/InventoryModels');
const { ProductionRecord } = require('../models/ProductionModels');
const { QualityBatch, QualityResult } = require('../models/QualityModels');
const { CustomerOrder, DispatchRecord } = require('../models/SalesDispatchModels');
const { nextDocumentNumber } = require('../models/Counter');
const { recordStockMovement, updateBatchStockDisposition } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');
const { ROLES } = require('../config/constants');

async function seedIfEmpty() {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    return false;
  }

  console.log('[Seed] Initializing Salem Plant CFMS master & operational data...');
  const passwordHash = await bcrypt.hash('Salem@2026', 10);

  // 1. Users for all 8 Roles from CWB
  const usersData = [
    { userId: 'SLM-R01', name: 'Kalpana M', email: 'kalpana.m@indiacements.co.in', roleCode: 'R01', roleName: ROLES.R01, department: 'Plant Management' },
    { userId: 'SLM-R02', name: 'Aravind S', email: 'purchase@indiacements.co.in', roleCode: 'R02', roleName: ROLES.R02, department: 'Procurement' },
    { userId: 'SLM-R03', name: 'Karthik R', email: 'stores@indiacements.co.in', roleCode: 'R03', roleName: ROLES.R03, department: 'Stores & Warehouse' },
    { userId: 'SLM-R04', name: 'Muthuvel P', email: 'production@indiacements.co.in', roleCode: 'R04', roleName: ROLES.R04, department: 'Production' },
    { userId: 'SLM-R05', name: 'Divya K', email: 'quality@indiacements.co.in', roleCode: 'R05', roleName: ROLES.R05, department: 'Quality Control Lab' },
    { userId: 'SLM-R06', name: 'Suresh B', email: 'sales@indiacements.co.in', roleCode: 'R06', roleName: ROLES.R06, department: 'Sales & Orders' },
    { userId: 'SLM-R07', name: 'Prakash V', email: 'dispatch@indiacements.co.in', roleCode: 'R07', roleName: ROLES.R07, department: 'Dispatch & Logistics' },
    { userId: 'SLM-R08', name: 'Naveen T', email: 'admin@indiacements.co.in', roleCode: 'R08', roleName: ROLES.R08, department: 'IT Administration' },
  ];

  const createdUsers = await User.insertMany(
    usersData.map((u) => ({ ...u, passwordHash, active: true }))
  );
  const byRole = Object.fromEntries(createdUsers.map((u) => [u.roleCode, u]));

  // 2. Materials (CWB Master Values)
  const materials = await Material.insertMany([
    { code: 'MAT-LIM', name: 'Limestone', category: 'Raw material', baseUnit: 'MT', storageLocation: 'Raw Material Yard', reorderLevel: 5000 },
    { code: 'MAT-CLY', name: 'Clay', category: 'Raw material', baseUnit: 'MT', storageLocation: 'Raw Material Yard', reorderLevel: 1200 },
    { code: 'MAT-GYP', name: 'Gypsum', category: 'Additive', baseUnit: 'MT', storageLocation: 'Raw Material Yard', reorderLevel: 400 },
    { code: 'MAT-FLY', name: 'Fly ash', category: 'Additive', baseUnit: 'MT', storageLocation: 'Raw Material Yard', reorderLevel: 600 },
    { code: 'MAT-COL', name: 'Coal', category: 'Fuel', baseUnit: 'MT', storageLocation: 'Raw Material Yard', reorderLevel: 800 },
    { code: 'MAT-BAG', name: 'HDPE / PP bags', category: 'Packing material', baseUnit: 'Number', storageLocation: 'Stores Warehouse', reorderLevel: 10000 },
  ]);
  const matByCode = Object.fromEntries(materials.map((m) => [m.code, m]));

  // 3. Products (CWB Master Values)
  const products = await Product.insertMany([
    { code: 'PRD-OPC43', name: 'Coromandel OPC 43 (50 kg)', grade: 'OPC 43', packSize: 50, packLabel: '50 kg bag', unit: 'MT', storageLocation: 'Packing / FG Store' },
    { code: 'PRD-OPC53', name: 'Coromandel OPC 53 (50 kg)', grade: 'OPC 53', packSize: 50, packLabel: '50 kg bag', unit: 'MT', storageLocation: 'Packing / FG Store' },
    { code: 'PRD-PPC', name: 'Sankar Super Power PPC (50 kg)', grade: 'PPC', packSize: 50, packLabel: '50 kg bag', unit: 'MT', storageLocation: 'Packing / FG Store' },
    { code: 'PRD-OPC53B', name: 'OPC 53 Bulk Silo', grade: 'OPC 53', packSize: 1000, packLabel: 'Bulk', unit: 'MT', storageLocation: 'Cement Silo' },
  ]);
  const prodByCode = Object.fromEntries(products.map((p) => [p.code, p]));

  // 4. Suppliers & Customers
  const suppliers = await Supplier.insertMany([
    { supplierCode: 'SUP-001', name: 'Salem Limestone Quarries Ltd', contact: '+91 94430 11223', address: 'Sankari Main Rd, Salem, TN' },
    { supplierCode: 'SUP-002', name: 'Mettur Fly Ash Logistics', contact: '+91 98427 44556', address: 'Thermal Power Zone, Mettur, TN' },
    { supplierCode: 'SUP-003', name: 'Neyveli Coal & Energy Supply', contact: '+91 94421 77889', address: 'Industrial Estate, Cuddalore, TN' },
    { supplierCode: 'SUP-004', name: 'Cauvery PolyPacks Pvt Ltd', contact: '+91 97890 33445', address: 'SIDCO Estate, Erode, TN' },
  ]);

  const customers = await Customer.insertMany([
    { customerCode: 'CUS-001', name: 'Southern Infra Builders', contact: '+91 98401 22334', address: 'Guindy, Chennai, TN' },
    { customerCode: 'CUS-002', name: 'Metro RMC Concrete Solutions', contact: '+91 99402 55667', address: 'Peelamedu, Coimbatore, TN' },
    { customerCode: 'CUS-003', name: 'Tamil Nadu Highways Corp', contact: '+91 94431 88990', address: 'Five Roads, Salem, TN' },
  ]);

  // 5. QC Parameters (CWB QC Parameters sheet - approved by Quality Control Officer)
  const qcSpecsTemplate = [
    { parameter: 'Fineness', unit: 'm2/kg', minLimit: 225, maxLimit: 400, testMethod: 'IS 4031 (Part 2)' },
    { parameter: 'Initial setting time', unit: 'minutes', minLimit: 30, maxLimit: 240, testMethod: 'IS 4031 (Part 5)' },
    { parameter: 'Final setting time', unit: 'minutes', minLimit: 60, maxLimit: 600, testMethod: 'IS 4031 (Part 5)' },
    { parameter: 'Soundness (Le-Chatelier)', unit: 'mm', minLimit: 0, maxLimit: 10, testMethod: 'IS 4031 (Part 3)' },
    { parameter: 'Compressive strength 3-day', unit: 'MPa', minLimit: 23, maxLimit: 45, testMethod: 'IS 4031 (Part 6)' },
    { parameter: 'Compressive strength 7-day', unit: 'MPa', minLimit: 33, maxLimit: 55, testMethod: 'IS 4031 (Part 6)' },
    { parameter: 'Compressive strength 28-day', unit: 'MPa', minLimit: 43, maxLimit: 70, testMethod: 'IS 4031 (Part 6)' },
    { parameter: 'Loss on ignition', unit: '%', minLimit: 0, maxLimit: 5, testMethod: 'IS 4032' },
    { parameter: 'Insoluble residue', unit: '%', minLimit: 0, maxLimit: 4, testMethod: 'IS 4032' },
    { parameter: 'Magnesia (MgO)', unit: '%', minLimit: 0, maxLimit: 6, testMethod: 'IS 4032' },
  ];

  const qcDocs = [];
  for (const grade of ['OPC 43', 'OPC 53', 'PPC']) {
    for (const spec of qcSpecsTemplate) {
      const adjusted = { ...spec };
      if (grade === 'OPC 53' && spec.parameter === 'Compressive strength 28-day') adjusted.minLimit = 53;
      if (grade === 'OPC 53' && spec.parameter === 'Compressive strength 3-day') adjusted.minLimit = 27;
      if (grade === 'PPC' && spec.parameter === 'Fineness') adjusted.minLimit = 300;
      if (grade === 'PPC' && spec.parameter === 'Insoluble residue') adjusted.maxLimit = 28;
      qcDocs.push({
        productGrade: grade,
        ...adjusted,
        approvedBy: byRole.R05._id,
        approvedAt: new Date(),
      });
    }
  }
  const insertedSpecs = await QCParameter.insertMany(qcDocs);

  // 6. Procurement: PR -> Approved PO -> Posted GRN (which populates Raw Material stock!)
  const pr1 = await PurchaseRequest.create({
    prNumber: await nextDocumentNumber('PurchaseRequest'),
    department: 'Production',
    lines: [
      { material: matByCode['MAT-LIM']._id, materialCode: 'MAT-LIM', materialName: 'Limestone', quantity: 4200, unit: 'MT' },
      { material: matByCode['MAT-GYP']._id, materialCode: 'MAT-GYP', materialName: 'Gypsum', quantity: 950, unit: 'MT' },
    ],
    status: 'Converted',
    remarks: 'Weekly kiln raw material replenishment',
    createdBy: byRole.R02._id,
    approvedBy: byRole.R01._id,
    approvedAt: new Date(),
  });

  const po1 = await PurchaseOrder.create({
    poNumber: await nextDocumentNumber('PurchaseOrder'),
    sourcePR: pr1._id,
    prNumber: pr1.prNumber,
    supplier: suppliers[0]._id,
    supplierName: suppliers[0].name,
    lines: [
      { material: matByCode['MAT-LIM']._id, materialCode: 'MAT-LIM', materialName: 'Limestone', quantity: 4200, receivedQuantity: 4200, unit: 'MT', unitPrice: 680 },
      { material: matByCode['MAT-GYP']._id, materialCode: 'MAT-GYP', materialName: 'Gypsum', quantity: 950, receivedQuantity: 950, unit: 'MT', unitPrice: 1450 },
    ],
    totalValue: 4200 * 680 + 950 * 1450,
    status: 'Closed',
    createdBy: byRole.R02._id,
    approvedBy: byRole.R01._id,
    approvedAt: new Date(),
  });

  // Pending PO for Plant Manager to approve right away!
  const po2 = await PurchaseOrder.create({
    poNumber: await nextDocumentNumber('PurchaseOrder'),
    supplier: suppliers[2]._id,
    supplierName: suppliers[2].name,
    lines: [
      { material: matByCode['MAT-COL']._id, materialCode: 'MAT-COL', materialName: 'Coal', quantity: 1500, receivedQuantity: 0, unit: 'MT', unitPrice: 5400 },
    ],
    totalValue: 1500 * 5400,
    status: 'Submitted',
    remarks: 'Kiln fuel batch for December week 3',
    createdBy: byRole.R02._id,
  });

  // Post initial stock via Goods Receipt & Stock ledger so everything is 100% traceable
  const initialReceipts = [
    { mat: matByCode['MAT-LIM'], qty: 4200, po: po1 }, // Below reorderLevel 5000 -> triggers Low Stock alert!
    { mat: matByCode['MAT-CLY'], qty: 2100, po: po1 },
    { mat: matByCode['MAT-GYP'], qty: 950, po: po1 },
    { mat: matByCode['MAT-FLY'], qty: 1450, po: po1 },
    { mat: matByCode['MAT-COL'], qty: 1680, po: po1 },
    { mat: matByCode['MAT-BAG'], qty: 45000, po: po1 },
  ];

  for (const item of initialReceipts) {
    const grnNum = await nextDocumentNumber('GoodsReceipt');
    await GoodsReceipt.create({
      receiptNumber: grnNum,
      purchaseOrder: item.po._id,
      poNumber: item.po.poNumber,
      supplierName: item.po.supplierName,
      material: item.mat._id,
      materialCode: item.mat.code,
      materialName: item.mat.name,
      unit: item.mat.baseUnit,
      storageLocation: item.mat.storageLocation,
      receivedQty: item.qty,
      acceptedQty: item.qty,
      rejectedQty: 0,
      status: 'Posted',
      createdBy: byRole.R03._id,
      inspectedBy: byRole.R05._id,
      postedBy: byRole.R03._id,
      postedAt: new Date(),
    });

    await recordStockMovement({
      itemType: 'Material',
      itemId: item.mat._id,
      itemCode: item.mat.code,
      itemName: item.mat.name,
      warehouse: item.mat.storageLocation,
      movementType: 'Goods receipt',
      quantity: item.qty,
      unit: item.mat.baseUnit,
      sourceReference: grnNum,
      remarks: `Initial receipt against ${item.po.poNumber}`,
      user: byRole.R03,
    });
  }

  // 7. Historical + Today's Production Records & Quality Batches (for 8-day trend chart & QC)
  const today = new Date();
  const trendOutputs = [3650, 4050, 4280, 4720, 4910, 4640, 5690, 4850];
  const createdBatches = [];

  for (let i = 0; i < trendOutputs.length; i++) {
    const dayOffset = trendOutputs.length - 1 - i;
    const prodDate = new Date(today);
    prodDate.setDate(today.getDate() - dayOffset);

    const product = i % 3 === 0 ? prodByCode['PRD-OPC53'] : i % 3 === 1 ? prodByCode['PRD-PPC'] : prodByCode['PRD-OPC43'];
    const planNum = await nextDocumentNumber('ProductionPlan');
    const batchNum = await nextDocumentNumber('Batch');
    const actualQty = trendOutputs[i];
    const plannedQty = Math.round(actualQty * 1.03);

    const isLatest = i === trendOutputs.length - 1;
    const prodRecord = await ProductionRecord.create({
      planNumber: planNum,
      batchNumber: batchNum,
      product: product._id,
      productCode: product.code,
      productName: product.name,
      productGrade: product.grade,
      productionDate: prodDate,
      shift: isLatest ? 'Shift A' : i % 2 === 0 ? 'Shift A' : 'Shift B',
      line: i % 2 === 0 ? 'Cement Mill 1' : 'Cement Mill 2',
      processStage: 'Cement Milling',
      targetWarehouse: product.storageLocation,
      plannedOutput: plannedQty,
      actualOutput: actualQty,
      unit: 'MT',
      consumption: [
        {
          material: matByCode['MAT-LIM']._id,
          materialCode: 'MAT-LIM',
          materialName: 'Limestone',
          warehouse: 'Raw Material Yard',
          quantity: Math.round(actualQty * 0.05),
          unit: 'MT',
          postedToStock: true,
          postedAt: prodDate,
        },
      ],
      status: isLatest ? 'Completed' : 'Approved',
      createdBy: byRole.R04._id,
      approvedBy: isLatest ? null : byRole.R01._id,
      approvedAt: isLatest ? null : prodDate,
    });

    // Deduct small sample consumption & receive finished goods on hold
    await recordStockMovement({
      itemType: 'Material',
      itemId: matByCode['MAT-LIM']._id,
      itemCode: 'MAT-LIM',
      itemName: 'Limestone',
      warehouse: 'Raw Material Yard',
      movementType: 'Issue to production',
      quantity: Math.round(actualQty * 0.02),
      unit: 'MT',
      sourceReference: planNum,
      batchNumber: batchNum,
      remarks: `Raw consumption for ${batchNum}`,
      user: byRole.R04,
    });

    await recordStockMovement({
      itemType: 'Product',
      itemId: product._id,
      itemCode: product.code,
      itemName: product.name,
      warehouse: product.storageLocation,
      movementType: 'Production receipt',
      quantity: actualQty,
      unit: 'MT',
      sourceReference: planNum,
      batchNumber: batchNum,
      remarks: `Finished goods receipt for ${batchNum}`,
      user: byRole.R04,
      qualityStatus: 'onHold',
    });

    // Keep latest batch On Hold for QC testing, release earlier batches
    const disposition = isLatest ? 'On Hold' : 'Released';
    const qBatch = await QualityBatch.create({
      batchNumber: batchNum,
      productionRecord: prodRecord._id,
      product: product._id,
      productCode: product.code,
      productName: product.name,
      productGrade: product.grade,
      warehouse: product.storageLocation,
      quantity: actualQty,
      unit: 'MT',
      productionDate: prodDate,
      disposition,
      dispositionReason: isLatest ? 'Awaiting final 28-day / chemical sign-off' : 'All IS standard tests passed',
      decidedBy: isLatest ? null : byRole.R05._id,
      decidedAt: isLatest ? null : prodDate,
    });

    if (disposition === 'Released') {
      await updateBatchStockDisposition({
        productId: product._id,
        warehouse: product.storageLocation,
        quantity: actualQty,
        fromStatus: 'On Hold',
        toStatus: 'Released',
      });
    }

    // Record lab test results for each batch
    const spec = insertedSpecs.find((s) => s.productGrade === product.grade && s.parameter === 'Fineness');
    if (spec) {
      await QualityResult.create({
        sampleNumber: await nextDocumentNumber('QualitySample'),
        qualityBatch: qBatch._id,
        batchNumber: batchNum,
        productGrade: product.grade,
        specification: spec._id,
        testParameter: spec.parameter,
        value: 318 + i * 3,
        unit: spec.unit,
        minLimit: spec.minLimit,
        maxLimit: spec.maxLimit,
        decision: 'Pass',
        tester: byRole.R05._id,
        testerName: byRole.R05.name,
        testedAt: prodDate,
      });
    }

    createdBatches.push(qBatch);
  }

  // 8. Sales Orders & Dispatches (using Released batches only!)
  const releasedBatch = createdBatches[0];
  const so1 = await CustomerOrder.create({
    orderNumber: await nextDocumentNumber('CustomerOrder'),
    customer: customers[0]._id,
    customerName: customers[0].name,
    requestedDate: today,
    lines: [
      {
        product: releasedBatch.product,
        productCode: releasedBatch.productCode,
        productName: releasedBatch.productName,
        productGrade: releasedBatch.productGrade,
        quantity: 1200,
        allocatedQuantity: 1200,
        dispatchedQuantity: 1200,
        unit: 'MT',
      },
    ],
    allocatedBatches: [
      {
        batchNumber: releasedBatch.batchNumber,
        qualityBatchId: releasedBatch._id,
        productId: releasedBatch.product,
        quantity: 1200,
      },
    ],
    status: 'Dispatched',
    createdBy: byRole.R06._id,
    approvedBy: byRole.R01._id,
    approvedAt: today,
  });

  releasedBatch.allocatedQuantity += 1200;
  releasedBatch.dispatchedQuantity += 1200;
  await releasedBatch.save();

  const dspNum = await nextDocumentNumber('Dispatch');
  await DispatchRecord.create({
    dispatchNumber: dspNum,
    customerOrder: so1._id,
    orderNumber: so1.orderNumber,
    customerName: so1.customerName,
    product: releasedBatch.product,
    productName: releasedBatch.productName,
    qualityBatch: releasedBatch._id,
    batchNumber: releasedBatch.batchNumber,
    vehicleNumber: 'TN-30-BZ-4512',
    driverName: 'Senthil Kumar',
    quantity: 1200,
    unit: 'MT',
    dispatchDate: today,
    deliveryStatus: 'In Transit',
    stockDeducted: true,
    createdBy: byRole.R07._id,
  });

  await recordStockMovement({
    itemType: 'Product',
    itemId: releasedBatch.product,
    itemCode: releasedBatch.productCode,
    itemName: releasedBatch.productName,
    warehouse: releasedBatch.warehouse,
    movementType: 'Dispatch',
    quantity: 1200,
    unit: 'MT',
    sourceReference: dspNum,
    batchNumber: releasedBatch.batchNumber,
    remarks: `Dispatched to ${so1.customerName} via TN-30-BZ-4512`,
    user: byRole.R07,
  });

  // Pending Sales Order awaiting approval / allocation
  await CustomerOrder.create({
    orderNumber: await nextDocumentNumber('CustomerOrder'),
    customer: customers[1]._id,
    customerName: customers[1].name,
    requestedDate: today,
    lines: [
      {
        product: prodByCode['PRD-OPC53']._id,
        productCode: 'PRD-OPC53',
        productName: prodByCode['PRD-OPC53'].name,
        productGrade: 'OPC 53',
        quantity: 650,
        unit: 'MT',
      },
    ],
    status: 'Draft',
    remarks: 'Priority infrastructure delivery',
    createdBy: byRole.R06._id,
  });

  // Pending Stock Adjustment for approval demo
  await StockAdjustment.create({
    adjustmentNumber: await nextDocumentNumber('StockAdjustment'),
    itemType: 'Material',
    itemId: matByCode['MAT-CLY']._id,
    itemCode: 'MAT-CLY',
    itemName: 'Clay',
    warehouse: 'Raw Material Yard',
    adjustmentType: 'Adjustment (-)',
    quantity: 25,
    unit: 'MT',
    reason: 'Moisture reconciliation after physical yard survey',
    status: 'Submitted',
    createdBy: byRole.R03._id,
  });

  // 9. Audit Log entries
  await logAudit({
    module: 'Procurement',
    action: 'CREATE',
    entityType: 'PurchaseOrder',
    entityId: po2._id,
    documentNumber: po2.poNumber,
    user: byRole.R02,
    details: { supplier: po2.supplierName, status: po2.status },
  });
  await logAudit({
    module: 'Production',
    action: 'COMPLETE',
    entityType: 'ProductionRecord',
    documentNumber: createdBatches[createdBatches.length - 1].batchNumber,
    user: byRole.R04,
    details: { actualOutput: 4850, shift: 'Shift A' },
  });
  await logAudit({
    module: 'Quality Control',
    action: 'TEST_PASS',
    entityType: 'QualityBatch',
    documentNumber: createdBatches[createdBatches.length - 2].batchNumber,
    user: byRole.R05,
    details: { grade: createdBatches[createdBatches.length - 2].productGrade },
  });
  await logAudit({
    module: 'Sales & Dispatch',
    action: 'DISPATCH',
    entityType: 'DispatchRecord',
    documentNumber: dspNum,
    user: byRole.R07,
    details: { vehicle: 'TN-30-BZ-4512', quantity: 1200 },
  });

  console.log('[Seed] Salem Plant CFMS seed data ready.');
  return true;
}

if (require.main === module) {
  require('dotenv').config();
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(() => seedIfEmpty())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty };
