import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  Factory,
  ShieldCheck,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  Search,
  Bell,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { IndiaCementsLogo } from './StatusBadge';
import api from '../api/client';

export default function Layout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [showAlerts, setShowAlerts] = useState(false);

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((res) => setAlerts(res.data.systemAlerts || []))
      .catch(() => {});
  }, []);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/procurement', label: 'Procurement', icon: ShoppingCart, show: can('procurement', 'View') },
    { to: '/inventory', label: 'Inventory', icon: Boxes, show: can('inventory', 'View') },
    { to: '/production', label: 'Production', icon: Factory, show: can('production', 'View') },
    { to: '/quality', label: 'Quality Control', icon: ShieldCheck, show: can('qualityControl', 'View') },
    {
      to: '/sales-dispatch',
      label: 'Sales & Dispatch',
      icon: Truck,
      show: can('salesOrders', 'View') || can('dispatch', 'View'),
    },
    { to: '/reports', label: 'Reports', icon: BarChart3, show: can('reports', 'View') },
    {
      to: '/settings',
      label: 'Settings',
      icon: Settings,
      show: can('masterData', 'View') || can('userAdmin', 'View') || can('auditLog', 'View'),
    },
  ];

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('po') || q.includes('procure') || q.includes('grn')) navigate('/procurement');
    else if (q.includes('inv') || q.includes('stock') || q.includes('limestone')) navigate('/inventory');
    else if (q.includes('prod') || q.includes('batch') || q.includes('kiln')) navigate('/production');
    else if (q.includes('qc') || q.includes('qual') || q.includes('test')) navigate('/quality');
    else if (q.includes('sale') || q.includes('order') || q.includes('disp')) navigate('/sales-dispatch');
    else if (q.includes('rep') || q.includes('audit')) navigate('/reports');
    else navigate('/settings');
  }

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <IndiaCementsLogo size={38} />
            <div className="sidebar-brand-title">
              The India
              <br />
              Cements Limited
            </div>
          </div>

          <nav className="sidebar-nav">
            {navItems
              .filter((item) => item.show)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span className="nav-item-left">
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </span>
                    <ChevronRight size={14} opacity={0.75} />
                  </NavLink>
                );
              })}

            <button
              type="button"
              className="nav-item"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <span className="nav-item-left">
                <LogOut size={18} />
                <span>Logout</span>
              </span>
            </button>
          </nav>
        </div>

        <div className="sidebar-promo">
          <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.2, marginBottom: 6 }}>
            Building
            <br />
            A Stronger
            <br />
            Tomorrow
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.78)' }}>
            Salem Plant (SLM) • CFMS v1.0
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <form className="search-box" onSubmit={handleSearchSubmit}>
            <Search size={16} color="#64748b" />
            <input
              type="text"
              placeholder="Search modules, PO, batch, stock..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </form>

          <div className="topbar-right">
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowAlerts((s) => !s)}
                title="System Notifications"
              >
                <Bell size={18} />
                {alerts.length > 0 && <span className="badge-count">{alerts.length}</span>}
              </button>

              {showAlerts && (
                <div
                  className="card"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 46,
                    width: 310,
                    zIndex: 40,
                    boxShadow: '0 14px 30px rgba(15,23,42,0.16)',
                  }}
                >
                  <div className="card-header" style={{ marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>System Notifications</span>
                    <button className="btn btn-secondary btn-sm" onClick={() => setShowAlerts(false)}>
                      Close
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {alerts.map((a, idx) => (
                      <div key={idx} style={{ fontSize: 12, paddingBottom: 6, borderBottom: '1px solid #f1f5f9' }}>
                        <div style={{ fontWeight: 600 }}>{a.title}</div>
                        <div style={{ color: '#64748b' }}>{a.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="user-chip">
              <div className="avatar-circle">{initials}</div>
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{user?.name}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  {user?.roleCode} • {user?.roleName}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
