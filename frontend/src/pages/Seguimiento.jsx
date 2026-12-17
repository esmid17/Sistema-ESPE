import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { casos } from '../api/services.js';
import { ESTADOS_RECLAMO, formatearFecha } from '../constants.js';
import { PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';

// Construye una línea de tiempo con todos los eventos del caso (RF-08).
export function eventosDe(data) {
  const registro = { fecha: data.report.created_at, titulo: 'Reporte registrado', detalle: `Código ${data.report.id}`, tono: 'blue' };
  const eventos = [];
  [...data.custody].reverse().forEach((c, i) => eventos.push({
    fecha: c.fecha_recepcion,
    titulo: i === 0 ? 'Recepción física por Seguridad' : 'Traslado / cambio de custodio',
    detalle: `Ubicación: ${c.ubicacion}${c.observaciones ? ` · ${c.observaciones}` : ''}`,
    tono: 'teal'
  }));
  data.claims.forEach(c => {
    eventos.push({ fecha: c.created_at, titulo: `Reclamación ${c.id} presentada`, detalle: 'En revisión por Seguridad', tono: 'gold' });
    if (c.reviewed_at && c.estado !== 'en_revision') {
      eventos.push({ fecha: c.reviewed_at, titulo: `Reclamación ${c.id} ${ESTADOS_RECLAMO[c.estado]?.label.toLowerCase() || c.estado}`, detalle: 'Decisión registrada por Seguridad', tono: c.estado === 'aprobada' ? 'green' : 'red' });
    }
  });
  data.deliveries.forEach(d => eventos.push({
    fecha: d.created_at, titulo: 'Objeto devuelto', detalle: `Constancia ${d.id}`, tono: 'green'
  }));
  // El registro siempre es el primer evento; la recepción puede tener la misma hora sin segundos.
  return [registro, ...eventos.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))];
}

// Seguimiento para la comunidad. El personal usa la vista del caso (/panel/casos/:id).
export default function Seguimiento() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState(id || '');
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const actualizar = useCallback(() => {
    if (!id) return Promise.resolve();
    return casos.seguimiento(id).then(d => { setData(d); setError(null); }).catch(e => setError(e.message));
  }, [id]);

  useEffect(() => {
    setCodigo(id || '');
    setData(null);
    setError(null);
    if (!id) return;
    setCargando(true);
    actualizar().finally(() => setCargando(false));
  }, [id, actualizar]);

  // Mantiene el estado al día: se vuelve a consultar al regresar a la pestaña y cada 30 s.
  useEffect(() => {
    if (!id) return undefined;
    const alVolver = () => { if (document.visibilityState === 'visible') actualizar(); };
    document.addEventListener('visibilitychange', alVolver);
    const intervalo = setInterval(alVolver, 30000);
    return () => { document.removeEventListener('visibilitychange', alVolver); clearInterval(intervalo); };
  }, [id, actualizar]);

  const consultar = e => {
    e.preventDefault();
    const valor = codigo.trim().toUpperCase();
    if (valor) navigate(`/seguimiento/${encodeURIComponent(valor)}`);
  };

  return (
    <>
      <PageHeader icon="◉" title="Seguimiento del caso"
        subtitle="Consulta el estado de un reporte con su código (OBJ-…)." />

      <div className="dashboard-grid">
        <section className="panel">
          <form className="inline-form" onSubmit={consultar} role="search">
            <label htmlFor="codigo" className="sr-only">Código del reporte</label>
            <input id="codigo" type="search" value={codigo} onChange={e => setCodigo(e.target.value)} placeholder="OBJ-XXXXXXXX" required />
            <button className="btn btn-primary" type="submit">Consultar</button>
          </form>

          {cargando && <Spinner />}
          {error && <div className="callout callout-error">{error}</div>}
          {!id && !cargando && <p className="muted">Ingresa el código que recibiste al registrar tu reporte.</p>}

          {data && (
            <div className="tracking">
              <div className="tracking-head">
                <div>
                  <p className="mono muted">{data.report.id}</p>
                  <h2>{data.report.titulo}</h2>
                </div>
                <span className="row-between">
                  <StatusBadge estado={data.report.estado} />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={actualizar} title="Volver a consultar el estado">↻ Actualizar</button>
                </span>
              </div>
              <ol className="timeline">
                {eventosDe(data).map((ev, i) => (
                  <li key={i} className={`tl-${ev.tono}`}>
                    <time>{formatearFecha(ev.fecha, true)}</time>
                    <strong>{ev.titulo}</strong>
                    <span>{ev.detalle}</span>
                  </li>
                ))}
              </ol>
              <Link className="btn btn-secondary" to={`/objetos/${data.report.id}`}>Ver detalle del objeto</Link>
            </div>
          )}
        </section>

        <aside className="panel">
          <h2 className="section-title">ℹ ¿Qué significa cada estado?</h2>
          <dl className="glossary">
            <dt><StatusBadge estado="nuevo" /></dt><dd>Reporte registrado y activo, a la espera de coincidencias.</dd>
            <dt><StatusBadge estado="bajo_custodia" /></dt><dd>Seguridad recibió el objeto y registró su ubicación y custodio.</dd>
            <dt><StatusBadge estado="en_revision" /></dt><dd>Hay una reclamación en evaluación por Seguridad. Si se rechaza, el objeto vuelve a su estado anterior.</dd>
            <dt><StatusBadge estado="aprobada" /></dt><dd>La titularidad fue verificada; la entrega se coordina en garita.</dd>
            <dt><StatusBadge estado="devuelto" /></dt><dd>Entrega física confirmada con constancia.</dd>
          </dl>
        </aside>
      </div>
    </>
  );
}
