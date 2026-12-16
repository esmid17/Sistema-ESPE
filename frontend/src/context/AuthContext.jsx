import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readSession, writeSession } from '../api/client.js';
import { cuentas } from '../api/services.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  const login = useCallback(async (correo, password) => {
    const result = await cuentas.iniciarSesion(correo, password);
    writeSession(result);
    setSession(result);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    writeSession(null);
    setSession(null);
  }, []);

  // Si el backend rechaza el token (cuenta desactivada, sesión inválida) se cierra la sesión local.
  useEffect(() => {
    const handler = () => logout();
    window.addEventListener('espe:unauthorized', handler);
    return () => window.removeEventListener('espe:unauthorized', handler);
  }, [logout]);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isAuthenticated: Boolean(session?.token),
    hasRole: (...roles) => Boolean(session?.user && roles.includes(session.user.rol)),
    login,
    logout
  }), [session, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Página de inicio según el rol (RF-02: funcionalidades restringidas por rol).
export const homeForRole = rol => ({
  seguridad: '/seguridad',
  administrador: '/administracion',
  comunidad: '/reportar'
}[rol] || '/');
