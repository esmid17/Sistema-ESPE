import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { casos, reportes } from '../api/services.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatearFecha } from '../constants.js';
import { EmptyState, PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';
import { Constancia, EvidenciaPrivada, FormCustodia, FormEntrega, RevisionReclamo } from '../components/staff/AccionesCaso.jsx';

const SECCIONES = {
  reclamaciones: { titulo: 'Revisión de reclamaciones', subtitulo: 'Compara las evidencias privadas y verifica la identidad del reclamante antes de decidir.' },
  custodia: { titulo: 'Recepción y custodia', subtitulo: 'Registra la recepción física, ubicación y custodio de los hallazgos, y cada traslado posterior.' },
  entregas: { titulo: 'Entregas y constancias', subtitulo: 'Solo se entregan objetos con reclamación aprobada y bajo custodia activa.' }
};

// Panel del personal de Seguridad (RF-010 a RF-015). La sección activa viene de la navegación lateral.
export default function PanelSeguridad() {
  const { seccion } = useParams();
  const [claims, setClaims] = useState(null);
  const [hallazgos, setHallazgos] = useState(null);
  const toast = useToast();

  const recargar = useCallback(async () => {
    try {
      const [c, h] = await Promise.all([casos.listarReclamaciones(), reportes.buscar({ tipo: 'encontrado' })]);
      setClaims(c);
      setHallazgos(h);
    } catch (e) {
      toast.error(`No se pudo cargar el panel: ${e.message}`);
      setClaims(c => c || []);
      setHallazgos(h => h || []);
    }
  }, [toast]);

  useEffect(() => { recargar(); }, [recargar]);

  const kpis = useMemo(() => ({
    pendientes: claims?.filter(c => c.estado === 'en_revision').length ?? '—',
    porEntregar: claims?.filter(c => c.estado === 'aprobada' && c.report_estado !== 'devuelto').length ?? '—',
    sinRecepcion: hallazgos?.filter(h => h.estado === 'nuevo').length ?? '—',
    custodia: hallazgos?.filter(h => h.estado !== 'devuelto' && h.estado !== 'nuevo').length ?? '—'
  }), [claims, hallazgos]);

  if (!SECCIONES[seccion]) return <Navigate to="/panel/seguridad/reclamaciones" replace />;

  return (
    <>
      <PageHeader title={SECCIONES[seccion].titulo} subtitle={SECCIONES[seccion].subtitulo} />

      <section className="kpi-grid">
        <Link className="kpi accent-gold" to="/panel/seguridad/reclamaciones"><span>Reclamaciones por revisar</span><strong>{kpis.pendientes}</strong></Link>
        <Link className="kpi accent-green" to="/panel/seguridad/entregas"><span>Aprobadas por entregar</span><strong>{kpis.porEntregar}</strong></Link>
        <Link className="kpi accent-red" to="/panel/seguridad/custodia"><span>Hallazgos sin recepción</span><strong>{kpis.sinRecepcion}</strong></Link>
        <Link className="kpi accent-blue" to="/panel/seguridad/custodia"><span>Objetos en proceso</span><strong>{kpis.custodia}</strong></Link>
      </section>

      {claims === null ? <Spinner /> : (
        <>
          {seccion === 'reclamaciones' && <Reclamaciones claims={claims} onChange={recargar} />}
          {seccion === 'custodia' && <Custodia hallazgos={hallazgos} onChange={recargar} />}
          {seccion === 'entregas' && <Entrega claims={claims} onChange={recargar} />}
        </>
      )}
    </>
  );
}

function Reclamaciones({ claims, onChange }) {
  const [filtro, setFiltro] = useState('en_revision');
  const [texto, setTexto] = useState('');
  const [seleccion, setSeleccion] = useState(null);
  const [custodia, setCustodia] = useState(null);

  const lista = claims.filter(c => (!filtro || c.estado === filtro) &&
    `${c.id} ${c.report_id} ${c.report_titulo} ${c.reclamante} ${c.reclamante_identificacion}`.toLowerCase().includes(texto.toLowerCase()));
  const actual = claims.find(c => c.id === seleccion) || null;

  useEffect(() => {
    setCustodia(null);
    if (actual) casos.seguimiento(actual.report_id).then(t => setCustodia(t.custody[0] || false)).catch(() => setCustodia(false));
  }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="master-detail">
      <section className="panel">
        <div className="toolbar">
          <select aria-label="Filtrar por estado" value={filtro} onChange={e => setFiltro(e.target.value)}>
            <option value="en_revision">En revisión</option>
            <option value="aprobada">Aprobadas</option>
            <option value="rechazada">Rechazadas</option>
            <option value="">Todas</option>
          </select>
          <input type="search" aria-label="Buscar reclamación" placeholder="REC-, OBJ-, nombre…" value={texto} onChange={e => setTexto(e.target.value)} />
        </div>
        {lista.length ? (
          <ul className="select-list">
            {lista.map(c => (
              <li key={c.id}>
                <button type="button" className={seleccion === c.id ? 'selected' : ''} onClick={() => setSeleccion(c.id)}>
                  <span className="row-between"><strong className="mono">{c.id}</strong><StatusBadge estado={c.estado} reclamo /></span>
                  <span>{c.report_titulo}</span>
                  <small className="muted">{c.reclamante} · {formatearFecha(c.created_at, true)}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No hay reclamaciones en este estado." />}
      </section>

      <section className="panel">
        {!actual ? <EmptyState title="Selecciona una reclamación">Revisa las evidencias privadas y verifica la identidad del reclamante antes de decidir.</EmptyState> : (
          <>
            <div className="row-between">
              <h2 className="section-title">Detalles del reporte y custodia</h2>
              <Link className="btn btn-secondary btn-sm" to={`/panel/casos/${actual.report_id}`}>Ver caso completo</Link>
            </div>
            <dl className="details-grid">
              <dt>Código objeto</dt><dd className="mono">{actual.report_id}</dd>
              <dt>Objeto</dt><dd>{actual.report_titulo}</dd>
              <dt>Categoría</dt><dd>{actual.categoria}</dd>
              <dt>Zona</dt><dd>{actual.zona}</dd>
              <dt>Estado del objeto</dt><dd><StatusBadge estado={actual.report_estado} /></dd>
              <dt>Custodia actual</dt>
              <dd>{custodia === null ? 'Consultando…' : custodia ? `${custodia.ubicacion} · custodio ${custodia.custodio}` : <span className="text-warn">Sin recepción registrada</span>}</dd>
            </dl>

            <h2 className="section-title">Verificación del reclamante</h2>
            <dl className="details-grid">
              <dt>Nombres</dt><dd>{actual.reclamante}</dd>
              <dt>Cédula / carnet</dt><dd className="mono">{actual.reclamante_identificacion}</dd>
              <dt>Motivo</dt><dd>{actual.motivo}</dd>
              <dt>Evidencia descrita</dt><dd className="private-text">{actual.descripcion}</dd>
              <dt>Serie / identificador</dt><dd className="mono">{actual.identificador || '—'}</dd>
              <dt>Archivo de evidencia</dt><dd><EvidenciaPrivada key={actual.id} claim={actual} /></dd>
            </dl>

            <RevisionReclamo key={`${actual.id}-${actual.estado}`} claim={actual} onDone={onChange} />
          </>
        )}
      </section>
    </div>
  );
}

function Custodia({ hallazgos, onChange }) {
  const [params] = useSearchParams();
  const [texto, setTexto] = useState('');
  const [reportId, setReportId] = useState(params.get('objeto') || '');
  const [historial, setHistorial] = useState(null);

  const activos = hallazgos.filter(h => h.estado !== 'devuelto' &&
    `${h.id} ${h.titulo} ${h.zona}`.toLowerCase().includes(texto.toLowerCase()));
  const actual = hallazgos.find(h => h.id === reportId);

  const cargarHistorial = useCallback(id => {
    setHistorial(null);
    casos.seguimiento(id).then(t => setHistorial(t.custody)).catch(() => setHistorial([]));
  }, []);

  useEffect(() => { if (reportId) cargarHistorial(reportId); }, [reportId, cargarHistorial]);

  const registrado = async () => { cargarHistorial(reportId); await onChange(); };

  return (
    <div className="master-detail">
      <section className="panel">
        <div className="toolbar">
          <input type="search" aria-label="Buscar hallazgo" placeholder="Buscar objeto encontrado…" value={texto} onChange={e => setTexto(e.target.value)} />
        </div>
        {activos.length ? (
          <ul className="select-list">
            {activos.map(h => (
              <li key={h.id}>
                <button type="button" className={reportId === h.id ? 'selected' : ''} onClick={() => setReportId(h.id)}>
                  <span className="row-between"><strong className="mono">{h.id}</strong><StatusBadge estado={h.estado} /></span>
                  <span>{h.titulo}</span>
                  <small className="muted">{h.zona} · {formatearFecha(h.fecha)}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No hay objetos encontrados pendientes." />}
      </section>

      <section className="panel">
        {!actual ? <EmptyState title="Selecciona un objeto encontrado">Registra su recepción física o cualquier traslado posterior.</EmptyState> : (
          <>
            <div className="row-between">
              <h2 className="section-title">{historial?.length ? 'Registrar traslado / cambio de custodio' : 'Registrar recepción física'}</h2>
              <Link className="btn btn-secondary btn-sm" to={`/panel/casos/${actual.id}`}>Ver caso completo</Link>
            </div>
            <p><strong>{actual.titulo}</strong> <span className="mono muted">({actual.id})</span> <StatusBadge estado={actual.estado} /></p>
            <FormCustodia key={actual.id} reportId={actual.id} esTraslado={!!historial?.length} onDone={registrado} />

            <h3 className="mini-title">Historial de custodia</h3>
            {historial === null ? <Spinner /> : historial.length ? (
              <ol className="timeline">
                {historial.map((c, i) => (
                  <li key={i} className={i === 0 ? 'tl-teal' : 'tl-gray'}>
                    <time>{formatearFecha(c.fecha_recepcion, true)}</time>
                    <strong>{c.ubicacion}{i === 0 && ' (actual)'}</strong>
                    <span>Custodio: {c.custodio}{c.observaciones ? ` · ${c.observaciones}` : ''}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="muted">Sin registros de custodia todavía.</p>}
          </>
        )}
      </section>
    </div>
  );
}

function Entrega({ claims, onChange }) {
  const aprobadas = claims.filter(c => c.estado === 'aprobada' && c.report_estado !== 'devuelto');
  const [seleccion, setSeleccion] = useState(null);
  const [custodia, setCustodia] = useState(null);
  const [constancia, setConstancia] = useState(null);
  const actual = aprobadas.find(c => c.id === seleccion);

  useEffect(() => {
    setCustodia(null);
    if (actual) casos.seguimiento(actual.report_id).then(t => setCustodia(t.custody[0] || false)).catch(() => setCustodia(false));
  }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const entregado = async datos => { setConstancia(datos); setSeleccion(null); await onChange(); };

  if (constancia) return <Constancia data={constancia} onClose={() => setConstancia(null)} />;

  return (
    <div className="master-detail">
      <section className="panel">
        <h2 className="section-title">Reclamaciones aprobadas</h2>
        {aprobadas.length ? (
          <ul className="select-list">
            {aprobadas.map(c => (
              <li key={c.id}>
                <button type="button" className={seleccion === c.id ? 'selected' : ''} onClick={() => setSeleccion(c.id)}>
                  <span className="row-between"><strong className="mono">{c.id}</strong><span className="mono muted">{c.report_id}</span></span>
                  <span>{c.report_titulo}</span>
                  <small className="muted">{c.reclamante}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No hay entregas pendientes.">Solo se pueden entregar objetos con reclamación aprobada.</EmptyState>}
      </section>

      <section className="panel">
        {!actual ? <EmptyState title="Selecciona una reclamación aprobada" /> : (
          <>
            <div className="row-between">
              <h2 className="section-title">Registrar entrega física</h2>
              <Link className="btn btn-secondary btn-sm" to={`/panel/casos/${actual.report_id}`}>Ver caso completo</Link>
            </div>
            <dl className="details-grid">
              <dt>Objeto</dt><dd>{actual.report_titulo} <span className="mono muted">({actual.report_id})</span></dd>
              <dt>Reclamación</dt><dd className="mono">{actual.id}</dd>
              <dt>Custodia</dt>
              <dd>{custodia === null ? 'Consultando…' : custodia ? `${custodia.ubicacion} · custodio ${custodia.custodio}` : <span className="text-warn">Sin custodia activa</span>}</dd>
            </dl>
            {custodia === false && (
              <div className="callout callout-error">
                El objeto no está registrado bajo custodia. Registra primero su recepción en <Link to={`/panel/casos/${actual.report_id}`}>la vista del caso</Link> (RF-014).
              </div>
            )}
            <FormEntrega key={actual.id} claim={actual} custodia={custodia} onDone={entregado} />
          </>
        )}
      </section>
    </div>
  );
}
