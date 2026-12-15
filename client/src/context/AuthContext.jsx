import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

const PERM_RANK = { None: 0, View: 1, Edit: 2, Approve: 3, Full: 4 };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState({});
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('cfms_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        setPermissions(res.data.permissions || {});
        setOrganization(res.data.organization || null);
      })
      .catch(() => {
        localStorage.removeItem('cfms_token');
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('cfms_token', res.data.token);
    setUser(res.data.user);
    setPermissions(res.data.permissions || {});
    setOrganization(res.data.organization || null);
    return res.data.user;
  }

  function logout() {
    localStorage.removeItem('cfms_token');
    setUser(null);
    setPermissions({});
  }

  function can(moduleKey, minLevel = 'View') {
    const level = permissions[moduleKey] || 'None';
    return (PERM_RANK[level] || 0) >= (PERM_RANK[minLevel] || 0);
  }

  return (
    <AuthContext.Provider value={{ user, permissions, organization, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
