import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Boxes,
  ShieldCheck,
  Truck,
  ShoppingCart,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Clock,
  Activity,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { IndiaCementsLogo } from '../components/StatusBadge';
import { ProductionTrendChart, InventoryDonutChart } from '../components/Charts';

function getCurrentShiftIST() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date())
  );
  if (hour >= 6 && hour < 14) return 'Shift A (06:00 - 14:00)';
  if (hour >= 14 && hour < 22) return 'Shift B (14:00 - 22:00)';
  return 'Shift C (22:00 - 06:00)';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((res) => setSummary(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard summary.'));
  }, []);

  const nowFormatted = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  const kpis = summary?.kpis || {
    productionTodayMT: 0,
    inventoryStockMT: 0,
    qualityPassRate: 100,
    dispatchTodayMT: 0,
    salesOrdersCount: 0,
  };

  const modules = [
    {
      num: '01',
      title: 'Procurement',
      route: '/procurement',
      allowed: can('procurement', 'View'),
      color: '#e0edff',
      items: ['Manage Purchase Orders', 'Track Suppliers', 'Record Goods Receipts', 'Approve PR / PO'],
    },
    {
      num: '02',
      title: 'Inventory',
      route: '/inventory',
      allowed: can('inventory', 'View'),
      color: '#dcfce7',
      items: ['View Stock Balances', 'Traceable Stock Ledger', 'Manage Transfers', 'Stock Adjustments'],
    },
    {
      num: '03',
      title: 'Production',
      route: '/production',
      allowed: can('production', 'View'),
      color: '#e0f2fe',
      items: ['Plan Production', 'Monitor Shift Batches', 'Track Actual Output', 'Post Consumption'],
    },
    {
      num: '04',
      title: 'Quality Control',
      route: '/quality',
      allowed: can('qualityControl', 'View'),
      color: '#ede9fe',
      items: ['Record Test Results', 'IS Spec Limits', 'Retest with Audit', 'Release / Hold Batches'],
    },
    {
      num: '05',
      title: 'Sales & Dispatch',
      route: '/sales-dispatch',
      allowed: can('salesOrders', 'View') || can('dispatch', 'View'),
      color: '#ffedd5',
      items: ['Customer Orders', 'FIFO Stock Allocation', 'Plan Vehicle Dispatch', 'Track Deliveries'],
    },
  ];

  return (
    <>
      {error && <div className="alert-banner alert-error">{error}</div>}

      {/* Hero Banner */}
      <section className="hero-banner">
        <div className="hero-left">
          <IndiaCementsLogo size={64} />
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
              The India Cements Limited
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, opacity: 0.96 }}>Salem Plant</div>
            <div style={{ fontSize: 13.5, opacity: 0.9, marginTop: 2 }}>
              Cement Factory Management System (CFMS)
            </div>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 6 }}>
              Efficiency • Quality • Growth
            </div>
          </div>
        </div>

        <div className="hero-overview-card">
          <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Factory size={16} /> Plant Overview
          </div>
          <div className="hero-overview-row">
            <span style={{ opacity: 0.82 }}>Plant Location</span>
            <strong>Salem (SLM)</strong>
          </div>
          <div className="hero-overview-row">
            <span style={{ opacity: 0.82 }}>Working Shift</span>
            <strong>{getCurrentShiftIST()}</strong>
          </div>
          <div className="hero-overview-row">
            <span style={{ opacity: 0.82 }}>Date &amp; Time</span>
            <strong>{nowFormatted}</strong>
          </div>
        </div>
      </section>

      {/* 5 KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
            <Factory size={22} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Production Today</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {Number(kpis.productionTodayMT).toLocaleString()} MT
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
            <Boxes size={22} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Inventory Stock</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {Number(kpis.inventoryStockMT).toLocaleString()} MT
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: '#ede9fe', color: '#6d28d9' }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Quality Pass Rate</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{kpis.qualityPassRate}%</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: '#ffedd5', color: '#c2410c' }}>
            <Truck size={22} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Dispatch Today</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {Number(kpis.dispatchTodayMT).toLocaleString()} MT
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: '#fce7f3', color: '#be185d' }}>
            <ShoppingCart size={22} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Sales Orders</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{kpis.salesOrdersCount}</div>
          </div>
        </div>
      </section>

      {/* 5 Modules + Recent Activities */}
      <section className="modules-row">
        <div className="modules-grid">
          {modules.map((m) => (
            <div key={m.num} className="module-card">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span className="module-num">{m.num}</span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{m.title}</span>
                </div>
                <div
                  style={{
                    height: 54,
                    borderRadius: 10,
                    background: m.color,
                    marginBottom: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#0a3475',
                  }}
                >
                  Salem Plant • {m.title}
                </div>
                <ul className="module-checklist">
                  {m.items.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={13} color="#2575ec" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!m.allowed}
                onClick={() => navigate(m.route)}
                style={{ width: '100%' }}
              >
                {m.allowed ? (
                  <>
                    <ArrowRight size={14} /> Go to Module
                  </>
                ) : (
                  'No Role Access'
                )}
              </button>
            </div>
          ))}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="card-header">
              <h3 className="card-title">
                <Clock size={16} color="#0a3475" /> Recent Activities
              </h3>
              {can('auditLog', 'View') && (
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/settings')}>
                  View All
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(summary?.recentActivities || []).slice(0, 5).map((act) => (
                <div
                  key={act._id}
                  style={{
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                    paddingBottom: 8,
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <Activity size={15} color="#1665d8" style={{ marginTop: 2, flexShrink: 0 }} />
                  <div style={{ fontSize: 12.5 }}>
                    <div style={{ fontWeight: 600 }}>
                      {act.module}: {act.action} {act.documentNumber ? `(${act.documentNumber})` : ''}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      {act.userName} • {new Date(act.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Analytics & Alerts */}
      <section className="bottom-grid">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Production Trend (MT)</h3>
            <span className="badge badge-info">Last 8 Days</span>
          </div>
          <ProductionTrendChart data={summary?.productionTrend || []} />
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Inventory Overview</h3>
            <span className="badge badge-neutral">Live Ledger</span>
          </div>
          <InventoryDonutChart overview={summary?.inventoryOverview} />
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <AlertTriangle size={16} color="#d97706" /> System Alerts
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(summary?.systemAlerts || []).map((al, i) => (
              <div
                key={i}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: '#f8fafc',
                  borderLeft: `4px solid ${
                    al.severity === 'danger'
                      ? '#dc2626'
                      : al.severity === 'warning'
                      ? '#d97706'
                      : al.severity === 'info'
                      ? '#0284c7'
                      : '#16a34a'
                  }`,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>{al.title}</div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>{al.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
