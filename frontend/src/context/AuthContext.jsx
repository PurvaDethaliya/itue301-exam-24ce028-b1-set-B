import { createContext, useContext, useState } from 'react';

const STORAGE_KEY = 'medislot_auth';

const AuthContext = createContext(null);

function isTokenExpired(token) {
  if (!token || typeof token !== 'string') return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1]));
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function loadInitialAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { user: null, token: null, role: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user || isTokenExpired(parsed.token)) {
      localStorage.removeItem(STORAGE_KEY);
      return { user: null, token: null, role: null };
    }
    return {
      user: parsed.user,
      token: parsed.token,
      role: parsed.role || parsed.user.role || null
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return { user: null, token: null, role: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadInitialAuth);

  const login = (user, token) => {
    const nextAuth = {
      user,
      token,
      role: user?.role || null
    };
    setAuth(nextAuth);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
  };

  const logout = () => {
    setAuth({ user: null, token: null, role: null });
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        token: auth.token,
        role: auth.role,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
