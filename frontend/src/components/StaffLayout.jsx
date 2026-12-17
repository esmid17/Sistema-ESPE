import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { homeForRole, isStaff, useAuth } from '../context/AuthContext.jsx';
import { ROLES } from '../constants.js';
import Logo from './Logo.jsx';

const MENU = {
  seguridad: [
    { grupo: 'Casos', items: [
      { to: '/panel/casos', label: 'Reportes y casos', icon: '◉' }
    ] },
    { grupo: 'Operación', items: [
      { to: '/panel/seguridad/reclamaciones', label: 'Revisión de reclamaciones', icon: '⚑' },
      { to: '/panel/seguridad/custodia', label: 'Recepción y custodia', icon: '▣' },
      { to: '/panel/seguridad/entregas', label: 'Entregas y constancias', icon: '✓' }
    ] },
    { grupo: 'Registro', items: [
      { to: '/panel/seguridad/registrar', label: 'Registrar hallazgo', icon: '＋' }
    ] }
  ],
  administrador: [
    { grupo: 'Gestión', items: [
      { to: '/panel/casos', label: 'Reportes y casos', icon: '◉' },
      { to: '/panel/admin/indicadores', label: 'Indicadores de gestión', icon: '▤' },
      { to: '/panel/admin/usuarios', label: 'Usuarios y roles', icon: '♙' },
      { to: '/panel/admin/categorias', label: 'Categorías', icon: '▦' }
    ] },
    { grupo: 'Control', items: [
      { to: '/panel/admin/auditoria', label: 'Auditoría', icon: '🧾' }
    ] }
  ]
};

// Portal del personal institucional: navegación lateral propia, separada del portal de la comunidad.
export default function StaffLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  if (!isAuthenticated) return <Navigate to="/panel/login" replace state={{ from: location.pathname + location.search }} />;
  if (!isStaff(user.rol)) return <Navigate to={homeForRole(user.rol)} replace />;

  const salir = () => { logout(); navigate('/panel/login', { replace: true }); };

  return (
    <div className="staff-shell">
      <a className="skip-link" href="#panel-contenido">Saltar al contenido</a>
      <aside className={`staff-sidebar ${open ? 'open' : ''}`}>
        <div className="staff-sidebar-head">
          <span className="logo-plate small"><Logo /></span>
          <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="staff-nav"
            onClick={() => setOpen(v => !v)}>
            <span aria-hidden="true">☰</span><span className="sr-only">Abrir menú</span>
          </button>
        </div>
        <nav id="staff-nav" className="staff-nav" aria-label="Navegación del panel">
          {MENU[user.rol].map(seccion => (
            <div key={seccion.grupo} className="staff-nav-group">
              <span className="staff-nav-title">{seccion.grupo}</span>
              {seccion.items.map(item => (
                <NavLink key={item.to} to={item.to}>
                  <span className="staff-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="staff-user">
          <span className="staff-avatar" aria-hidden="true">{user.nombre.charAt(0).toUpperCase()}</span>
          <span className="user-chip-text">
            <strong>{user.nombre}</strong>
            <small>{ROLES[user.rol]}</small>
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={salir}>Salir</button>
        </div>
      </aside>

      <div className="staff-main">
        <header className="staff-topbar">
          <span className="system-name">Panel institucional · Objetos perdidos y encontrados</span>
          <span className={`role-pill role-${user.rol}`}>{ROLES[user.rol]}</span>
        </header>
        <main id="panel-contenido" className="staff-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
