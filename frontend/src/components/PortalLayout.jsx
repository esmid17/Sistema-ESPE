import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { homeForRole, isStaff, useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';

const NAV = [
  { to: '/', label: 'Página principal', end: true },
  { to: '/buscar', label: 'Buscar objetos' },
  { to: '/reportar', label: 'Registrar objeto' },
  { to: '/seguimiento', label: 'Seguimiento' }
];

// Portal de la comunidad universitaria. Requiere sesión: sin ella se muestra el inicio de sesión.
// El personal institucional no usa este portal: sus cuentas se envían a su propio panel.
export default function PortalLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  if (!isAuthenticated) {
    const desde = location.pathname + location.search;
    return <Navigate to="/login" replace state={desde === '/' ? undefined : { from: desde }} />;
  }
  if (isStaff(user.rol)) return <Navigate to={homeForRole(user.rol)} replace />;

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Sistema ESPE, inicio">
            <Logo />
            <span className="brand-divider" aria-hidden="true" />
            <span className="system-name">Sistema de gestión de objetos<br />perdidos y encontrados</span>
          </Link>
          <div className="user-chip">
            <span className="user-chip-text">
              <strong>{user.nombre}</strong>
              <small>Comunidad universitaria</small>
            </span>
            <span className="user-avatar" aria-hidden="true">{user.nombre.charAt(0).toUpperCase()}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { logout(); navigate('/login', { replace: true }); }}>
              Salir
            </button>
          </div>
        </div>
      </header>
      <div className="nav-bar">
        <div className="nav-inner">
          <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="main-nav"
            onClick={() => setOpen(value => !value)}>
            <span aria-hidden="true">☰</span><span className="sr-only">Abrir menú</span>
          </button>
          <nav id="main-nav" className={`main-nav ${open ? 'open' : ''}`} aria-label="Navegación principal">
            {NAV.map(item => <NavLink key={item.to} to={item.to} end={item.end}>{item.label}</NavLink>)}
          </nav>
        </div>
      </div>

      <main id="contenido" className="page">
        <Outlet />
      </main>

      <footer className="site-footer">
        <p>Sistema de Gestión de Objetos Perdidos y Encontrados · Universidad de las Fuerzas Armadas ESPE</p>
        <p className="footer-note">
          Los datos personales y las evidencias de propiedad solo son visibles para el personal autorizado.
          Ninguna entrega se realiza sin la aprobación y constancia del personal de Seguridad.
        </p>
      </footer>
    </>
  );
}
