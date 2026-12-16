import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { casos, reportes } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatearFecha } from '../constants.js';
import { EmptyState, Field, PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';

const SECCIONES = {
  reclamaciones: { titulo: 'Revisión de reclamaciones', subtitulo: 'Compara las evidencias privadas y verifica la identidad del reclamante antes de decidir.' },
  custodia: { titulo: 'Recepción y custodia', subtitulo: 'Registra la recepción física, ubicación y custodio de los hallazgos, y cada traslado posterior.' },
  entregas: { titulo: 'Entregas y constancias', subtitulo: 'Solo se entregan objetos con reclamación aprobada y bajo custodia activa.' }
};

const ahoraLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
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
  const toast = useToast();
  const [filtro, setFiltro] = useState('en_revision');
  const [texto, setTexto] = useState('');
  const [seleccion, setSeleccion] = useState(null);
  const [checks, setChecks] = useState({ identidad: false, evidencias: false });
  const [custodia, setCustodia] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const lista = claims.filter(c => (!filtro || c.estado === filtro) &&
    `${c.id} ${c.report_id} ${c.report_titulo} ${c.reclamante} ${c.reclamante_identificacion}`.toLowerCase().includes(texto.toLowerCase()));
  const actual = claims.find(c => c.id === seleccion) || null;

  useEffect(() => {
    setChecks({ identidad: false, evidencias: false });
    setCustodia(null);
    if (actual) casos.seguimiento(actual.report_id).then(t => setCustodia(t.custody[0] || false)).catch(() => setCustodia(false));
  }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function decidir(estado) {
    if (estado === 'aprobada' && !(checks.identidad && checks.evidencias)) {
      toast.error('Para aprobar debes confirmar la verificación de identidad y de evidencias privadas.');
      return;
    }
    if (estado === 'rechazada' && !window.confirm(`¿Rechazar la reclamación ${actual.id}?`)) return;
    setGuardando(true);
    try {
      await casos.revisar(actual.id, estado);
      toast.success(`Reclamación ${actual.id}: ${estado.replace('_', ' ')}.`);
      await onChange();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  }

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
            <h2 className="section-title">Detalles del reporte y custodia</h2>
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
            </dl>

            {actual.estado === 'en_revision' ? (
              <div className="private-box">
                <h3 className="mini-title">Comprobación de titularidad (política 3.2)</h3>
                <label className="check">
                  <input type="checkbox" checked={checks.identidad} onChange={e => setChecks(c => ({ ...c, identidad: e.target.checked }))} />
                  Verifiqué presencialmente la identidad del reclamante con su documento.
                </label>
                <label className="check">
                  <input type="checkbox" checked={checks.evidencias} onChange={e => setChecks(c => ({ ...c, evidencias: e.target.checked }))} />
                  Las evidencias privadas coinciden con el objeto bajo custodia.
                </label>
                <div className="form-actions">
                  <button className="btn btn-danger" type="button" disabled={guardando} onClick={() => decidir('rechazada')}>Rechazar</button>
                  <button className="btn btn-primary" type="button" disabled={guardando || !(checks.identidad && checks.evidencias)} onClick={() => decidir('aprobada')}>Aprobar reclamación</button>
                </div>
              </div>
            ) : (
              <div className="form-actions">
                <span className="muted">Decisión registrada el {formatearFecha(actual.reviewed_at, true)}.</span>
                {actual.report_estado !== 'devuelto' && (
                  <button className="btn btn-secondary" type="button" disabled={guardando} onClick={() => decidir('en_revision')}>Volver a revisión</button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Custodia({ hallazgos, onChange }) {
  const toast = useToast();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [texto, setTexto] = useState('');
  const [reportId, setReportId] = useState(params.get('objeto') || '');
  const [historial, setHistorial] = useState(null);
  const [form, setForm] = useState({ ubicacion: '', custodio: user.identificacion, fecha_recepcion: ahoraLocal(), observaciones: '' });
  const [guardando, setGuardando] = useState(false);

  const activos = hallazgos.filter(h => h.estado !== 'devuelto' &&
    `${h.id} ${h.titulo} ${h.zona}`.toLowerCase().includes(texto.toLowerCase()));
  const actual = hallazgos.find(h => h.id === reportId);

  const cargarHistorial = useCallback(id => {
    setHistorial(null);
    casos.seguimiento(id).then(t => setHistorial(t.custody)).catch(() => setHistorial([]));
  }, []);

  useEffect(() => { if (reportId) cargarHistorial(reportId); }, [reportId, cargarHistorial]);

  async function registrar(e) {
    e.preventDefault();
    if (!form.ubicacion.trim() || !form.custodio.trim()) { toast.error('Ubicación y custodio son obligatorios.'); return; }
    setGuardando(true);
    try {
      await casos.registrarCustodia(reportId, {
        ubicacion: form.ubicacion.trim(),
        custodio: form.custodio.trim(),
        fecha_recepcion: form.fecha_recepcion.length === 16 ? `${form.fecha_recepcion}:00` : form.fecha_recepcion,
        observaciones: form.observaciones.trim()
      });
      toast.success(historial?.length ? 'Traslado registrado.' : 'Recepción y custodia registradas.');
      setForm(f => ({ ...f, ubicacion: '', observaciones: '', fecha_recepcion: ahoraLocal() }));
      cargarHistorial(reportId);
      await onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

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
            <h2 className="section-title">{historial?.length ? 'Registrar traslado / cambio de custodio' : 'Registrar recepción física'}</h2>
            <p><strong>{actual.titulo}</strong> <span className="mono muted">({actual.id})</span></p>
            <form onSubmit={registrar}>
              <div className="field-row">
                <Field label="Ubicación física" htmlFor="c-ubicacion" required hint="Ej.: Garita principal · Estante B3 · Casillero 12">
                  <input id="c-ubicacion" value={form.ubicacion} required onChange={e => setForm(f => ({ ...f, ubicacion: e.target.value }))} />
                </Field>
                <Field label="Custodio responsable" htmlFor="c-custodio" required hint="Código o identificación del custodio.">
                  <input id="c-custodio" value={form.custodio} required onChange={e => setForm(f => ({ ...f, custodio: e.target.value }))} />
                </Field>
              </div>
              <Field label="Fecha y hora" htmlFor="c-fecha" required>
                <input id="c-fecha" type="datetime-local" value={form.fecha_recepcion} max={ahoraLocal()} required
                  onChange={e => setForm(f => ({ ...f, fecha_recepcion: e.target.value }))} />
              </Field>
              <Field label="Observaciones" htmlFor="c-obs">
                <textarea id="c-obs" rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}
                  placeholder="Estado del objeto, quién lo entregó, motivo del traslado…" />
              </Field>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Registrar'}</button>
              </div>
            </form>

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
  const toast = useToast();
  const { user } = useAuth();
  const aprobadas = claims.filter(c => c.estado === 'aprobada' && c.report_estado !== 'devuelto');
  const [seleccion, setSeleccion] = useState(null);
  const [custodia, setCustodia] = useState(null);
  const [form, setForm] = useState({ receptor_nombre: '', receptor_identificacion: '', observaciones: '' });
  const [confirmado, setConfirmado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [constancia, setConstancia] = useState(null);
  const actual = aprobadas.find(c => c.id === seleccion);

  useEffect(() => {
    setConfirmado(false);
    setCustodia(null);
    if (!actual) return;
    setForm({ receptor_nombre: actual.reclamante, receptor_identificacion: actual.reclamante_identificacion, observaciones: '' });
    casos.seguimiento(actual.report_id).then(t => setCustodia(t.custody[0] || false)).catch(() => setCustodia(false));
  }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function entregar(e) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await casos.entregar({ report_id: actual.report_id, claim_id: actual.id, ...form });
      setConstancia({
        id: res.id, fecha: new Date().toISOString(), objeto: actual.report_titulo, reportId: actual.report_id,
        categoria: actual.categoria, claimId: actual.id, ubicacion: custodia?.ubicacion, entregadoPor: user.nombre,
        entregadoPorId: user.identificacion, ...form
      });
      toast.success('Entrega registrada y constancia generada.');
      setSeleccion(null);
      await onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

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
            <h2 className="section-title">Registrar entrega física</h2>
            <dl className="details-grid">
              <dt>Objeto</dt><dd>{actual.report_titulo} <span className="mono muted">({actual.report_id})</span></dd>
              <dt>Reclamación</dt><dd className="mono">{actual.id}</dd>
              <dt>Custodia</dt>
              <dd>{custodia === null ? 'Consultando…' : custodia ? `${custodia.ubicacion} · custodio ${custodia.custodio}` : <span className="text-warn">Sin custodia activa</span>}</dd>
            </dl>
            {custodia === false && (
              <div className="callout callout-error">
                El objeto no está registrado bajo custodia. Registra primero su recepción en <Link to={`/panel/seguridad/custodia?objeto=${actual.report_id}`}>Recepción y custodia</Link> (RF-014).
              </div>
            )}
            <form onSubmit={entregar}>
              <div className="field-row">
                <Field label="Nombre del receptor" htmlFor="e-nombre" required>
                  <input id="e-nombre" required value={form.receptor_nombre} onChange={e => setForm(f => ({ ...f, receptor_nombre: e.target.value }))} />
                </Field>
                <Field label="Identificación del receptor" htmlFor="e-id" required>
                  <input id="e-id" required value={form.receptor_identificacion} onChange={e => setForm(f => ({ ...f, receptor_identificacion: e.target.value }))} />
                </Field>
              </div>
              <Field label="Observaciones" htmlFor="e-obs">
                <textarea id="e-obs" rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
              </Field>
              <label className="check">
                <input type="checkbox" checked={confirmado} onChange={e => setConfirmado(e.target.checked)} />
                Confirmo que el objeto fue entregado físicamente a la persona verificada.
              </label>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={!confirmado || guardando || !custodia}>
                  {guardando ? 'Registrando…' : 'Registrar entrega y generar constancia'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

function Constancia({ data, onClose }) {
  return (
    <section className="panel constancia">
      <header className="constancia-head">
        <Logo className="constancia-logo" />
        <div>
          <strong>Sistema de Gestión de Objetos Perdidos y Encontrados</strong>
          <p>Constancia generada por el personal de Seguridad</p>
        </div>
      </header>
      <h2>Acta digital de devolución</h2>
      <p className="code-display">{data.id}</p>
      <dl className="details-grid">
        <dt>Fecha y hora</dt><dd>{formatearFecha(data.fecha, true)}</dd>
        <dt>Objeto</dt><dd>{data.objeto} ({data.reportId})</dd>
        <dt>Categoría</dt><dd>{data.categoria}</dd>
        <dt>Reclamación aprobada</dt><dd>{data.claimId}</dd>
        <dt>Última ubicación</dt><dd>{data.ubicacion || '—'}</dd>
        <dt>Receptor</dt><dd>{data.receptor_nombre} · {data.receptor_identificacion}</dd>
        <dt>Entregado por</dt><dd>{data.entregadoPor} ({data.entregadoPorId})</dd>
        <dt>Observaciones</dt><dd>{data.observaciones || '—'}</dd>
      </dl>
      <div className="signatures">
        <div><span />Firma del receptor</div>
        <div><span />Firma del responsable de Seguridad</div>
      </div>
      <div className="form-actions no-print">
        <button className="btn btn-secondary" type="button" onClick={onClose}>Volver</button>
        <button className="btn btn-primary" type="button" onClick={() => window.print()}>Imprimir constancia</button>
      </div>
    </section>
  );
}
