import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { IndiaCementsLogo } from '../components/StatusBadge';
import api from '../api/client';

export default function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('kalpana.m@indiacements.co.in');
  const [password, setPassword] = useState('Salem@2026');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  useEffect(() => {
    api
      .get('/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.data.accounts || []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickLogin(accEmail) {
    setEmail(accEmail);
    setPassword('Salem@2026');
    setError('');
    setSubmitting(true);
    try {
      await login(accEmail, 'Salem@2026');
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Quick login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #06214c 0%, #0b3a80 55%, #1d63d2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
          gap: 24,
          maxWidth: 960,
          width: '100%',
        }}
      >
        {/* Sign in Card */}
        <div className="card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: '#0a3475',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IndiaCementsLogo size={36} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0a3475' }}>The India Cements Limited</div>
              <div style={{ fontSize: 12.5, color: '#64748b' }}>Salem Plant (SLM) • CFMS Portal</div>
            </div>
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>Sign In to CFMS</h2>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: '#64748b' }}>
            Role-based access control (FR-001 / FR-002). Account locks after 5 failed attempts.
          </p>

          {error && (
            <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-field">
              <label>Email or User ID</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} color="#64748b" style={{ position: 'absolute', left: 10, top: 11 }} />
                <input
                  type="text"
                  style={{ paddingLeft: 32, width: '100%' }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color="#64748b" style={{ position: 'absolute', left: 10, top: 11 }} />
                <input
                  type="password"
                  style={{ paddingLeft: 32, width: '100%' }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={submitting} style={{ padding: '11px 16px' }}>
              {submitting ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Role Switcher Card */}
        <div
          className="card"
          style={{
            padding: 24,
            background: 'rgba(255,255,255,0.96)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={18} color="#0a3475" />
            <h3 style={{ margin: 0, fontSize: 15.5, color: '#0a3475' }}>
              Quick Role Login (CWB R01–R08)
            </h3>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
            Click any role below to test its exact permissions from the Configuration Workbook (Password:{' '}
            <code>Salem@2026</code>):
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {demoAccounts.map((acc) => (
              <button
                key={acc.userId}
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => handleQuickLogin(acc.email)}
                style={{
                  justifyContent: 'flex-start',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  padding: '9px 10px',
                  textAlign: 'left',
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 700, color: '#1665d8' }}>
                  {acc.roleCode} • {acc.roleName}
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>{acc.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
