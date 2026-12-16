import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Restringe una ruta a usuarios autenticados y, opcionalmente, a ciertos roles (RF-02, RNF-01).
export default function ProtectedRoute({ roles }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/cuentas" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.rol)) {
    return (
      <section className="panel narrow center">
        <h1 className="page-title">Acceso restringido</h1>
        <p>Tu rol no tiene permiso para acceder a esta sección.</p>
      </section>
    );
  }
  return <Outlet />;
}
