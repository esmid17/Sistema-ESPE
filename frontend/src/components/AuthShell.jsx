import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

// Pantalla de acceso a pantalla completa (sin navegación del sistema): panel institucional a la
// izquierda y formulario a la derecha. La usan los inicios de sesión de ambos portales y el registro.
export default function AuthShell({ variant = 'community', eyebrow, title, intro, items = [], footnote, children }) {
  return (
    <div className={`auth-split auth-${variant}`}>
      <aside className="auth-brand">
        <span className="logo-plate"><Logo /></span>
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{intro}</p>
          {items.length > 0 && (
            <ul className="auth-brand-list">
              {items.map(item => <li key={item}>{item}</li>)}
            </ul>
          )}
        </div>
        {footnote && <small>{footnote}</small>}
      </aside>
      <main className="auth-form">
        <div className="auth-card">{children}</div>
        <p className="auth-legal">Sistema de Gestión de Objetos Perdidos y Encontrados · ESPE</p>
      </main>
    </div>
  );
}

export function CommunityShell({ children }) {
  return (
    <AuthShell
      eyebrow="Sistema de gestión de objetos perdidos y encontrados"
      title="¿Perdiste o encontraste algo en el campus?"
      intro="Reporta, busca y recupera pertenencias de forma segura dentro de la ESPE."
      items={[
        'Registra objetos perdidos o encontrados con categoría, fecha y zona.',
        'Busca coincidencias y presenta reclamaciones con evidencias privadas.',
        'Consulta el estado de tu caso hasta la entrega con constancia.'
      ]}
      footnote={<>¿Eres personal de Seguridad o Administración? <Link to="/panel/login">Acceso del personal institucional</Link></>}
    >
      {children}
    </AuthShell>
  );
}
