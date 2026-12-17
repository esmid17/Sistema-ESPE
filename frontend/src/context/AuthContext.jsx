import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readSession, writeSession } from '../api/client.js';
import { cuentas } from '../api/services.js';

const AuthContext = createContext(null);

// Roles del personal institucional: usan un portal propio, separado del de la comunidad.
export const STAFF_ROLES = ['seguridad', 'administrador'];
export const COMMUNITY_ROLES = ['comunidad'];
export const isStaff = rol => STAFF_ROLES.includes(rol);

export class RolNoPermitidoError extends Error {
  constructor(rol) {
    super(isStaff(rol)
      ? 'Esta cuenta pertenece al personal institucional. Ingresa por el acceso del personal.'
      : 'Esta cuenta no tiene acceso al portal del personal. Ingresa por el portal de la comunidad.');
    this.rol = rol;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  // rolesPermitidos: cada portal solo acepta las cuentas de su tipo; si no coincide,
  // no se guarda la sesión y se informa por qué.
  const login = useCallback(async (correo, password, rolesPermitidos) => {
    const result = await cuentas.iniciarSesion(correo, password);
    if (rolesPermitidos && !rolesPermitidos.includes(result.user.rol)) {
      throw new RolNoPermitidoError(result.user.rol);
    }
    const nueva = { ...result, expires_at: Date.now() + (result.expires_in || 0) * 1000 };
    writeSession(nueva);
    setSession(nueva);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    writeSession(null);
    setSession(null);
  }, []);

  // La sesión se cierra sola cuando caduca el token firmado que entrega el backend.
  useEffect(() => {
    if (!session?.expires_at) return undefined;
    const timer = setTimeout(logout, Math.max(0, session.expires_at - Date.now()));
    return () => clearTimeout(timer);
  }, [session, logout]);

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

// Página de inicio de cada rol (RF-02: funcionalidades restringidas por rol).
export const homeForRole = rol => ({
  seguridad: '/panel/casos',
  administrador: '/panel/casos',
  comunidad: '/'
}[rol] || '/');
