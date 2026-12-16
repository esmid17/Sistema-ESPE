import { ESTADOS, ESTADOS_RECLAMO } from '../constants.js';

export function PageHeader({ icon, title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">
          {icon && <span className="heading-icon" aria-hidden="true">{icon}</span>}
          {title}
        </h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="page-header-actions">{children}</div>}
    </div>
  );
}

export function StatusBadge({ estado, reclamo = false }) {
  const info = (reclamo ? ESTADOS_RECLAMO : ESTADOS)[estado] || { label: estado || '—', tone: 'gray' };
  return <span className={`badge badge-${info.tone}`}>{info.label}</span>;
}

export function TipoBadge({ tipo }) {
  return (
    <span className={`badge ${tipo === 'encontrado' ? 'badge-green' : 'badge-blue'}`}>
      {tipo === 'encontrado' ? 'Encontrado' : 'Perdido'}
    </span>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Spinner({ label = 'Cargando…' }) {
  return <p className="loading" role="status"><span className="spinner" aria-hidden="true" />{label}</p>;
}

export function Field({ label, htmlFor, hint, children, required }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor} className="field-label">
        {label}{required && <span className="required" aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && <small className="help-text">{hint}</small>}
    </div>
  );
}
