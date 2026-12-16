import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { COMMUNITY_ROLES, homeForRole, useAuth } from '../context/AuthContext.jsx';
import LoginForm from '../components/LoginForm.jsx';
import { CommunityShell } from '../components/AuthShell.jsx';

// Pantalla inicial del sistema: inicio de sesión de la comunidad universitaria.
export default function Login() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = location.state?.from || '/';

  if (isAuthenticated) return <Navigate to={user.rol === 'comunidad' ? destino : homeForRole(user.rol)} replace />;

  return (
    <CommunityShell>
      <h2>Iniciar sesión</h2>
      <p className="muted">Ingresa con tu correo institucional para acceder al sistema.</p>
      {location.state?.registrado && (
        <div className="callout callout-success">Tu cuenta fue creada. Ingresa con tu contraseña.</div>
      )}
      <LoginForm
        roles={COMMUNITY_ROLES}
        correoInicial={location.state?.correo || ''}
        onSuccess={() => navigate(destino, { replace: true })}
        footer={() => <> <Link to="/panel/login">Ir al acceso del personal</Link>.</>}
      />
      <p className="auth-switch">¿No tienes cuenta? <Link to="/registro" state={{ from: location.state?.from }}>Regístrate</Link></p>
    </CommunityShell>
  );
}
