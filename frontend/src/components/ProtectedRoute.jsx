import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homeForRole, useAuth } from '../context/AuthContext.jsx';

// Restringe una ruta a usuarios autenticados y, opcionalmente, a ciertos roles (RF-02, RNF-01).
// Quien no tiene el rol requerido vuelve a la página de inicio de su propio portal.
export default function ProtectedRoute({ roles, loginPath = '/login' }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={loginPath} replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.rol)) {
    return <Navigate to={homeForRole(user.rol)} replace />;
  }
  return <Outlet />;
}
