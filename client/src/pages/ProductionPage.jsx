import React, { useEffect, useState } from 'react';
import { Factory, Plus, Play, CheckCircle, Check, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function ProductionPage() {
  const { can } = useAuth();
  const [records, setRecords] = useState([]);
  const [masters, setMasters] = useState({ products: [], materials: [], enums: { productionLines: [], shifts: [] } });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [planForm, setPlanForm] = useState({
    productId: '',
    productionDate: new Date().toISOString().slice(0, 10),
    shift: 'Shift A',
    line: 'Cement Mill 1',
    processStage: 'Cement Milling',
    plannedOutput: '',
  });
  const [consumeForm, setConsumeForm] = useState({
    recordId: '',
    materialId: '',
    quantity: '',
  });

  async function loadAll() {
    try {
      const [recs, m] = await Promise.all([api.get('/production/records'), api.get('/masters/all')]);
      setRecords(recs.data);
      setMasters(m.data);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load production records.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const canEditProd = can('production', 'Edit');
  const canApproveProd = can('production', 'Approve');

  async function createPlan(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/production/records', {
        ...planForm,
        plannedOutput: Number(planForm.plannedOutput),
      });
      setPlanForm({ ...planForm, plannedOutput: '' });
      setMsg({ type: 'success', text: 'Production plan & batch created.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create production plan.' });
    }
  }

  async function postConsumption(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post(`/production/records/${consumeForm.recordId}/consume`, {
        materialId: consumeForm.materialId,
        quantity: Number(consumeForm.quantity),
      });
      setConsumeForm({ ...consumeForm, quantity: '' });
      setMsg({ type: 'success', text: 'Material consumption posted & deducted from raw material stock.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to post consumption.' });
    }
  }

  async function updateStatus(rec, action) {
    setMsg({});
    const payload = { action };
    if (action === 'complete') {
      const val = window.prompt(`Enter actual output (${rec.unit}) for ${rec.batchNumber}:`, String(rec.plannedOutput));
      if (!val) return;
      payload.actualOutput = Number(val);
    }
    if (action === 'reject') {
      const reason = window.prompt('Enter rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
      payload.reason = reason;
    }
    try {
      await api.patch(`/production/records/${rec._id}/status`, payload);
      setMsg({
        type: 'success',
        text:
          action === 'complete'
            ? `Batch ${rec.batchNumber} completed! Finished goods placed On Hold for QC (QC-03).`
            : `Batch ${rec.batchNumber} updated.`,
      });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Status update failed.' });
    }
  }

  const activeBatches = records.filter((r) => ['Planned', 'In Progress'].includes(r.status));

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">03 • Production Planning, Shifts &amp; Batch Consumption</h2>
          <span className="badge badge-info">QC-03: Completed batches enter Quality On Hold automatically</span>
        </div>
        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {msg.text}
          </div>
        )}
      </div>

      {canEditProd && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <form className="card" onSubmit={createPlan}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              <Plus size={16} /> Create Production Plan / Batch
            </h3>
            <div className="form-grid">
              <div className="form-field">
                <label>Product *</label>
                <select
                  value={planForm.productId}
                  onChange={(e) => setPlanForm({ ...planForm, productId: e.target.value })}
                  required
                >
                  <option value="">Select product...</option>
                  {masters.products.map((p) => (
                    <option key={p._id} value={p._id}>{p.code} — {p.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Date *</label>
                <input
                  type="date"
                  value={planForm.productionDate}
                  onChange={(e) => setPlanForm({ ...planForm, productionDate: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label>Shift *</label>
                <select value={planForm.shift} onChange={(e) => setPlanForm({ ...planForm, shift: e.target.value })}>
                  <option value="Shift A">Shift A (06:00 - 14:00)</option>
                  <option value="Shift B">Shift B (14:00 - 22:00)</option>
                  <option value="Shift C">Shift C (22:00 - 06:00)</option>
                </select>
              </div>
              <div className="form-field">
                <label>Production Line *</label>
                <select value={planForm.line} onChange={(e) => setPlanForm({ ...planForm, line: e.target.value })}>
                  {(masters.enums?.productionLines || ['Cement Mill 1']).map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Process Stage</label>
                <select
                  value={planForm.processStage}
                  onChange={(e) => setPlanForm({ ...planForm, processStage: e.target.value })}
                >
                  <option value="Crushing">Crushing</option>
                  <option value="Raw Milling">Raw Milling</option>
                  <option value="Kiln">Kiln</option>
                  <option value="Cement Milling">Cement Milling</option>
                  <option value="Packing">Packing</option>
                </select>
              </div>
              <div className="form-field">
                <label>Planned Output (MT) *</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={planForm.plannedOutput}
                  onChange={(e) => setPlanForm({ ...planForm, plannedOutput: e.target.value })}
                  required
                />
              </div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
              Create Production Plan
            </button>
          </form>

          <form className="card" onSubmit={postConsumption}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              <Factory size={16} /> Record Material Consumption (FR-008)
            </h3>
            <div className="form-grid">
              <div className="form-field">
                <label>Active Batch *</label>
                <select
                  value={consumeForm.recordId}
                  onChange={(e) => setConsumeForm({ ...consumeForm, recordId: e.target.value })}
                  required
                >
                  <option value="">Select active batch...</option>
                  {activeBatches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.batchNumber} — {b.productName} ({b.shift})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Raw Material *</label>
                <select
                  value={consumeForm.materialId}
                  onChange={(e) => setConsumeForm({ ...consumeForm, materialId: e.target.value })}
                  required
                >
                  <option value="">Select material...</option>
                  {masters.materials.map((m) => (
                    <option key={m._id} value={m._id}>{m.code} — {m.name} ({m.baseUnit})</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Quantity Consumed *</label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={consumeForm.quantity}
                  onChange={(e) => setConsumeForm({ ...consumeForm, quantity: e.target.value })}
                  required
                />
              </div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
              Post Consumption to Stock
            </button>
          </form>
        </div>
      )}

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Batch / Plan</th>
              <th>Date &amp; Shift</th>
              <th>Product</th>
              <th>Line / Stage</th>
              <th>Planned vs Actual</th>
              <th>Consumed Materials</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r._id}>
                <td>
                  <strong>{r.batchNumber}</strong>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{r.planNumber}</div>
                </td>
                <td>
                  {new Date(r.productionDate).toLocaleDateString()}
                  <div style={{ fontSize: 11, color: '#64748b' }}>{r.shift}</div>
                </td>
                <td>{r.productName}</td>
                <td>
                  {r.line}
                  <div style={{ fontSize: 11, color: '#64748b' }}>{r.processStage}</div>
                </td>
                <td>
                  {r.plannedOutput} / <strong>{r.actualOutput} {r.unit}</strong>
                </td>
                <td style={{ fontSize: 12 }}>
                  {r.consumption.length > 0
                    ? r.consumption.map((c) => `${c.materialName}: ${c.quantity} ${c.unit}`).join(', ')
                    : 'None posted'}
                </td>
                <td><StatusBadge status={r.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {canEditProd && r.status === 'Planned' && (
                      <button className="btn btn-secondary btn-sm" onClick={() => updateStatus(r, 'start')}>
                        <Play size={12} /> Start
                      </button>
                    )}
                    {canEditProd && ['Planned', 'In Progress'].includes(r.status) && (
                      <button className="btn btn-primary btn-sm" onClick={() => updateStatus(r, 'complete')}>
                        <CheckCircle size={12} /> Complete
                      </button>
                    )}
                    {canApproveProd && r.status === 'Completed' && (
                      <>
                        <button className="btn btn-success btn-sm" onClick={() => updateStatus(r, 'approve')}>
                          <Check size={12} /> Approve
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => updateStatus(r, 'reject')}>
                          <X size={12} /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
