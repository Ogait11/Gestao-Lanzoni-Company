import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, AuthContextType } from '../types';
import { supabase, authFunctionUrl } from '../lib/supabase';
import { logAudit } from '../lib/audit';

const AuthContext = createContext<AuthContextType | null>(null);

const SESSION_KEY = 'lanzoni_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const stored = localStorage.getItem(SESSION_KEY);
      if (stored) {
        const session = JSON.parse(stored);
        if (session.user && new Date(session.expires_at) > new Date()) {
          const { data } = await supabase
            .from('users')
            .select('id, username, full_name')
            .eq('id', session.user.id)
            .eq('is_active', true)
            .single();
          if (data) {
            setUser(data);
          } else {
            localStorage.removeItem(SESSION_KEY);
          }
        } else {
          localStorage.removeItem(SESSION_KEY);
        }
      }
    } catch (error) {
      console.error('Session check error:', error);
      localStorage.removeItem(SESSION_KEY);
    } finally {
      setIsLoading(false);
    }
  };

  const login = useCallback(async (username: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await fetch(`${authFunctionUrl}?action=login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { error: data.error || 'Erro ao fazer login' };
      }

      setUser(data.user);
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        user: data.user,
        sessionToken: data.sessionToken,
        expires_at: data.sessionExpiry,
      }));

      return { error: null };
    } catch (error) {
      return { error: 'Erro ao conectar com o servidor' };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const currentUser = user;
    setUser(null);
    localStorage.removeItem(SESSION_KEY);
    if (currentUser) {
      await logAudit({
        userId: currentUser.id,
        userName: currentUser.full_name,
        module: 'auth',
        action: 'logout',
        description: `Usuário ${currentUser.full_name} saiu do sistema`,
      });
    }
  }, [user]);

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    logout,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
