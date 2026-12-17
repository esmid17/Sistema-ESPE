import { useEffect, useState } from 'react';
import { casos } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatearFecha } from '../../constants.js';
import { Field } from '../ui.jsx';
import Logo from '../Logo.jsx';

// Acciones del personal de Seguridad sobre un caso (RF-010 a RF-015). Se usan tanto en las
// secciones del panel como en la vista del caso, para cambiar el estado sin salir de ella.

const isoLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 19);
};
export const ahoraLocal = () => isoLocal().slice(0, 16);

export function RevisionReclamo({ claim, onDone }) {
  const toast = useToast();
  const [checks, setChecks] = useState({ identidad: false, evidencias: false });
  const [guardando, setGuardando] = useState(false);

  async function decidir(estado) {
    if (estado === 'aprobada' && !(checks.identidad && checks.evidencias)) {
      toast.error('Para aprobar debes confirmar la verificación de identidad y de evidencias privadas.');
      return;
    }
    if (estado === 'rechazada' && !window.confirm(`¿Rechazar la reclamación ${claim.id}?`)) return;
    setGuardando(true);
    try {
      await casos.revisar(claim.id, estado);
      toast.success(`Reclamación ${claim.id}: ${estado === 'en_revision' ? 'devuelta a revisión' : estado}.`);
      setChecks({ identidad: false, evidencias: false });
      await onDone?.();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  }

  if (claim.estado !== 'en_revision') {
    return (
      <div className="form-actions">
        <span className="muted">Decisión registrada el {formatearFecha(claim.reviewed_at, true)}.</span>
        {claim.report_estado !== 'devuelto' && (
          <button className="btn btn-secondary" type="button" disabled={guardando} onClick={() => decidir('en_revision')}>Volver a revisión</button>
        )}
      </div>
    );
  }

  return (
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
  );
}

export function FormCustodia({ reportId, esTraslado, onDone }) {
  const toast = useToast();
  const { user } = useAuth();
  const [form, setForm] = useState({ ubicacion: '', custodio: user.identificacion, fecha_recepcion: ahoraLocal(), observaciones: '' });
  const [guardando, setGuardando] = useState(false);

  async function registrar(e) {
    e.preventDefault();
    if (!form.ubicacion.trim() || !form.custodio.trim()) { toast.error('Ubicación y custodio son obligatorios.'); return; }
    setGuardando(true);
    try {
      await casos.registrarCustodia(reportId, {
        ubicacion: form.ubicacion.trim(),
        custodio: form.custodio.trim(),
        // Si se deja la hora actual se envía con segundos, para ordenar bien la línea de tiempo.
        fecha_recepcion: form.fecha_recepcion === ahoraLocal() ? isoLocal()
          : form.fecha_recepcion.length === 16 ? `${form.fecha_recepcion}:00` : form.fecha_recepcion,
        observaciones: form.observaciones.trim()
      });
      toast.success(esTraslado ? 'Traslado registrado.' : 'Recepción y custodia registradas.');
      setForm(f => ({ ...f, ubicacion: '', observaciones: '', fecha_recepcion: ahoraLocal() }));
      await onDone?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={registrar}>
      <div className="field-row">
        <Field label="Ubicación física" htmlFor={`c-ubicacion-${reportId}`} required hint="Ej.: Garita principal · Estante B3 · Casillero 12">
          <input id={`c-ubicacion-${reportId}`} value={form.ubicacion} required onChange={e => setForm(f => ({ ...f, ubicacion: e.target.value }))} />
        </Field>
        <Field label="Custodio responsable" htmlFor={`c-custodio-${reportId}`} required hint="Código o identificación del custodio.">
          <input id={`c-custodio-${reportId}`} value={form.custodio} required onChange={e => setForm(f => ({ ...f, custodio: e.target.value }))} />
        </Field>
      </div>
      <Field label="Fecha y hora" htmlFor={`c-fecha-${reportId}`} required>
        <input id={`c-fecha-${reportId}`} type="datetime-local" value={form.fecha_recepcion} max={ahoraLocal()} required
          onChange={e => setForm(f => ({ ...f, fecha_recepcion: e.target.value }))} />
      </Field>
      <Field label="Observaciones" htmlFor={`c-obs-${reportId}`}>
        <textarea id={`c-obs-${reportId}`} rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}
          placeholder="Estado del objeto, quién lo entregó, motivo del traslado…" />
      </Field>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : esTraslado ? 'Registrar traslado' : 'Registrar recepción'}
        </button>
      </div>
    </form>
  );
}

// `claim` necesita: id, report_id, report_titulo, categoria, reclamante, reclamante_identificacion.
export function FormEntrega({ claim, custodia, onDone }) {
  const toast = useToast();
  const { user } = useAuth();
  const [form, setForm] = useState({ receptor_nombre: claim.reclamante, receptor_identificacion: claim.reclamante_identificacion, observaciones: '' });
  const [confirmado, setConfirmado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function entregar(e) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await casos.entregar({ report_id: claim.report_id, claim_id: claim.id, ...form });
      toast.success('Entrega registrada y constancia generada.');
      await onDone?.({
        id: res.id, fecha: new Date().toISOString(), objeto: claim.report_titulo, reportId: claim.report_id,
        categoria: claim.categoria, claimId: claim.id, ubicacion: custodia?.ubicacion, entregadoPor: user.nombre,
        entregadoPorId: user.identificacion, ...form
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={entregar}>
      <div className="field-row">
        <Field label="Nombre del receptor" htmlFor={`e-nombre-${claim.id}`} required>
          <input id={`e-nombre-${claim.id}`} required value={form.receptor_nombre} onChange={e => setForm(f => ({ ...f, receptor_nombre: e.target.value }))} />
        </Field>
        <Field label="Identificación del receptor" htmlFor={`e-id-${claim.id}`} required>
          <input id={`e-id-${claim.id}`} required value={form.receptor_identificacion} onChange={e => setForm(f => ({ ...f, receptor_identificacion: e.target.value }))} />
        </Field>
      </div>
      <Field label="Observaciones" htmlFor={`e-obs-${claim.id}`}>
        <textarea id={`e-obs-${claim.id}`} rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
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
  );
}

export function Constancia({ data, onClose }) {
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

// Evidencia privada de una reclamación (política 3.2/3.4). Solo Seguridad y el reclamante pueden verla.
export function EvidenciaPrivada({ claim }) {
  const [archivo, setArchivo] = useState(null);
  const [estado, setEstado] = useState('inicial');
  const [error, setError] = useState(null);

  useEffect(() => () => { if (archivo) URL.revokeObjectURL(archivo.url); }, [archivo]);

  if (!claim.tiene_evidencia) return <p className="muted small">El reclamante no adjuntó un archivo de evidencia.</p>;

  async function ver() {
    setEstado('cargando');
    try {
      const blob = await casos.verEvidencia(claim.id);
      setArchivo({ url: URL.createObjectURL(blob), tipo: blob.type });
      setEstado('listo');
    } catch (e) {
      setError(e.message);
      setEstado('error');
    }
  }

  if (estado === 'listo') {
    return (
      <div className="evidence-view">
        {archivo.tipo.startsWith('image/')
          ? <a href={archivo.url} target="_blank" rel="noreferrer"><img src={archivo.url} alt={`Evidencia de la reclamación ${claim.id}`} /></a>
          : <a className="btn btn-secondary btn-sm" href={archivo.url} target="_blank" rel="noreferrer">Abrir documento PDF</a>}
        <small className="muted">Archivo privado: no lo compartas fuera del proceso de verificación.</small>
      </div>
    );
  }
  return (
    <div className="evidence-view">
      <button type="button" className="btn btn-secondary btn-sm" disabled={estado === 'cargando'} onClick={ver}>
        {estado === 'cargando' ? 'Cargando evidencia…' : '🔒 Ver evidencia adjunta'}
      </button>
      {error && <span className="error-text">{error}</span>}
    </div>
  );
}
