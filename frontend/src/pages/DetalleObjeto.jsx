import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { casos, reportes } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { EVIDENCIA_EXTENSIONES, EVIDENCIA_MAX_BYTES, MOTIVOS_RECLAMO, formatearFecha } from '../constants.js';
import { EmptyState, Field, PageHeader, Spinner, StatusBadge, TipoBadge } from '../components/ui.jsx';
import ReportCard from '../components/ReportCard.jsx';

const RECLAMO_VACIO = { motivo: '', descripcion: '', identificador: '' };

export default function DetalleObjeto() {
  const { id } = useParams();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [coincidencias, setCoincidencias] = useState([]);
  const [reclamo, setReclamo] = useState(RECLAMO_VACIO);
  const [archivo, setArchivo] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(null);

  useEffect(() => {
    setReport(null); setError(null); setEnviado(null); setReclamo(RECLAMO_VACIO); setArchivo(null);
    reportes.obtener(id)
      .then(r => {
        setReport(r);
        const opuesto = r.tipo === 'perdido' ? 'encontrado' : 'perdido';
        return reportes.buscar({ tipo: opuesto, categoria: r.categoria })
          .then(lista => setCoincidencias(lista.filter(x => x.estado !== 'devuelto').slice(0, 4)));
      })
      .catch(e => setError(e.message));
  }, [id]);

  function elegirArchivo(e) {
    const file = e.target.files[0] || null;
    setErrorArchivo('');
    if (file) {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!EVIDENCIA_EXTENSIONES.includes(ext)) {
        setErrorArchivo('Solo se permiten imágenes JPG o PNG, o documentos PDF.');
        e.target.value = '';
        return setArchivo(null);
      }
      if (file.size > EVIDENCIA_MAX_BYTES) {
        setErrorArchivo('El archivo supera el máximo de 2 MB.');
        e.target.value = '';
        return setArchivo(null);
      }
    }
    setArchivo(file);
  }

  async function enviarReclamo(event) {
    event.preventDefault();
    if (!reclamo.motivo || reclamo.descripcion.trim().length < 15) {
      toast.error('Selecciona un motivo y describe evidencias privadas (mínimo 15 caracteres).');
      return;
    }
    setEnviando(true);
    try {
      const claim = await casos.reclamar({
        report_id: report.id,
        motivo: reclamo.motivo,
        descripcion: reclamo.descripcion.trim(),
        identificador: reclamo.identificador.trim()
      });
      let evidencia = false;
      if (archivo) {
        try {
          await casos.adjuntarEvidencia(claim.id, archivo);
          evidencia = true;
        } catch (e) {
          toast.error(`La reclamación se envió, pero la evidencia no se pudo adjuntar: ${e.message}`);
        }
      }
      setEnviado({ id: claim.id, evidencia });
      setReport(r => ({ ...r, estado: 'en_revision' }));
      toast.success(`Reclamación ${claim.id} enviada.`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setEnviando(false);
    }
  }

  if (error) {
    return (
      <section className="panel narrow center">
        <h1 className="page-title">Reporte no disponible</h1>
        <p>{error}</p>
        <Link className="btn btn-primary" to="/buscar">Volver a la búsqueda</Link>
      </section>
    );
  }
  if (!report) return <Spinner />;

  const reclamable = report.tipo === 'encontrado' && !['devuelto', 'aprobada'].includes(report.estado);
  const esPersonal = user && user.rol !== 'comunidad';

  return (
    <>
      <PageHeader icon="▤" title={report.titulo} subtitle={`Código ${report.id}`}>
        <Link className="btn btn-secondary" to={`/seguimiento/${report.id}`}>Ver seguimiento</Link>
      </PageHeader>

      <div className="claim-grid">
        <div>
          <section className="panel">
            <h2 className="section-title">Detalle público del objeto</h2>
            <div className="object-summary">
              <div className={`report-visual large ${report.tipo}`} aria-hidden="true">{report.titulo.charAt(0).toUpperCase()}</div>
              <div>
                <div className="report-meta"><TipoBadge tipo={report.tipo} /><StatusBadge estado={report.estado} /></div>
                <p>{report.descripcion}</p>
              </div>
            </div>
            <dl className="details-grid">
              <dt>Categoría</dt><dd>{report.categoria}</dd>
              <dt>Zona del campus</dt><dd>{report.zona}</dd>
              <dt>{report.tipo === 'perdido' ? 'Fecha aproximada de pérdida' : 'Fecha del hallazgo'}</dt><dd>{formatearFecha(report.fecha)}</dd>
              <dt>Publicado</dt><dd>{formatearFecha(report.created_at, true)}</dd>
            </dl>
          </section>

          {enviado ? (
            <section className="panel">
              <h2 className="section-title">Reclamación enviada</h2>
              <p>Código de tu reclamación: <strong className="mono">{enviado.id}</strong></p>
              <ul className="checklist">
                <li className="ok">Solicitud enviada desde tu cuenta</li>
                <li className={enviado.evidencia ? 'ok' : 'pending'}>{enviado.evidencia ? 'Evidencia privada adjunta' : 'Sin archivo adjunto (puedes presentarlo en la revisión presencial)'}</li>
                <li className="pending">Revisión de evidencias por Seguridad</li>
                <li className="pending">Verificación presencial de identidad</li>
                <li className="pending">Entrega con constancia</li>
              </ul>
              <div className="callout callout-info">
                Acércate a la garita de Seguridad con tu cédula o carnet ESPE. La coincidencia de datos no autoriza la entrega automáticamente.
              </div>
              <Link className="btn btn-primary" to={`/seguimiento/${report.id}`}>Consultar seguimiento</Link>
            </section>
          ) : reclamable ? (
            <section className="panel">
              <h2 className="section-title">⚑ Presentar reclamación</h2>
              {!isAuthenticated ? (
                <div className="callout callout-info">
                  Para reclamar este objeto necesitas una cuenta institucional.{' '}
                  <Link to="/cuentas" state={{ from: location.pathname }}>Inicia sesión o regístrate</Link>.
                </div>
              ) : esPersonal ? (
                <div className="callout callout-muted">El personal de Seguridad y Administración gestiona las reclamaciones desde su panel.</div>
              ) : (
                <form onSubmit={enviarReclamo}>
                  <Field label="Motivo de la reclamación" htmlFor="motivo" required>
                    <select id="motivo" value={reclamo.motivo} required onChange={e => setReclamo(r => ({ ...r, motivo: e.target.value }))}>
                      <option value="">Seleccionar motivo</option>
                      {MOTIVOS_RECLAMO.map(m => <option key={m}>{m}</option>)}
                    </select>
                  </Field>
                  <div className="private-box">
                    <h3 className="mini-title">🔒 Información privada — solo la verá Seguridad</h3>
                    <Field label="Descripción de la evidencia" htmlFor="evidencia-desc" required
                      hint="Describe características no publicadas: marcas, stickers, contenido, accesorios, daños, etc.">
                      <textarea id="evidencia-desc" rows={4} maxLength={800} required value={reclamo.descripcion}
                        onChange={e => setReclamo(r => ({ ...r, descripcion: e.target.value }))} />
                    </Field>
                    <Field label="Número de serie o identificador (opcional)" htmlFor="identificador">
                      <input id="identificador" value={reclamo.identificador} maxLength={80}
                        onChange={e => setReclamo(r => ({ ...r, identificador: e.target.value }))} />
                    </Field>
                    <Field label="Adjuntar evidencia (opcional)" htmlFor="archivo" hint="Foto o factura en JPG, PNG o PDF. Máximo 2 MB.">
                      <input id="archivo" type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={elegirArchivo} />
                      {errorArchivo && <small className="error-text">{errorArchivo}</small>}
                    </Field>
                  </div>
                  <div className="form-actions">
                    <button className="btn btn-primary" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</button>
                  </div>
                </form>
              )}
            </section>
          ) : report.tipo === 'perdido' ? (
            <section className="panel">
              <h2 className="section-title">¿Encontraste este objeto?</h2>
              <p>Entrégalo en la garita de Seguridad más cercana y registra el hallazgo. No lo entregues directamente a otra persona.</p>
              <Link className="btn btn-primary" to="/reportar?tipo=encontrado">Registrar objeto encontrado</Link>
            </section>
          ) : (
            <div className="callout callout-muted">Este objeto ya tiene una reclamación aprobada o fue devuelto.</div>
          )}
        </div>

        <aside className="panel">
          <h2 className="section-title">Posibles coincidencias</h2>
          <p className="help-text">
            {report.tipo === 'perdido' ? 'Objetos encontrados' : 'Objetos perdidos'} en la misma categoría.
            Una coincidencia es solo una pista, no una autorización de entrega.
          </p>
          {coincidencias.length
            ? <div className="report-list">{coincidencias.map(r => <ReportCard key={r.id} report={r} compact />)}</div>
            : <EmptyState title="Sin coincidencias por ahora.">El reporte permanece activo para futuras revisiones.</EmptyState>}
        </aside>
      </div>
    </>
  );
}
