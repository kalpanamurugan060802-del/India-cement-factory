import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, AlertCircle, Check, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function InventoryPage() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState('balances');
  const [data, setData] = useState({ balances: [], transactions: [], adjustments: [] });
  const [masters, setMasters] = useState({ materials: [], products: [], enums: { storageLocations: [] } });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [trfForm, setTrfForm] = useState({
    itemType: 'Material',
    itemId: '',
    fromWarehouse: 'Raw Material Yard',
    toWarehouse: 'Stores Warehouse',
    quantity: '',
    remarks: '',
  });
  const [adjForm, setAdjForm] = useState({
    itemType: 'Material',
    itemId: '',
    warehouse: 'Raw Material Yard',
    adjustmentType: 'Adjustment (-)',
    quantity: '',
    reason: '',
  });

  async function loadAll() {
    try {
      const [ov, m] = await Promise.all([api.get('/inventory/overview'), api.get('/masters/all')]);
      setData(ov.data);
      setMasters(m.data);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load inventory.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const canEditInv = can('inventory', 'Edit');
  const isApprover = user?.roleCode === 'R01' || user?.roleCode === 'R08';

  async function handleTransfer(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/inventory/transfer', { ...trfForm, quantity: Number(trfForm.quantity) });
      setMsg({ type: 'success', text: 'Stock transfer posted to immutable ledger.' });
      setTrfForm({ ...trfForm, quantity: '', remarks: '' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Transfer failed.' });
    }
  }

  async function handleAdjustment(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/inventory/adjustments', { ...adjForm, quantity: Number(adjForm.quantity) });
      setMsg({ type: 'success', text: 'Stock adjustment submitted for Plant Manager approval (INV-03).' });
      setAdjForm({ ...adjForm, quantity: '', reason: '' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Adjustment failed.' });
    }
  }

  async function reviewAdjustment(id, action) {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Enter rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
    }
    try {
      await api.patch(`/inventory/adjustments/${id}/status`, { action, reason });
      setMsg({ type: 'success', text: `Adjustment ${action === 'approve' ? 'approved & posted' : 'rejected'}.` });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Review failed.' });
    }
  }

  const locations = masters.enums?.storageLocations || [];

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">02 • Inventory &amp; Traceable Stock Ledger</h2>
          <span className="badge badge-info">INV-01: Ledger-only balance updates • INV-02: Negative stock blocked</span>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${tab === 'balances' ? 'active' : ''}`} onClick={() => setTab('balances')}>
            Stock Balances ({data.balances.length})
          </button>
          <button className={`tab-btn ${tab === 'ledger' ? 'active' : ''}`} onClick={() => setTab('ledger')}>
            Stock Ledger ({data.transactions.length})
          </button>
          <button className={`tab-btn ${tab === 'operations' ? 'active' : ''}`} onClick={() => setTab('operations')}>
            Transfers &amp; Adjustments ({data.adjustments.length})
          </button>
        </div>

        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 12 }}>
            {msg.text}
          </div>
        )}
      </div>

      {tab === 'balances' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Code</th>
                <th>Item Name</th>
                <th>Storage Location</th>
                <th>Total Stock</th>
                <th>Released / On Hold</th>
                <th>Reorder Alert</th>
              </tr>
            </thead>
            <tbody>
              {data.balances.map((b) => (
                <tr key={b._id}>
                  <td><span className="badge badge-neutral">{b.itemType}</span></td>
                  <td><strong>{b.itemCode}</strong></td>
                  <td>{b.itemName}</td>
                  <td>{b.warehouse}</td>
                  <td>
                    <strong>{b.quantity.toLocaleString()} {b.unit}</strong>
                  </td>
                  <td>
                    {b.itemType === 'Product' ? (
                      <span style={{ fontSize: 12 }}>
                        <span className="badge badge-success">Rel: {b.releasedQuantity}</span>{' '}
                        <span className="badge badge-warning">Hold: {b.onHoldQuantity}</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {b.belowReorder ? (
                      <span className="badge badge-danger">
                        <AlertCircle size={12} /> Below Reorder ({b.reorderLevel})
                      </span>
                    ) : (
                      <span className="badge badge-success">OK</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ledger ID</th>
                <th>Timestamp</th>
                <th>Movement Type</th>
                <th>Item</th>
                <th>Location</th>
                <th>Dir</th>
                <th>Quantity</th>
                <th>Balance After</th>
                <th>Source Ref</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {data.transactions.map((t) => (
                <tr key={t._id}>
                  <td><strong>{t.transactionNumber}</strong></td>
                  <td style={{ fontSize: 12 }}>{new Date(t.timestamp).toLocaleString()}</td>
                  <td>{t.movementType}</td>
                  <td>{t.itemCode} — {t.itemName}</td>
                  <td>{t.warehouse}</td>
                  <td>
                    <span className={`badge ${t.direction === 'IN' ? 'badge-success' : 'badge-warning'}`}>
                      {t.direction}
                    </span>
                  </td>
                  <td><strong>{t.quantity} {t.unit}</strong></td>
                  <td>{t.balanceAfter} {t.unit}</td>
                  <td>{t.sourceReference}</td>
                  <td>{t.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'operations' && (
        <>
          {canEditInv && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
              <form className="card" onSubmit={handleTransfer}>
                <h3 className="card-title" style={{ marginBottom: 12 }}>
                  <ArrowLeftRight size={16} /> Transfer Between Locations (INV-04)
                </h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label>Item Type</label>
                    <select
                      value={trfForm.itemType}
                      onChange={(e) => setTrfForm({ ...trfForm, itemType: e.target.value, itemId: '' })}
                    >
                      <option value="Material">Material</option>
                      <option value="Product">Product</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Item *</label>
                    <select
                      value={trfForm.itemId}
                      onChange={(e) => setTrfForm({ ...trfForm, itemId: e.target.value })}
                      required
                    >
                      <option value="">Select item...</option>
                      {(trfForm.itemType === 'Material' ? masters.materials : masters.products).map((x) => (
                        <option key={x._id} value={x._id}>{x.code} — {x.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>From Location</label>
                    <select
                      value={trfForm.fromWarehouse}
                      onChange={(e) => setTrfForm({ ...trfForm, fromWarehouse: e.target.value })}
                    >
                      {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>To Location</label>
                    <select
                      value={trfForm.toWarehouse}
                      onChange={(e) => setTrfForm({ ...trfForm, toWarehouse: e.target.value })}
                    >
                      {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Quantity *</label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={trfForm.quantity}
                      onChange={(e) => setTrfForm({ ...trfForm, quantity: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Post Transfer</button>
              </form>

              <form className="card" onSubmit={handleAdjustment}>
                <h3 className="card-title" style={{ marginBottom: 12 }}>Request Stock Adjustment (INV-03)</h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label>Material *</label>
                    <select
                      value={adjForm.itemId}
                      onChange={(e) => setAdjForm({ ...adjForm, itemId: e.target.value })}
                      required
                    >
                      <option value="">Select material...</option>
                      {masters.materials.map((m) => (
                        <option key={m._id} value={m._id}>{m.code} — {m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Location</label>
                    <select
                      value={adjForm.warehouse}
                      onChange={(e) => setAdjForm({ ...adjForm, warehouse: e.target.value })}
                    >
                      {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Adjustment Type</label>
                    <select
                      value={adjForm.adjustmentType}
                      onChange={(e) => setAdjForm({ ...adjForm, adjustmentType: e.target.value })}
                    >
                      <option value="Adjustment (-)">Adjustment (-)</option>
                      <option value="Adjustment (+)">Adjustment (+)</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Quantity *</label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={adjForm.quantity}
                      onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Reason *</label>
                    <input
                      value={adjForm.reason}
                      onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                  Submit for Plant Manager Approval
                </button>
              </form>
            </div>
          )}

          <div className="card table-wrap">
            <h3 className="card-title" style={{ marginBottom: 10 }}>Stock Adjustment Requests</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Adj Number</th>
                  <th>Item</th>
                  <th>Location</th>
                  <th>Type</th>
                  <th>Qty</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.adjustments.map((a) => (
                  <tr key={a._id}>
                    <td><strong>{a.adjustmentNumber}</strong></td>
                    <td>{a.itemCode} — {a.itemName}</td>
                    <td>{a.warehouse}</td>
                    <td>{a.adjustmentType}</td>
                    <td>{a.quantity} {a.unit}</td>
                    <td>{a.reason}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>
                      {isApprover && a.status === 'Submitted' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => reviewAdjustment(a._id, 'approve')}>
                            <Check size={13} /> Approve &amp; Post
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => reviewAdjustment(a._id, 'reject')}>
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
    </>
  );
}
