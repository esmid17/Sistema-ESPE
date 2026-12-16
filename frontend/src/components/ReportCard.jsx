import { Link } from 'react-router-dom';
import { formatearFecha } from '../constants.js';
import { StatusBadge, TipoBadge } from './ui.jsx';

export default function ReportCard({ report, compact = false, detailHref = r => `/objetos/${encodeURIComponent(r.id)}` }) {
  return (
    <article className={`report-card ${compact ? 'compact' : ''}`}>
      <div className={`report-visual ${report.tipo}`} aria-hidden="true">
        {report.titulo.charAt(0).toUpperCase()}
      </div>
      <div className="report-body">
        <div className="report-meta">
          <TipoBadge tipo={report.tipo} />
          <StatusBadge estado={report.estado} />
          <span className="meta-id">{report.id}</span>
        </div>
        <h3>{report.titulo}</h3>
        {!compact && <p>{report.descripcion}</p>}
        <div className="chips">
          <span>{report.categoria}</span>
          <span>{report.zona}</span>
          <span>{formatearFecha(report.fecha)}</span>
        </div>
      </div>
      <Link className="btn btn-secondary" to={detailHref(report)}>Ver detalle</Link>
    </article>
  );
}
