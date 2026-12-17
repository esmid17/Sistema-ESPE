import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { casos, reportes } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatearFecha } from '../../constants.js';
import { EmptyState, Spinner, StatusBadge, TipoBadge } from '../../components/ui.jsx';
import { Constancia, EvidenciaPrivada, FormCustodia, FormEntrega, RevisionReclamo } from '../../components/staff/AccionesCaso.jsx';
import { eventosDe } from '../Seguimiento.jsx';

// Vista de un caso para el personal: datos del reporte, línea de tiempo (RF-08) y, para Seguridad,
// las acciones que cambian su estado (recepción/traslado, revisión de reclamaciones y entrega).
// Cada acción recarga el caso aquí mismo, así el estado y la línea de tiempo quedan al día.
export default function Caso() {
  const { id } = useParams();
  const { user } = useAuth();
  const puedeGestionar = user.rol === 'seguridad';
  const [caso, setCaso] = useState(null);
  const [error, setError] = useState(null);
  const [constancia, setConstancia] = useState(null);
  const [mostrarCustodia, setMostrarCustodia] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [report, tracking, claims] = await Promise.all([
        reportes.obtener(id), casos.seguimiento(id), casos.listarReclamaciones()
      ]);
      const coincidencias = report.tipo === 'perdido'
        ? (await reportes.buscar({ tipo: 'encontrado', categoria: report.categoria })).filter(r => r.estado !== 'devuelto')
        : [];
      setCaso({ report, tracking, claims: claims.filter(c => c.report_id === report.id), coincidencias });
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => { setCaso(null); setConstancia(null); setMostrarCustodia(false); cargar(); }, [cargar]);

  const trasAccion = async () => { setMostrarCustodia(false); await cargar(); };

  if (error && !caso) {
    return (
      <>
        <Link className="link-more" to="/panel/casos">← Volver a reportes</Link>
        <div className="callout callout-error">{error}</div>
      </>
    );
  }
  if (!caso) return <Spinner />;

  const { report, tracking, claims, coincidencias } = caso;
  const custodiaActual = tracking.custody[0] || null;
  const devuelto = report.estado === 'devuelto';
  const aprobada = claims.find(c => c.estado === 'aprobada');
  const enRevision = claims.filter(c => c.estado === 'en_revision');

  if (constancia) return <Constancia data={constancia} onClose={() => setConstancia(null)} />;

  return (
    <>
      <Link className="link-more" to="/panel/casos">← Volver a reportes</Link>
      <div className="page-header">
        <div>
          <p className="mono muted">{report.id}</p>
          <h1 className="page-title">{report.titulo}</h1>
          <p className="case-badges"><TipoBadge tipo={report.tipo} /> <StatusBadge estado={report.estado} /></p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={cargar}>↻ Actualizar</button>
        </div>
      </div>

      <div className="case-layout">
        <div className="case-main">
          <section className="panel">
            <h2 className="section-title">Datos del reporte</h2>
            <dl className="details-grid">
              <dt>Categoría</dt><dd>{report.categoria}</dd>
              <dt>Zona</dt><dd>{report.zona}</dd>
              <dt>Fecha del {report.tipo === 'encontrado' ? 'hallazgo' : 'extravío'}</dt><dd>{formatearFecha(report.fecha)}</dd>
              <dt>Registrado</dt><dd>{formatearFecha(report.created_at, true)}</dd>
              <dt>Descripción pública</dt><dd>{report.descripcion}</dd>
              {report.tipo === 'encontrado' && (<>
                <dt>Custodia actual</dt>
                <dd>{custodiaActual ? `${custodiaActual.ubicacion} · custodio ${custodiaActual.custodio}` : devuelto ? 'Entregado' : <span className="text-warn">Sin recepción registrada</span>}</dd>
              </>)}
            </dl>
          </section>

          <section className="panel">
            <h2 className="section-title">Línea de tiempo del caso</h2>
            <ol className="timeline">
              {eventosDe(tracking).map((ev, i) => (
                <li key={i} className={`tl-${ev.tono}`}>
                  <time>{formatearFecha(ev.fecha, true)}</time>
                  <strong>{ev.titulo}</strong>
                  <span>{ev.detalle}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="case-side">
          {!puedeGestionar && (
            <div className="callout callout-info">
              Vista de consulta. La verificación de titularidad, la custodia y las entregas las registra el personal de Seguridad (política 3.7).
            </div>
          )}

          {report.tipo === 'perdido' ? (
            <section className="panel">
              <h2 className="section-title">Posibles coincidencias (RF-06)</h2>
              <p className="muted">Objetos encontrados de la misma categoría que aún no se han devuelto.</p>
              {coincidencias.length ? (
                <ul className="select-list">
                  {coincidencias.map(r => (
                    <li key={r.id}>
                      <Link className="select-item" to={`/panel/casos/${r.id}`}>
                        <span className="row-between"><strong className="mono">{r.id}</strong><StatusBadge estado={r.estado} /></span>
                        <span>{r.titulo}</span>
                        <small className="muted">{r.zona} · {formatearFecha(r.fecha)}</small>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="Sin coincidencias por ahora." />}
            </section>
          ) : (
            <>
              {puedeGestionar && !devuelto && (
                <section className="panel">
                  <div className="row-between">
                    <h2 className="section-title">{custodiaActual ? 'Custodia' : 'Recepción física'}</h2>
                    {custodiaActual && !mostrarCustodia && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMostrarCustodia(true)}>Registrar traslado</button>
                    )}
                  </div>
                  {custodiaActual && !mostrarCustodia
                    ? <p className="muted">El objeto está en <strong>{custodiaActual.ubicacion}</strong> desde el {formatearFecha(custodiaActual.fecha_recepcion, true)}</p>
                    : <FormCustodia reportId={report.id} esTraslado={!!custodiaActual} onDone={trasAccion} />}
                </section>
              )}

              {puedeGestionar && aprobada && !devuelto && (
                <section className="panel">
                  <h2 className="section-title">Entrega al propietario</h2>
                  {custodiaActual ? (
                    <FormEntrega key={aprobada.id} claim={aprobada} custodia={custodiaActual}
                      onDone={async datos => { setConstancia(datos); await cargar(); }} />
                  ) : (
                    <div className="callout callout-error">Registra primero la recepción física del objeto para poder entregarlo (RF-014).</div>
                  )}
                </section>
              )}

              <section className="panel">
                <h2 className="section-title">Reclamaciones {claims.length ? `(${claims.length})` : ''}</h2>
                {!claims.length && <EmptyState title="Nadie ha reclamado este objeto todavía." />}
                {enRevision.length > 1 && <div className="callout callout-info">Hay {enRevision.length} reclamaciones en revisión: compara sus evidencias antes de aprobar una.</div>}
                {claims.map(c => (
                  <article key={c.id} className="claim-card">
                    <div className="row-between">
                      <strong className="mono">{c.id}</strong>
                      <StatusBadge estado={c.estado} reclamo />
                    </div>
                    <dl className="details-grid">
                      <dt>Reclamante</dt><dd>{c.reclamante} · <span className="mono">{c.reclamante_identificacion}</span></dd>
                      <dt>Presentada</dt><dd>{formatearFecha(c.created_at, true)}</dd>
                      <dt>Motivo</dt><dd>{c.motivo}</dd>
                      <dt>Evidencia descrita</dt><dd className="private-text">{c.descripcion}</dd>
                      <dt>Serie / identificador</dt><dd className="mono">{c.identificador || '—'}</dd>
                      {puedeGestionar && <><dt>Archivo de evidencia</dt><dd><EvidenciaPrivada claim={c} /></dd></>}
                    </dl>
                    {puedeGestionar && <RevisionReclamo key={`${c.id}-${c.estado}`} claim={{ ...c, report_estado: report.estado }} onDone={cargar} />}
                  </article>
                ))}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
