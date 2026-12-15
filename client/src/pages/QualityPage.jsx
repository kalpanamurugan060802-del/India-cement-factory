import React, { useEffect, useState } from 'react';
import { FlaskConical, Check, X, RotateCcw } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function QualityPage() {
  const { can, user } = useAuth();
  const [data, setData] = useState({ batches: [], results: [], specs: [] });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [form, setForm] = useState({
    qualityBatchId: '',
    specificationId: '',
    value: '',
    isRetest: false,
    retestReason: '',
  });

  async function loadAll() {
    try {
      const res = await api.get('/quality/overview');
      setData(res.data);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load quality data.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const canEditQC = can('qualityControl', 'Edit');
  const canDispose = user?.roleCode === 'R05' || user?.roleCode === 'R08';

  const selectedBatch = data.batches.find((b) => b._id === form.qualityBatchId);
  const matchingSpecs = selectedBatch
    ? data.specs.filter((s) => s.productGrade === selectedBatch.productGrade)
    : [];

  async function recordTest(e) {
    e.preventDefault();
    setMsg({});
    try {
      const res = await api.post('/quality/results', {
        ...form,
        value: Number(form.value),
      });
      setMsg({
        type: 'success',
        text: `Test ${res.data.sampleNumber} recorded (${res.data.testParameter}: ${res.data.value} ${res.data.unit} -> ${res.data.decision}).`,
      });
      setForm({ ...form, value: '', retestReason: '', isRetest: false });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to record quality test.' });
    }
  }

  async function updateDisposition(batchId, disposition) {
    setMsg({});
    let reason = '';
    if (disposition === 'Rejected') {
      reason = window.prompt('Enter rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
    } else if (disposition === 'Released') {
      reason = 'All lab specifications verified and passed';
    }
    try {
      await api.patch(`/quality/batches/${batchId}/disposition`, { disposition, reason });
      setMsg({ type: 'success', text: `Batch disposition updated to ${disposition}.` });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update disposition.' });
    }
  }

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">04 • Quality Control &amp; Batch Disposition</h2>
          <span className="badge badge-info">FR-010: Quality-approved limits • QC-05: Unreleased stock dispatch blocked</span>
        </div>
        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {msg.text}
          </div>
        )}
      </div>

      {canEditQC && (
        <form className="card" onSubmit={recordTest}>
          <h3 className="card-title" style={{ marginBottom: 12 }}>
            <FlaskConical size={16} /> Record Laboratory Test Result (FR-009)
          </h3>
          <div className="form-grid">
            <div className="form-field">
              <label>Batch *</label>
              <select
                value={form.qualityBatchId}
                onChange={(e) => setForm({ ...form, qualityBatchId: e.target.value, specificationId: '' })}
                required
              >
                <option value="">Select batch...</option>
                {data.batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.batchNumber} — {b.productGrade} ({b.disposition})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Approved Parameter (FR-010) *</label>
              <select
                value={form.specificationId}
                onChange={(e) => setForm({ ...form, specificationId: e.target.value })}
                required
              >
                <option value="">Select specification...</option>
                {matchingSpecs.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.parameter} ({s.minLimit ?? '—'} to {s.maxLimit ?? '—'} {s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Measured Value *</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label>Retest? (QC-07 retains original)</label>
              <select
                value={form.isRetest ? 'yes' : 'no'}
                onChange={(e) => setForm({ ...form, isRetest: e.target.value === 'yes' })}
              >
                <option value="no">Initial Test</option>
                <option value="yes">Retest (Requires Reason)</option>
              </select>
            </div>
            {form.isRetest && (
              <div className="form-field">
                <label>Retest Reason *</label>
                <input
                  value={form.retestReason}
                  onChange={(e) => setForm({ ...form, retestReason: e.target.value })}
                  required
                />
              </div>
            )}
          </div>
          <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
            Record Test Result
          </button>
        </form>
      )}

      <div className="card table-wrap">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Production Batches &amp; Disposition</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Batch Number</th>
              <th>Product &amp; Grade</th>
              <th>Quantity</th>
              <th>Location</th>
              <th>Disposition</th>
              <th>Notes / Reason</th>
              <th>QC Decision Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.batches.map((b) => (
              <tr key={b._id}>
                <td><strong>{b.batchNumber}</strong></td>
                <td>{b.productName} ({b.productGrade})</td>
                <td>{b.quantity} {b.unit} (Disp: {b.dispatchedQuantity})</td>
                <td>{b.warehouse}</td>
                <td><StatusBadge status={b.disposition} /></td>
                <td style={{ fontSize: 12, color: '#475569' }}>{b.dispositionReason || '—'}</td>
                <td>
                  {canDispose && b.dispatchedQuantity === 0 && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      {b.disposition !== 'Released' && (
                        <button className="btn btn-success btn-sm" onClick={() => updateDisposition(b._id, 'Released')}>
                          <Check size={12} /> Release
                        </button>
                      )}
                      {b.disposition !== 'On Hold' && (
                        <button className="btn btn-secondary btn-sm" onClick={() => updateDisposition(b._id, 'On Hold')}>
                          <RotateCcw size={12} /> Hold
                        </button>
                      )}
                      {b.disposition !== 'Rejected' && (
                        <button className="btn btn-danger btn-sm" onClick={() => updateDisposition(b._id, 'Rejected')}>
                          <X size={12} /> Reject
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Laboratory Test Log</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Sample #</th>
              <th>Batch</th>
              <th>Grade</th>
              <th>Parameter</th>
              <th>Measured Value</th>
              <th>Approved Limits</th>
              <th>Decision</th>
              <th>Tester</th>
            </tr>
          </thead>
          <tbody>
            {data.results.map((r) => (
              <tr key={r._id}>
                <td>
                  <strong>{r.sampleNumber}</strong>
                  {r.isRetest && <span className="badge badge-info" style={{ marginLeft: 6 }}>Retest</span>}
                </td>
                <td>{r.batchNumber}</td>
                <td>{r.productGrade}</td>
                <td>{r.testParameter}</td>
                <td><strong>{r.value} {r.unit}</strong></td>
                <td>{r.minLimit ?? '—'} to {r.maxLimit ?? '—'} {r.unit}</td>
                <td><StatusBadge status={r.decision} /></td>
                <td>{r.testerName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
