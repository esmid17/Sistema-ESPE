import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { STAFF_ROLES, homeForRole, isStaff, useAuth } from '../../context/AuthContext.jsx';
import LoginForm from '../../components/LoginForm.jsx';
import AuthShell from '../../components/AuthShell.jsx';

// Inicio de sesión del personal institucional (Seguridad y Administración).
// Pantalla independiente: no comparte encabezado ni navegación con el portal de la comunidad.
export default function StaffLogin() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const desde = location.state?.from;

  if (isAuthenticated) {
    return <Navigate to={isStaff(user.rol) && desde ? desde : homeForRole(user.rol)} replace />;
  }

  return (
    <AuthShell
      variant="staff"
      eyebrow="Sistema de gestión de objetos perdidos y encontrados"
      title="Acceso del personal institucional"
      intro="Panel de operación para el personal de Seguridad y la administración del sistema."
      items={[
        'Seguridad: verificación de titularidad, custodia física y entregas con constancia.',
        'Administración: usuarios y roles, categorías, reportes de gestión y auditoría.'
      ]}
      footnote="Todas las acciones quedan registradas en la auditoría con fecha, usuario y resultado."
    >
      <h2>Iniciar sesión</h2>
      <p className="muted">Usa la cuenta institucional asignada por la administración.</p>
      {desde && <div className="callout callout-info">Inicia sesión para continuar.</div>}
      <LoginForm
        idPrefix="staff"
        roles={STAFF_ROLES}
        onSuccess={usuario => navigate(desde || homeForRole(usuario.rol), { replace: true })}
        footer={() => <> <Link to="/login">Ir al portal de la comunidad</Link>.</>}
      />
      <p className="auth-switch">¿Eres estudiante, docente o administrativo? <Link to="/login">Portal de la comunidad</Link></p>
    </AuthShell>
  );
}
