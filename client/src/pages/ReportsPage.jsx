import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const REPORT_TYPES = [
  { key: 'production', label: 'Daily Production' },
  { key: 'consumption', label: 'Material Consumption' },
  { key: 'stock', label: 'Stock Balance' },
  { key: 'procurement', label: 'Procurement & PO' },
  { key: 'quality', label: 'Quality Test Results' },
  { key: 'sales-dispatch', label: 'Order & Dispatch' },
  { key: 'audit', label: 'Audit Trail (Admin/Mgr)', restricted: true },
];

export default function ReportsPage() {
  const { can } = useAuth();
  const [selected, setSelected] = useState('production');
  const [report, setReport] = useState({ title: '', rows: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    api
      .get(`/dashboard/reports/${selected}`)
      .then((res) => setReport(res.data))
      .catch((err) => {
        setReport({ title: '', rows: [] });
        setError(err.response?.data?.message || 'Unable to load report.');
      });
  }, [selected]);

  function exportCSV() {
    if (!report.rows || report.rows.length === 0) return;
    const keys = Object.keys(report.rows[0]).filter((k) => !['_id', '__v', 'lines', 'consumption', 'allocatedBatches'].includes(k));
    const lines = [
      keys.join(','),
      ...report.rows.map((r) =>
        keys
          .map((k) => {
            const val = r[k] === null || r[k] === undefined ? '' : typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k]);
            return `"${val.replace(/"/g, '""')}"`;
          })
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CFMS_${selected}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleReports = REPORT_TYPES.filter((r) => !r.restricted || can('auditLog', 'View'));
  const columns =
    report.rows && report.rows.length > 0
      ? Object.keys(report.rows[0])
          .filter((k) => !['_id', '__v', 'lines', 'consumption', 'allocatedBatches', 'details', 'createdBy', 'approvedBy', 'tester', 'specification', 'qualityBatch', 'customerOrder', 'customer', 'product', 'supplier', 'sourcePR', 'user'].includes(k))
          .slice(0, 8)
      : [];

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Operational Reports (FR-014)</h2>
          <div style={{ display: 'flex', gap: 8 }} className="no-print">
            <button className="btn btn-secondary btn-sm" onClick={exportCSV}>
              <Download size={14} /> Export CSV (Excel)
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={14} /> Print / PDF
            </button>
          </div>
        </div>

        <div className="tabs no-print">
          {visibleReports.map((rt) => (
            <button
              key={rt.key}
              className={`tab-btn ${selected === rt.key ? 'active' : ''}`}
              onClick={() => setSelected(rt.key)}
            >
              {rt.label}
            </button>
          ))}
        </div>

        {error && <div className="alert-banner alert-error" style={{ marginTop: 12 }}>{error}</div>}
      </div>

      <div className="card table-wrap">
        <h3 className="card-title" style={{ marginBottom: 12 }}>{report.title} ({report.rows?.length || 0} rows)</h3>
        {report.rows?.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, idx) => (
                <tr key={row._id || idx}>
                  {columns.map((c) => {
                    const v = row[c];
                    const display =
                      v === null || v === undefined
                        ? '—'
                        : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)
                        ? new Date(v).toLocaleString()
                        : String(v);
                    return <td key={c}>{display}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ color: '#64748b', fontSize: 13 }}>No records available for this report.</div>
        )}
      </div>
    </>
  );
}
