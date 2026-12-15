const mongoose = require('mongoose');
const { NUMBER_SERIES } = require('../config/constants');

const counterSchema = new mongoose.Schema({
  docType: { type: String, required: true, unique: true },
  prefix: { type: String, required: true },
  financialYear: { type: String, required: true },
  digits: { type: Number, default: 5 },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Generates sequential document numbers per CWB Number Series (e.g. PO-2627-00001).
 */
async function nextDocumentNumber(docType) {
  const cfg = NUMBER_SERIES[docType];
  if (!cfg) {
    throw new Error(`Unknown number series document type: ${docType}`);
  }
  const counter = await Counter.findOneAndUpdate(
    { docType },
    {
      $inc: { seq: 1 },
      $setOnInsert: {
        prefix: cfg.prefix,
        financialYear: cfg.fy,
        digits: cfg.digits,
      },
    },
    { returnDocument: 'after', upsert: true }
  );
  const padded = String(counter.seq).padStart(counter.digits || cfg.digits, '0');
  return `${counter.prefix}-${counter.financialYear}-${padded}`;
}

module.exports = { Counter, nextDocumentNumber };
