import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES } from '../constants.js';

const NAV = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/buscar', label: 'Buscar objetos' },
  { to: '/reportar', label: 'Registrar objeto', roles: ['comunidad', 'seguridad', 'administrador'] },
  { to: '/seguimiento', label: 'Seguimiento' },
  { to: '/seguridad', label: 'Panel de seguridad', roles: ['seguridad'] },
  { to: '/administracion', label: 'Administración', roles: ['administrador'] }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const items = NAV.filter(item => !item.roles || (user && item.roles.includes(user.rol)));

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Sistema ESPE, inicio">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span className="brand-text">
              <span className="brand-name">ESPE</span>
              <span className="brand-caption">Universidad de las Fuerzas Armadas</span>
            </span>
            <span className="brand-divider" aria-hidden="true" />
            <span className="system-name">Sistema de gestión de objetos<br />perdidos y encontrados</span>
          </Link>

          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="main-nav"
            onClick={() => setOpen(value => !value)}
          >
            <span aria-hidden="true">☰</span><span className="sr-only">Abrir menú</span>
          </button>

          <nav id="main-nav" className={`main-nav ${open ? 'open' : ''}`} aria-label="Navegación principal">
            {items.map(item => (
              <NavLink key={item.to} to={item.to} end={item.end}>{item.label}</NavLink>
            ))}
            {user ? (
              <div className="user-chip">
                <span className="user-chip-text">
                  <strong>{user.nombre}</strong>
                  <small>{ROLES[user.rol] || user.rol}</small>
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/'); }}>
                  Salir
                </button>
              </div>
            ) : (
              <NavLink to="/cuentas" className="nav-cta">Ingresar</NavLink>
            )}
          </nav>
        </div>
      </header>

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
