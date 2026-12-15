import React, { useEffect, useState } from 'react';
import { Plus, Check, X, PackageCheck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function ProcurementPage() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState('orders');
  const [data, setData] = useState({ purchaseRequests: [], purchaseOrders: [], goodsReceipts: [] });
  const [masters, setMasters] = useState({ materials: [], suppliers: [] });
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Forms
  const [prForm, setPrForm] = useState({ materialId: '', quantity: '', department: 'Production', remarks: '' });
  const [poForm, setPoForm] = useState({ supplierId: '', materialId: '', quantity: '', unitPrice: '', remarks: '' });
  const [grnForm, setGrnForm] = useState({
    purchaseOrderId: '',
    materialId: '',
    receivedQty: '',
    acceptedQty: '',
    rejectedQty: '0',
    discrepancyNote: '',
  });

  async function loadAll() {
    try {
      const [ov, m] = await Promise.all([api.get('/procurement/overview'), api.get('/masters/all')]);
      setData(ov.data);
      setMasters(m.data);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load procurement data.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const canEditProc = can('procurement', 'Edit');
  const canApproveProc = can('procurement', 'Approve');
  const canPostGRN = can('inventory', 'Edit');

  async function createPR(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/procurement/requests', {
        department: prForm.department,
        remarks: prForm.remarks,
        submit: true,
        lines: [{ materialId: prForm.materialId, quantity: Number(prForm.quantity) }],
      });
      setPrForm({ materialId: '', quantity: '', department: 'Production', remarks: '' });
      setMsg({ type: 'success', text: 'Purchase Request created and submitted.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create PR.' });
    }
  }

  async function updatePRStatus(id, action) {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Enter rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
    }
    try {
      await api.patch(`/procurement/requests/${id}/status`, { action, reason });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Action failed.' });
    }
  }

  async function createPO(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/procurement/orders', {
        supplierId: poForm.supplierId,
        remarks: poForm.remarks,
        submit: true,
        lines: [
          {
            materialId: poForm.materialId,
            quantity: Number(poForm.quantity),
            unitPrice: Number(poForm.unitPrice || 0),
          },
        ],
      });
      setPoForm({ supplierId: '', materialId: '', quantity: '', unitPrice: '', remarks: '' });
      setMsg({ type: 'success', text: 'Purchase Order created and submitted for Plant Manager approval.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create PO.' });
    }
  }

  async function updatePOStatus(id, action) {
    let reason = '';
    if (action === 'cancel') {
      reason = window.prompt('Enter cancellation / rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
    }
    try {
      await api.patch(`/procurement/orders/${id}/status`, { action, reason });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'PO status update failed.' });
    }
  }

  async function createGRN(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/procurement/receipts', {
        purchaseOrderId: grnForm.purchaseOrderId,
        materialId: grnForm.materialId,
        receivedQty: Number(grnForm.receivedQty),
        acceptedQty: Number(grnForm.acceptedQty),
        rejectedQty: Number(grnForm.rejectedQty || 0),
        discrepancyNote: grnForm.discrepancyNote,
      });
      setGrnForm({ purchaseOrderId: '', materialId: '', receivedQty: '', acceptedQty: '', rejectedQty: '0', discrepancyNote: '' });
      setMsg({ type: 'success', text: 'Goods Receipt recorded and inspected. Post it to update stock.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create GRN.' });
    }
  }

  async function postGRN(id) {
    setMsg({});
    try {
      await api.post(`/procurement/receipts/${id}/post`);
      setMsg({ type: 'success', text: 'Goods Receipt posted! Stock balance and ledger updated.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to post GRN.' });
    }
  }

  const openPOs = data.purchaseOrders.filter((po) => ['Approved', 'Partly Received'].includes(po.status));
  const selectedPO = openPOs.find((po) => po._id === grnForm.purchaseOrderId);

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">01 • Procurement &amp; Goods Receipt</h2>
          <span className="badge badge-info">Role: {user?.roleName}</span>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            Purchase Orders ({data.purchaseOrders.length})
          </button>
          <button className={`tab-btn ${tab === 'requests' ? 'active' : ''}`} onClick={() => setTab('requests')}>
            Purchase Requests ({data.purchaseRequests.length})
          </button>
          <button className={`tab-btn ${tab === 'receipts' ? 'active' : ''}`} onClick={() => setTab('receipts')}>
            Goods Receipts / GRN ({data.goodsReceipts.length})
          </button>
        </div>

        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 12 }}>
            {msg.text}
          </div>
        )}
      </div>

      {tab === 'requests' && (
        <>
          {canEditProc && (
            <form className="card" onSubmit={createPR}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <Plus size={16} /> New Purchase Request
              </h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>Material *</label>
                  <select
                    value={prForm.materialId}
                    onChange={(e) => setPrForm({ ...prForm, materialId: e.target.value })}
                    required
                  >
                    <option value="">Select material...</option>
                    {masters.materials.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.code} — {m.name} ({m.baseUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Quantity *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={prForm.quantity}
                    onChange={(e) => setPrForm({ ...prForm, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Department</label>
                  <input
                    value={prForm.department}
                    onChange={(e) => setPrForm({ ...prForm, department: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label>Remarks</label>
                  <input
                    value={prForm.remarks}
                    onChange={(e) => setPrForm({ ...prForm, remarks: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                Submit Purchase Request
              </button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PR Number</th>
                  <th>Department</th>
                  <th>Materials</th>
                  <th>Status</th>
                  <th>Created By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.purchaseRequests.map((pr) => (
                  <tr key={pr._id}>
                    <td><strong>{pr.prNumber}</strong></td>
                    <td>{pr.department}</td>
                    <td>{pr.lines.map((l) => `${l.materialName}: ${l.quantity} ${l.unit}`).join(', ')}</td>
                    <td><StatusBadge status={pr.status} /></td>
                    <td>{pr.createdBy?.name || '—'}</td>
                    <td>
                      {canApproveProc && pr.status === 'Submitted' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => updatePRStatus(pr._id, 'approve')}>
                            <Check size={13} /> Approve
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => updatePRStatus(pr._id, 'reject')}>
                            <X size={13} /> Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'orders' && (
        <>
          {canEditProc && (
            <form className="card" onSubmit={createPO}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <Plus size={16} /> Create Purchase Order
              </h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>Supplier *</label>
                  <select
                    value={poForm.supplierId}
                    onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                    required
                  >
                    <option value="">Select supplier...</option>
                    {masters.suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.supplierCode} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Material *</label>
                  <select
                    value={poForm.materialId}
                    onChange={(e) => setPoForm({ ...poForm, materialId: e.target.value })}
                    required
                  >
                    <option value="">Select material...</option>
                    {masters.materials.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.code} — {m.name} ({m.baseUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Quantity *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={poForm.quantity}
                    onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Unit Price (INR)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={poForm.unitPrice}
                    onChange={(e) => setPoForm({ ...poForm, unitPrice: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                Submit PO for Approval
              </button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Supplier</th>
                  <th>Lines (Ordered / Recv)</th>
                  <th>Value (INR)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.purchaseOrders.map((po) => (
                  <tr key={po._id}>
                    <td><strong>{po.poNumber}</strong></td>
                    <td>{po.supplierName}</td>
                    <td>
                      {po.lines
                        .map((l) => `${l.materialName}: ${l.quantity} ${l.unit} (Recv ${l.receivedQuantity})`)
                        .join('; ')}
                    </td>
                    <td>₹{Number(po.totalValue || 0).toLocaleString()}</td>
                    <td>
                      <StatusBadge status={po.status} />
                      {po.rejectionReason && (
                        <div style={{ fontSize: 11, color: '#b91c1c' }}>Reason: {po.rejectionReason}</div>
                      )}
                    </td>
                    <td>
                      {canApproveProc && po.status === 'Submitted' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => updatePOStatus(po._id, 'approve')}>
                            <Check size={13} /> Approve
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => updatePOStatus(po._id, 'cancel')}>
                            <X size={13} /> Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'receipts' && (
        <>
          {canPostGRN && (
            <form className="card" onSubmit={createGRN}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <PackageCheck size={16} /> Record Goods Receipt (PO Mandatory — PRC-05)
              </h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>Approved Purchase Order *</label>
                  <select
                    value={grnForm.purchaseOrderId}
                    onChange={(e) => setGrnForm({ ...grnForm, purchaseOrderId: e.target.value, materialId: '' })}
                    required
                  >
                    <option value="">Select approved PO...</option>
                    {openPOs.map((po) => (
                      <option key={po._id} value={po._id}>
                        {po.poNumber} — {po.supplierName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Material Line *</label>
                  <select
                    value={grnForm.materialId}
                    onChange={(e) => setGrnForm({ ...grnForm, materialId: e.target.value })}
                    required
                  >
                    <option value="">Select PO material...</option>
                    {(selectedPO?.lines || []).map((l) => (
                      <option key={l.material} value={l.material}>
                        {l.materialName} (Open: {l.quantity - l.receivedQuantity} {l.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Received Qty *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={grnForm.receivedQty}
                    onChange={(e) =>
                      setGrnForm({ ...grnForm, receivedQty: e.target.value, acceptedQty: e.target.value, rejectedQty: '0' })
                    }
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Accepted Qty *</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={grnForm.acceptedQty}
                    onChange={(e) => setGrnForm({ ...grnForm, acceptedQty: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Rejected Qty</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={grnForm.rejectedQty}
                    onChange={(e) => setGrnForm({ ...grnForm, rejectedQty: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                Record Inspected GRN
              </button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>GRN Number</th>
                  <th>Source PO</th>
                  <th>Material</th>
                  <th>Received / Accepted / Rejected</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.goodsReceipts.map((g) => (
                  <tr key={g._id}>
                    <td><strong>{g.receiptNumber}</strong></td>
                    <td>{g.poNumber}</td>
                    <td>{g.materialName}</td>
                    <td>
                      {g.receivedQty} / <strong>{g.acceptedQty}</strong> / {g.rejectedQty} {g.unit}
                    </td>
                    <td>{g.storageLocation}</td>
                    <td><StatusBadge status={g.status} /></td>
                    <td>
                      {canPostGRN && g.status === 'Inspected' && (
                        <button className="btn btn-success btn-sm" onClick={() => postGRN(g._id)}>
                          Post to Stock
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
