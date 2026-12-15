import React, { useEffect, useState } from 'react';
import { Plus, Check, X, Truck, ShieldAlert } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function SalesDispatchPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState('orders');
  const [data, setData] = useState({ orders: [], dispatches: [], availableBatches: [] });
  const [masters, setMasters] = useState({ customers: [], products: [] });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [orderForm, setOrderForm] = useState({
    customerId: '',
    productId: '',
    quantity: '',
    requestedDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });
  const [dispForm, setDispForm] = useState({
    customerOrderId: '',
    qualityBatchId: '',
    vehicleNumber: '',
    driverName: '',
    quantity: '',
  });

  async function loadAll() {
    try {
      const [ov, m] = await Promise.all([api.get('/sales-dispatch/overview'), api.get('/masters/all')]);
      setData(ov.data);
      setMasters(m.data);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load sales & dispatch.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const canEditSales = can('salesOrders', 'Edit');
  const canApproveSales = can('salesOrders', 'Approve');
  const canEditDispatch = can('dispatch', 'Edit');

  async function createOrder(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/sales-dispatch/orders', {
        customerId: orderForm.customerId,
        requestedDate: orderForm.requestedDate,
        remarks: orderForm.remarks,
        lines: [{ productId: orderForm.productId, quantity: Number(orderForm.quantity) }],
      });
      setOrderForm({ ...orderForm, quantity: '', remarks: '' });
      setMsg({ type: 'success', text: 'Customer Order created in Draft status.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create customer order.' });
    }
  }

  async function updateOrderStatus(id, action) {
    setMsg({});
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Enter rejection reason (mandatory):') || '';
      if (!reason.trim()) return;
    }
    try {
      await api.patch(`/sales-dispatch/orders/${id}/status`, { action, reason });
      setMsg({
        type: 'success',
        text:
          action === 'allocate'
            ? 'Released stock allocated in FIFO order!'
            : `Order status updated (${action}).`,
      });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Order action failed.' });
    }
  }

  async function createDispatch(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/sales-dispatch/dispatches', {
        ...dispForm,
        quantity: Number(dispForm.quantity),
      });
      setDispForm({ customerOrderId: '', qualityBatchId: '', vehicleNumber: '', driverName: '', quantity: '' });
      setMsg({ type: 'success', text: 'Dispatch recorded and stock deducted from ledger!' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Dispatch creation failed.' });
    }
  }

  async function updateDeliveryStatus(id, deliveryStatus) {
    try {
      await api.patch(`/sales-dispatch/dispatches/${id}/delivery-status`, { deliveryStatus });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update delivery status.' });
    }
  }

  const dispatchableOrders = data.orders.filter((o) => ['Approved', 'Allocated'].includes(o.status));

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">05 • Sales Orders &amp; Dispatch Logistics</h2>
          <span className="badge badge-info">SD-04 / QC-05: Only Quality-Released stock (FIFO) may be dispatched</span>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            Customer Orders ({data.orders.length})
          </button>
          <button className={`tab-btn ${tab === 'dispatch' ? 'active' : ''}`} onClick={() => setTab('dispatch')}>
            Dispatch &amp; Delivery ({data.dispatches.length})
          </button>
        </div>

        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 12 }}>
            {msg.text}
          </div>
        )}
      </div>

      {tab === 'orders' && (
        <>
          {canEditSales && (
            <form className="card" onSubmit={createOrder}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <Plus size={16} /> Create Customer Order (FR-012)
              </h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>Customer *</label>
                  <select
                    value={orderForm.customerId}
                    onChange={(e) => setOrderForm({ ...orderForm, customerId: e.target.value })}
                    required
                  >
                    <option value="">Select customer...</option>
                    {masters.customers.map((c) => (
                      <option key={c._id} value={c._id}>{c.customerCode} — {c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Cement Product *</label>
                  <select
                    value={orderForm.productId}
                    onChange={(e) => setOrderForm({ ...orderForm, productId: e.target.value })}
                    required
                  >
                    <option value="">Select product...</option>
                    {masters.products.map((p) => (
                      <option key={p._id} value={p._id}>{p.code} — {p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Quantity (MT) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Requested Date *</label>
                  <input
                    type="date"
                    value={orderForm.requestedDate}
                    onChange={(e) => setOrderForm({ ...orderForm, requestedDate: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                Create Customer Order
              </button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Product Lines</th>
                  <th>Requested Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o._id}>
                    <td><strong>{o.orderNumber}</strong></td>
                    <td>{o.customerName}</td>
                    <td>
                      {o.lines.map((l) => `${l.productName}: ${l.quantity} ${l.unit} (Disp: ${l.dispatchedQuantity})`).join('; ')}
                    </td>
                    <td>{new Date(o.requestedDate).toLocaleDateString()}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {canApproveSales && o.status === 'Draft' && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={() => updateOrderStatus(o._id, 'approve')}>
                              <Check size={12} /> Approve
                            </button>
                            <button className="btn btn-danger btn-sm" onClick={() => updateOrderStatus(o._id, 'reject')}>
                              <X size={12} /> Reject
                            </button>
                          </>
                        )}
                        {canEditSales && o.status === 'Approved' && (
                          <button className="btn btn-primary btn-sm" onClick={() => updateOrderStatus(o._id, 'allocate')}>
                            Allocate Released Stock (FIFO)
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'dispatch' && (
        <>
          {canEditDispatch && (
            <form className="card" onSubmit={createDispatch}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <Truck size={16} /> Plan &amp; Post Vehicle Dispatch (FR-013, SD-06)
              </h3>
              {data.availableBatches.length === 0 && (
                <div className="alert-banner alert-error" style={{ marginBottom: 12 }}>
                  <ShieldAlert size={16} /> No Quality-Released batches available. Quality Control must release a batch first.
                </div>
              )}
              <div className="form-grid">
                <div className="form-field">
                  <label>Approved / Allocated Order *</label>
                  <select
                    value={dispForm.customerOrderId}
                    onChange={(e) => setDispForm({ ...dispForm, customerOrderId: e.target.value })}
                    required
                  >
                    <option value="">Select order...</option>
                    {dispatchableOrders.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.orderNumber} — {o.customerName} ({o.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Released Quality Batch (QC-05) *</label>
                  <select
                    value={dispForm.qualityBatchId}
                    onChange={(e) => setDispForm({ ...dispForm, qualityBatchId: e.target.value })}
                    required
                  >
                    <option value="">Select released batch...</option>
                    {data.availableBatches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.batchNumber} — {b.productName} (Avail: {b.quantity - b.dispatchedQuantity} {b.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Vehicle Number (Mandatory SD-06) *</label>
                  <input
                    placeholder="e.g. TN-30-AB-1234"
                    value={dispForm.vehicleNumber}
                    onChange={(e) => setDispForm({ ...dispForm, vehicleNumber: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Driver Name</label>
                  <input
                    value={dispForm.driverName}
                    onChange={(e) => setDispForm({ ...dispForm, driverName: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label>Dispatch Quantity (MT) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={dispForm.quantity}
                    onChange={(e) => setDispForm({ ...dispForm, quantity: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
                Generate Dispatch &amp; Deduct Stock
              </button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dispatch #</th>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Batch #</th>
                  <th>Vehicle</th>
                  <th>Qty</th>
                  <th>Delivery Status</th>
                  <th>Update Status</th>
                </tr>
              </thead>
              <tbody>
                {data.dispatches.map((d) => (
                  <tr key={d._id}>
                    <td><strong>{d.dispatchNumber}</strong></td>
                    <td>{d.orderNumber}</td>
                    <td>{d.customerName}</td>
                    <td>{d.batchNumber}</td>
                    <td><strong>{d.vehicleNumber}</strong></td>
                    <td>{d.quantity} {d.unit}</td>
                    <td><StatusBadge status={d.deliveryStatus} /></td>
                    <td>
                      {canEditDispatch && d.deliveryStatus !== 'Delivered' && (
                        <select
                          value={d.deliveryStatus}
                          onChange={(e) => updateDeliveryStatus(d._id, e.target.value)}
                          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                        >
                          <option value="Planned">Planned</option>
                          <option value="Loaded">Loaded</option>
                          <option value="In Transit">In Transit</option>
                          <option value="Delivered">Delivered</option>
                        </select>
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
