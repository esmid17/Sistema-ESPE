import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import PortalLayout from './components/PortalLayout.jsx';
import StaffLayout from './components/StaffLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Inicio from './pages/Inicio.jsx';
import Login from './pages/Login.jsx';
import Registro from './pages/Registro.jsx';
import RegistrarObjeto from './pages/RegistrarObjeto.jsx';
import Buscar from './pages/Buscar.jsx';
import DetalleObjeto from './pages/DetalleObjeto.jsx';
import Seguimiento from './pages/Seguimiento.jsx';
import PanelSeguridad from './pages/PanelSeguridad.jsx';
import Administracion from './pages/Administracion.jsx';
import StaffLogin from './pages/staff/StaffLogin.jsx';
import Reportes from './pages/staff/Reportes.jsx';
import Caso from './pages/staff/Caso.jsx';
import NoEncontrado from './pages/NoEncontrado.jsx';
import { useAuth, homeForRole } from './context/AuthContext.jsx';

function StaffHome() {
  const { user } = useAuth();
  return <Navigate to={homeForRole(user.rol)} replace />;
}

function SeguimientoAnterior() {
  const { id } = useParams();
  return <Navigate to={id ? `/panel/casos/${id}` : '/panel/casos'} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Pantallas de acceso: lo primero que se ve sin sesión */}
      <Route path="login" element={<Login />} />
      <Route path="registro" element={<Registro />} />

      {/* Portal de la comunidad universitaria (requiere sesión) */}
      <Route element={<PortalLayout />}>
        <Route index element={<Inicio />} />
        <Route path="buscar" element={<Buscar />} />
        <Route path="objetos/:id" element={<DetalleObjeto />} />
        <Route path="seguimiento" element={<Seguimiento />} />
        <Route path="seguimiento/:id" element={<Seguimiento />} />
        <Route element={<ProtectedRoute roles={['comunidad']} />}>
          <Route path="reportar" element={<RegistrarObjeto />} />
        </Route>
        <Route path="cuentas" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<NoEncontrado />} />
      </Route>

      {/* Portal del personal institucional: login y navegación propios */}
      <Route path="panel/login" element={<StaffLogin />} />
      <Route path="panel" element={<StaffLayout />}>
        <Route index element={<StaffHome />} />
        <Route path="casos" element={<Reportes />} />
        <Route path="casos/:id" element={<Caso />} />
        <Route path="seguimiento" element={<SeguimientoAnterior />} />
        <Route path="seguimiento/:id" element={<SeguimientoAnterior />} />
        {/* Seguridad verifica titularidad, custodia y entregas; la administración no aprueba reclamaciones (política 3.7). */}
        <Route element={<ProtectedRoute roles={['seguridad']} loginPath="/panel/login" />}>
          <Route path="seguridad/registrar" element={<RegistrarObjeto staff />} />
          <Route path="seguridad/:seccion" element={<PanelSeguridad />} />
          <Route path="seguridad" element={<Navigate to="reclamaciones" replace />} />
        </Route>
        <Route element={<ProtectedRoute roles={['administrador']} loginPath="/panel/login" />}>
          <Route path="admin/:seccion" element={<Administracion />} />
          <Route path="admin" element={<Navigate to="indicadores" replace />} />
        </Route>
        <Route path="*" element={<StaffHome />} />
      </Route>

      {/* Direcciones anteriores */}
      <Route path="seguridad" element={<Navigate to="/panel/seguridad/reclamaciones" replace />} />
      <Route path="administracion" element={<Navigate to="/panel/admin/indicadores" replace />} />
    </Routes>
  );
}
