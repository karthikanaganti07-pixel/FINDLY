import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    department?: string;
  }) => Promise<User>;
  demoLogin: (role: 'user' | 'admin') => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('findly_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<User>('/api/auth/me')
      .then((u) => setUser(u))
      .catch(() => {
        localStorage.removeItem('findly_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/login', {
      email,
      password,
    });
    localStorage.setItem('findly_token', res.access_token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    department?: string;
  }) => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/register', payload);
    localStorage.setItem('findly_token', res.access_token);
    setUser(res.user);
    return res.user;
  };

  const demoLogin = async (role: 'user' | 'admin') => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/demo-login', { role });
    localStorage.setItem('findly_token', res.access_token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('findly_token');
    setUser(null);
    api.post('/api/auth/logout').catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, demoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
