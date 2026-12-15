/**
 * Configuration constants derived from the CFMS Configuration Workbook (CWB)
 * Organization: The India Cements Limited — Salem Plant (SLM)
 */

const ORGANIZATION = {
  companyName: 'The India Cements Limited',
  plantName: 'Salem Plant',
  plantCode: 'SLM',
  currency: 'INR',
  timeZone: 'Asia/Kolkata',
  financialYear: '2627',
  dateFormat: 'DD-MM-YYYY',
  storageLocations: [
    'Raw Material Yard',
    'Stores Warehouse',
    'Cement Silo',
    'Packing / FG Store',
  ],
  productionLines: ['Kiln Line 1', 'Cement Mill 1', 'Cement Mill 2', 'Packing Line 1'],
  shifts: [
    { code: 'Shift A', label: 'Shift A (06:00 - 14:00)', startHour: 6, endHour: 14 },
    { code: 'Shift B', label: 'Shift B (14:00 - 22:00)', startHour: 14, endHour: 22 },
    { code: 'Shift C', label: 'Shift C (22:00 - 06:00)', startHour: 22, endHour: 6 },
  ],
};

const ROLES = {
  R01: 'Plant / Factory Manager',
  R02: 'Purchase Officer',
  R03: 'Stores Officer',
  R04: 'Production Manager / Supervisor',
  R05: 'Quality Control Officer',
  R06: 'Sales / Order Management',
  R07: 'Dispatch / Logistics Officer',
  R08: 'System Administrator',
};

/**
 * Exact Access Matrix from CWB Sheet "Access Matrix"
 * Levels: None | View | Edit | Approve | Full
 */
const ACCESS_MATRIX = {
  dashboard: {
    R01: 'View', R02: 'View', R03: 'View', R04: 'View',
    R05: 'View', R06: 'View', R07: 'View', R08: 'View',
  },
  userAdmin: {
    R01: 'None', R02: 'None', R03: 'None', R04: 'None',
    R05: 'None', R06: 'None', R07: 'None', R08: 'Full',
  },
  masterData: {
    R01: 'View', R02: 'Edit', R03: 'Edit', R04: 'View',
    R05: 'Edit', R06: 'Edit', R07: 'View', R08: 'Full',
  },
  procurement: {
    R01: 'Approve', R02: 'Edit', R03: 'View', R04: 'None',
    R05: 'View', R06: 'None', R07: 'None', R08: 'View',
  },
  inventory: {
    R01: 'View', R02: 'View', R03: 'Edit', R04: 'View',
    R05: 'View', R06: 'View', R07: 'View', R08: 'View',
  },
  production: {
    R01: 'Approve', R02: 'None', R03: 'View', R04: 'Edit',
    R05: 'View', R06: 'None', R07: 'None', R08: 'View',
  },
  qualityControl: {
    R01: 'View', R02: 'None', R03: 'View', R04: 'View',
    R05: 'Edit', R06: 'None', R07: 'View', R08: 'View',
  },
  salesOrders: {
    R01: 'Approve', R02: 'None', R03: 'View', R04: 'None',
    R05: 'None', R06: 'Edit', R07: 'View', R08: 'View',
  },
  dispatch: {
    R01: 'View', R02: 'None', R03: 'View', R04: 'None',
    R05: 'View', R06: 'View', R07: 'Edit', R08: 'View',
  },
  reports: {
    R01: 'View', R02: 'View', R03: 'View', R04: 'View',
    R05: 'View', R06: 'View', R07: 'View', R08: 'View',
  },
  auditLog: {
    R01: 'View', R02: 'None', R03: 'None', R04: 'None',
    R05: 'None', R06: 'None', R07: 'None', R08: 'View',
  },
};

const PERMISSION_RANK = {
  None: 0,
  View: 1,
  Edit: 2,
  Approve: 3,
  Full: 4,
};

const NUMBER_SERIES = {
  PurchaseRequest: { prefix: 'PR', fy: '2627', digits: 5 },
  PurchaseOrder: { prefix: 'PO', fy: '2627', digits: 5 },
  GoodsReceipt: { prefix: 'GRN', fy: '2627', digits: 5 },
  StockTransaction: { prefix: 'STK', fy: '2627', digits: 5 },
  StockAdjustment: { prefix: 'ADJ', fy: '2627', digits: 5 },
  ProductionPlan: { prefix: 'PP', fy: '2627', digits: 5 },
  Batch: { prefix: 'BCH', fy: '2627', digits: 5 },
  QualitySample: { prefix: 'QS', fy: '2627', digits: 5 },
  CustomerOrder: { prefix: 'SO', fy: '2627', digits: 5 },
  Dispatch: { prefix: 'DSP', fy: '2627', digits: 5 },
};

const MOVEMENT_TYPES = [
  'Goods receipt',
  'Issue to production',
  'Production receipt',
  'Transfer',
  'Dispatch',
  'Adjustment (+)',
  'Adjustment (-)',
  'Supplier return',
];

const UOMS = ['MT', 'KG', 'Bag', 'Litre', 'Number'];

const MATERIAL_CATEGORIES = [
  'Raw material',
  'Additive',
  'Fuel',
  'Packing material',
  'Spares / consumables',
];

const PRODUCT_GRADES = ['OPC 43', 'OPC 53', 'PPC'];

module.exports = {
  ORGANIZATION,
  ROLES,
  ACCESS_MATRIX,
  PERMISSION_RANK,
  NUMBER_SERIES,
  MOVEMENT_TYPES,
  UOMS,
  MATERIAL_CATEGORIES,
  PRODUCT_GRADES,
};
