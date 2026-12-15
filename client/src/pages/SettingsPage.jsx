import React, { useEffect, useState } from 'react';
import { Plus, Shield, Database, Users, History } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState('masters');
  const [masters, setMasters] = useState({ materials: [], products: [], suppliers: [], customers: [], qcParameters: [], enums: {} });
  const [users, setUsers] = useState([]);
  const [config, setConfig] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    category: 'Raw material',
    baseUnit: 'MT',
    storageLocation: 'Raw Material Yard',
    reorderLevel: '0',
  });
  const [userForm, setUserForm] = useState({
    userId: '',
    name: '',
    email: '',
    password: '',
    roleCode: 'R03',
    department: 'Salem Plant',
  });

  async function loadAll() {
    try {
      const [m, cfg] = await Promise.all([api.get('/masters/all'), api.get('/admin/config')]);
      setMasters(m.data);
      setConfig(cfg.data);

      if (can('userAdmin', 'View')) {
        const uRes = await api.get('/admin/users');
        setUsers(uRes.data);
      }
      if (can('auditLog', 'View')) {
        const aRes = await api.get('/admin/audit-logs?limit=100');
        setAuditLogs(aRes.data);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to load settings.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function addMaterial(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/masters/materials', {
        ...matForm,
        reorderLevel: Number(matForm.reorderLevel || 0),
      });
      setMatForm({ ...matForm, code: '', name: '', reorderLevel: '0' });
      setMsg({ type: 'success', text: 'Material added to Master Data.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to add material.' });
    }
  }

  async function createUser(e) {
    e.preventDefault();
    setMsg({});
    try {
      await api.post('/admin/users', userForm);
      setUserForm({ userId: '', name: '', email: '', password: '', roleCode: 'R03', department: 'Salem Plant' });
      setMsg({ type: 'success', text: 'User created successfully.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to create user.' });
    }
  }

  async function toggleUser(id) {
    try {
      await api.patch(`/admin/users/${id}/toggle`);
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to toggle user.' });
    }
  }

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">System Administration, Master Data &amp; Audit Trail</h2>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${tab === 'masters' ? 'active' : ''}`} onClick={() => setTab('masters')}>
            <Database size={14} /> Master Data
          </button>
          <button className={`tab-btn ${tab === 'qc' ? 'active' : ''}`} onClick={() => setTab('qc')}>
            QC Limits ({masters.qcParameters.length})
          </button>
          {can('userAdmin', 'View') && (
            <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
              <Users size={14} /> Users ({users.length})
            </button>
          )}
          <button className={`tab-btn ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>
            <Shield size={14} /> CWB Access Matrix
          </button>
          {can('auditLog', 'View') && (
            <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
              <History size={14} /> Audit Log ({auditLogs.length})
            </button>
          )}
        </div>

        {msg.text && (
          <div className={`alert-banner ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 12 }}>
            {msg.text}
          </div>
        )}
      </div>

      {tab === 'masters' && (
        <>
          {can('masterData', 'Edit') && (
            <form className="card" onSubmit={addMaterial}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                <Plus size={16} /> Add Material Master (FR-003)
              </h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>Code *</label>
                  <input value={matForm.code} onChange={(e) => setMatForm({ ...matForm, code: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Name *</label>
                  <input value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Category</label>
                  <select value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}>
                    {(masters.enums?.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Base Unit</label>
                  <select value={matForm.baseUnit} onChange={(e) => setMatForm({ ...matForm, baseUnit: e.target.value })}>
                    {(masters.enums?.uoms || []).map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Storage Location</label>
                  <select
                    value={matForm.storageLocation}
                    onChange={(e) => setMatForm({ ...matForm, storageLocation: e.target.value })}
                  >
                    {(masters.enums?.storageLocations || []).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Reorder Level</label>
                  <input
                    type="number"
                    min="0"
                    value={matForm.reorderLevel}
                    onChange={(e) => setMatForm({ ...matForm, reorderLevel: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Add Material</button>
            </form>
          )}

          <div className="card table-wrap">
            <h3 className="card-title" style={{ marginBottom: 10 }}>Materials ({masters.materials.length})</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th>Location</th>
                  <th>Reorder Level</th>
                </tr>
              </thead>
              <tbody>
                {masters.materials.map((m) => (
                  <tr key={m._id}>
                    <td><strong>{m.code}</strong></td>
                    <td>{m.name}</td>
                    <td>{m.category}</td>
                    <td>{m.baseUnit}</td>
                    <td>{m.storageLocation}</td>
                    <td>{m.reorderLevel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card table-wrap">
            <h3 className="card-title" style={{ marginBottom: 10 }}>Products ({masters.products.length})</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product Name</th>
                  <th>Grade</th>
                  <th>Pack</th>
                  <th>Default Location</th>
                </tr>
              </thead>
              <tbody>
                {masters.products.map((p) => (
                  <tr key={p._id}>
                    <td><strong>{p.code}</strong></td>
                    <td>{p.name}</td>
                    <td><span className="badge badge-info">{p.grade}</span></td>
                    <td>{p.packLabel}</td>
                    <td>{p.storageLocation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'qc' && (
        <div className="card table-wrap">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Approved QC Specifications (CWB QC Parameters)</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Parameter</th>
                <th>Unit</th>
                <th>Min Limit</th>
                <th>Max Limit</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              {masters.qcParameters.map((q) => (
                <tr key={q._id}>
                  <td><strong>{q.productGrade}</strong></td>
                  <td>{q.parameter}</td>
                  <td>{q.unit}</td>
                  <td>{q.minLimit ?? '—'}</td>
                  <td>{q.maxLimit ?? '—'}</td>
                  <td>{q.testMethod}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && can('userAdmin', 'View') && (
        <>
          {can('userAdmin', 'Full') && (
            <form className="card" onSubmit={createUser}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>Create User Account (SYS-02: Min 8 chars)</h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>User ID *</label>
                  <input value={userForm.userId} onChange={(e) => setUserForm({ ...userForm, userId: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Full Name *</label>
                  <input value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Email *</label>
                  <input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Password (min 8) *</label>
                  <input
                    type="password"
                    minLength={8}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Role *</label>
                  <select value={userForm.roleCode} onChange={(e) => setUserForm({ ...userForm, roleCode: e.target.value })}>
                    {Object.entries(config?.roles || {}).map(([code, name]) => (
                      <option key={code} value={code}>{code} — {name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Create User</button>
            </form>
          )}

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td><strong>{u.userId}</strong></td>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.roleCode} • {u.roleName}</td>
                    <td>
                      <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>
                        {u.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      {can('userAdmin', 'Full') && (
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleUser(u._id)}>
                          {u.active ? 'Deactivate' : 'Activate'}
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

      {tab === 'matrix' && config && (
        <div className="card table-wrap">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Role-Wise Access Matrix (CWB)</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Module</th>
                {Object.entries(config.roles).map(([code, name]) => (
                  <th key={code}>{code}<br /><span style={{ fontWeight: 400, fontSize: 11 }}>{name}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(config.accessMatrix).map(([mod, row]) => (
                <tr key={mod}>
                  <td><strong>{mod}</strong></td>
                  {Object.keys(config.roles).map((code) => (
                    <td key={code}>
                      <span
                        className={`badge ${
                          row[code] === 'Full' || row[code] === 'Approve'
                            ? 'badge-success'
                            : row[code] === 'Edit'
                            ? 'badge-info'
                            : row[code] === 'View'
                            ? 'badge-neutral'
                            : 'badge-danger'
                        }`}
                      >
                        {row[code]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && can('auditLog', 'View') && (
        <div className="card table-wrap">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Audit Trail (FR-015)</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Module</th>
                <th>Action</th>
                <th>Document</th>
                <th>User</th>
                <th>Role</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((a) => (
                <tr key={a._id}>
                  <td style={{ fontSize: 12 }}>{new Date(a.timestamp).toLocaleString()}</td>
                  <td>{a.module}</td>
                  <td><strong>{a.action}</strong></td>
                  <td>{a.documentNumber || '—'}</td>
                  <td>{a.userName}</td>
                  <td>{a.roleName}</td>
                  <td style={{ fontSize: 11.5, color: '#475569' }}>{JSON.stringify(a.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
